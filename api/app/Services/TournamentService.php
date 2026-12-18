<?php

namespace App\Services;

use App\Exceptions\InsufficientCoinsException;
use App\Exceptions\MaintenanceException;
use App\Models\Game;
use App\Models\Tournament;
use App\Models\TournamentMatch;
use App\Models\TournamentPlayer;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

// Torneios de eliminação direta: inscrições (pagas), quadro, avanço dos vencedores e prémios
class TournamentService
{
    public function __construct(private Wallet $wallet) {}

    // Repartição do pote: a plataforma fica com a taxa, o finalista e cada semifinalista vencido
    // recebem a sua parte e o campeão fica com o resto
    // $rules = percentagens gravadas no torneio quando foi criado (ponto 18); sem elas, as que estão em vigor
    public static function prizes(int $entryFee, int $players, ?array $rules = null): array
    {
        $rules ??= app(Settings::class)->tournamentRules();
        $pot = $entryFee * $players;
        $pool = $pot - intdiv($pot * $rules['platform_fee_percent'], 100);
        $finalist = $players >= 2 ? intdiv($pool * $rules['finalist_percent'], 100) : 0;
        $semifinalist = intdiv($pool * $rules['semifinalist_percent'], 100);

        // Com 3 jogadores uma das meias-finais é uma isenção, por isso só há um semifinalista vencido
        $semifinalists = $players >= 4 ? 2 : ($players === 3 ? 1 : 0);

        return [
            'pool' => $pool,
            'champion' => $pool - $finalist - $semifinalists * $semifinalist,
            'finalist' => $finalist,
            'semifinalist' => $semifinalists ? $semifinalist : 0,
        ];
    }

    public function register(Tournament $tournament, User $user): Tournament
    {
        // Ponto 18: em manutenção não há inscrições novas
        if (app(Settings::class)->get('maintenance')) {
            throw new MaintenanceException;
        }

        DB::transaction(function () use ($tournament, $user) {
            if (TournamentPlayer::where('tournament_id', $tournament->id)->where('user_id', $user->id)->exists()) {
                abort(422, 'Já estás inscrito neste torneio.');
            }

            // UPDATE condicional: nunca passa do número máximo de jogadores
            $claimed = Tournament::whereKey($tournament->id)
                ->where('status', 'Open')
                ->whereColumn('players_count', '<', 'max_players')
                ->increment('players_count');

            if (! $claimed) {
                abort(422, 'As inscrições neste torneio estão fechadas.');
            }

            TournamentPlayer::create(['tournament_id' => $tournament->id, 'user_id' => $user->id]);

            if ($tournament->entry_fee > 0) {
                $paid = $this->wallet->debit($user, $tournament->entry_fee, [
                    'type' => 'EntryFee',
                    'tournament_id' => $tournament->id,
                    'description' => "Inscrição no torneio {$tournament->name}",
                ]);

                if (! $paid) {
                    throw new InsufficientCoinsException($user, $tournament->entry_fee);
                }
            }
        });

        $tournament->refresh();

        // Quadro completo: o torneio começa logo. Se outro pedido o começou ao mesmo tempo,
        // a inscrição continua válida e devolvemos o torneio já a decorrer.
        if ($tournament->players_count >= $tournament->max_players) {
            try {
                return $this->start($tournament);
            } catch (HttpException) {
                return $tournament->fresh();
            }
        }

        return $tournament;
    }

    public function unregister(Tournament $tournament, User $user): Tournament
    {
        DB::transaction(function () use ($tournament, $user) {
            // UPDATE condicional: se o torneio começou entretanto, já não se pode sair
            $claimed = Tournament::whereKey($tournament->id)
                ->where('status', 'Open')
                ->where('players_count', '>', 0)
                ->decrement('players_count');
            if (! $claimed) {
                abort(422, Tournament::whereKey($tournament->id)->value('status') === 'Open'
                    ? 'Não estás inscrito neste torneio.'
                    : 'O torneio já começou, já não é possível sair.');
            }

            // Se não estava inscrito, o abort desfaz o decremento
            $removed = TournamentPlayer::where('tournament_id', $tournament->id)->where('user_id', $user->id)->delete();
            if (! $removed) {
                abort(422, 'Não estás inscrito neste torneio.');
            }

            $this->refund($tournament, $user, "Saída do torneio {$tournament->name}: inscrição devolvida");
        });

        return $tournament->fresh();
    }

    // Só antes de começar: todos os inscritos recebem a inscrição de volta
    public function cancel(Tournament $tournament): Tournament
    {
        DB::transaction(function () use ($tournament) {
            $claimed = Tournament::whereKey($tournament->id)
                ->where('status', 'Open')
                ->update(['status' => 'Cancelled', 'ended_at' => now()]);

            if (! $claimed) {
                abort(422, 'Só é possível cancelar um torneio que ainda não começou.');
            }

            $users = User::withTrashed()->whereIn('id', $tournament->players()->pluck('user_id'))->get();
            foreach ($users as $user) {
                $this->refund($tournament, $user, "Torneio {$tournament->name} cancelado: inscrição devolvida");
            }
        });

        return $tournament->fresh();
    }

    // Sorteia o quadro. Se faltarem jogadores para completar o quadro, há isenções na 1.ª ronda.
    public function start(Tournament $tournament): Tournament
    {
        return DB::transaction(function () use ($tournament) {
            $claimed = Tournament::whereKey($tournament->id)
                ->where('status', 'Open')
                ->where('players_count', '>=', 2)
                ->update(['status' => 'Running', 'started_at' => now()]);

            if (! $claimed) {
                abort(422, 'O torneio tem de estar aberto e ter pelo menos 2 jogadores.');
            }

            $players = $tournament->players()->pluck('user_id')->shuffle()->values();

            $size = 2;
            $rounds = 1;
            while ($size < $players->count()) {
                $size *= 2;
                $rounds++;
            }
            $tournament->update(['rounds' => $rounds]);

            // Cada encontro da 1.ª ronda tem pelo menos um jogador (há sempre mais de size/2 inscritos)
            $half = intdiv($size, 2);
            for ($round = 1, $count = $half; $round <= $rounds; $round++, $count = intdiv($count, 2)) {
                for ($position = 0; $position < $count; $position++) {
                    TournamentMatch::create([
                        'tournament_id' => $tournament->id,
                        'round' => $round,
                        'position' => $position,
                        'player1_user_id' => $round === 1 ? $players[$position] : null,
                        'player2_user_id' => $round === 1 ? ($players[$position + $half] ?? null) : null,
                        'status' => $round === 1 ? 'Ready' : 'Pending',
                    ]);
                }
            }

            $byes = $tournament->matches()->where('round', 1)->whereNull('player2_user_id')->get();
            foreach ($byes as $match) {
                $this->decide($match, $match->player1_user_id);
            }

            return $tournament->fresh();
        });
    }

    // Vitória por falta de comparência, decidida pelo administrador
    public function walkover(TournamentMatch $match, int $winnerId): TournamentMatch
    {
        DB::transaction(function () use ($match, $winnerId) {
            $match->refresh();

            if (! in_array($winnerId, [(int) $match->player1_user_id, (int) $match->player2_user_id], true)) {
                abort(422, 'O vencedor tem de ser um dos jogadores do encontro.');
            }

            // UPDATE condicional: se o jogo começou entretanto, a vitória já não pode ser atribuída
            $claimed = TournamentMatch::whereKey($match->id)
                ->where('status', 'Ready')
                ->update(['status' => 'Finished']);
            if (! $claimed) {
                abort(422, 'Só é possível atribuir a vitória num encontro que ainda não começou.');
            }

            $this->decide($match, $winnerId);
        });

        return $match->fresh();
    }

    // O servidor WS vai começar o jogo de um encontro: as cores têm de ser as do quadro
    public function claimMatch(int $matchId, int $whiteId, int $blackId): TournamentMatch
    {
        $claimed = TournamentMatch::whereKey($matchId)
            ->where('status', 'Ready')
            ->where('player1_user_id', $whiteId)
            ->where('player2_user_id', $blackId)
            ->update(['status' => 'Playing']);

        if (! $claimed) {
            abort(409, 'Este jogo do torneio já não está disponível.');
        }

        return TournamentMatch::findOrFail($matchId);
    }

    // Chamado quando um jogo de torneio termina (dentro da transação do GameService)
    public function gameFinished(Game $game): void
    {
        $match = $this->matchOf($game);
        if (! $match) {
            return;
        }

        if (! $game->is_draw) {
            $this->decide($match, (int) $game->winner_user_id);

            return;
        }

        // 1.º empate: o jogo repete-se com as cores trocadas
        if ($match->replays === 0) {
            $match->update([
                'player1_user_id' => $match->player2_user_id,
                'player2_user_id' => $match->player1_user_id,
                'replays' => 1,
                'status' => 'Ready',
            ]);

            return;
        }

        // 2.º empate: passa quem jogou com as pretas
        $this->decide($match, (int) $game->player2_user_id);
    }

    // O jogo perdeu-se (reinício do servidor WS): o encontro volta a poder ser jogado
    public function gameInterrupted(Game $game): void
    {
        $this->matchOf($game)?->update(['status' => 'Ready']);
    }

    private function matchOf(Game $game): ?TournamentMatch
    {
        return TournamentMatch::whereKey($game->tournament_match_id)
            ->where('status', 'Playing')
            ->where('game_id', $game->id)
            ->first();
    }

    // Fecha o encontro e passa o vencedor para a ronda seguinte (ou termina o torneio)
    private function decide(TournamentMatch $match, int $winnerId): void
    {
        $loserId = (int) $match->player1_user_id === $winnerId ? $match->player2_user_id : $match->player1_user_id;
        $match->update(['winner_user_id' => $winnerId, 'status' => 'Finished']);

        $tournament = $match->tournament()->first();

        if ($loserId) {
            TournamentPlayer::where('tournament_id', $tournament->id)
                ->where('user_id', $loserId)
                ->update(['eliminated_round' => $match->round]);
        }

        if ($match->round === $tournament->rounds) {
            $this->finish($tournament, $winnerId);

            return;
        }

        // Posição par -> lado das brancas (player1) do encontro seguinte; ímpar -> pretas
        $next = $tournament->matches()
            ->where('round', $match->round + 1)
            ->where('position', intdiv($match->position, 2))
            ->firstOrFail();

        $next->update([$match->position % 2 === 0 ? 'player1_user_id' : 'player2_user_id' => $winnerId]);

        TournamentMatch::whereKey($next->id)
            ->where('status', 'Pending')
            ->whereNotNull('player1_user_id')
            ->whereNotNull('player2_user_id')
            ->update(['status' => 'Ready']);
    }

    private function finish(Tournament $tournament, int $championId): void
    {
        $tournament->update(['status' => 'Finished', 'winner_user_id' => $championId, 'ended_at' => now()]);

        $prizes = self::prizes($tournament->entry_fee, $tournament->players_count, $tournament->prize_rules);
        $rounds = $tournament->rounds;

        $this->award($tournament, $championId, 1, $prizes['champion'], 'Campeão');

        foreach ($tournament->players()->whereNotNull('eliminated_round')->get() as $player) {
            if ($player->eliminated_round === $rounds) {
                $this->award($tournament, $player->user_id, 2, $prizes['finalist'], 'Finalista');
            } elseif ($rounds >= 2 && $player->eliminated_round === $rounds - 1) {
                $this->award($tournament, $player->user_id, 3, $prizes['semifinalist'], 'Meias-finais');
            }
        }
    }

    private function award(Tournament $tournament, int $userId, int $position, int $coins, string $label): void
    {
        TournamentPlayer::where('tournament_id', $tournament->id)
            ->where('user_id', $userId)
            ->update(['final_position' => $position, 'prize_coins' => $coins]);

        if ($coins > 0) {
            $this->wallet->credit(User::withTrashed()->findOrFail($userId), $coins, [
                'type' => 'Prize',
                'tournament_id' => $tournament->id,
                'description' => "{$label} no torneio {$tournament->name}",
            ]);
        }
    }

    private function refund(Tournament $tournament, User $user, string $description): void
    {
        if ($tournament->entry_fee > 0) {
            $this->wallet->credit($user, $tournament->entry_fee, [
                'type' => 'Refund',
                'tournament_id' => $tournament->id,
                'description' => $description,
            ]);
        }
    }
}
