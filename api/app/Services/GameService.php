<?php

namespace App\Services;

use App\Exceptions\InsufficientCoinsException;
use App\Exceptions\MaintenanceException;
use App\Models\Game;
use App\Models\User;
use Illuminate\Support\Facades\DB;

// Registo dos jogos jogados no servidor WS: início (inscrições), fim (prémio e rating) e interrupção (reembolso)
class GameService
{
    public function __construct(private Wallet $wallet, private TournamentService $tournaments) {}

    // O vencedor leva o pote (2 inscrições) menos a taxa da plataforma: 10 + 10 -> 18.
    // A taxa é a gravada no jogo quando começou (ponto 18); sem ela, a que está em vigor.
    public static function prize(int $entryFee, ?int $feePercent = null): int
    {
        $pot = $entryFee * 2;
        $feePercent ??= app(Settings::class)->get('ranked_platform_fee_percent');

        return $pot - intdiv($pot * $feePercent, 100);
    }

    // Variação Elo do jogador 1 (score: 1 vitória, 0.5 empate, 0 derrota); o jogador 2 varia o simétrico
    public static function ratingChange(int $rating1, int $rating2, float $score1): int
    {
        $expected1 = 1 / (1 + 10 ** (($rating2 - $rating1) / 400));

        return (int) round(config('games.elo_k') * ($score1 - $expected1));
    }

    public function start(array $data): Game
    {
        $settings = app(Settings::class);
        $ranked = $data['mode'] === 'Ranked';

        // Ponto 18: em manutenção não começam jogos competitivos novos (os de torneio já começados continuam)
        if ($ranked && $settings->get('maintenance')) {
            throw new MaintenanceException;
        }

        return DB::transaction(function () use ($data, $ranked, $settings) {

            // Jogo de torneio: o encontro tem de estar pronto e com estes jogadores (player1 = brancas)
            $match = null;
            if ($data['mode'] === 'Tournament') {
                $match = $this->tournaments->claimMatch($data['tournament_match_id'], $data['player1_user_id'], $data['player2_user_id']);
            }

            $game = Game::create([
                ...$data,
                'status' => 'Playing',
                'began_at' => $data['began_at'] ?? now(),
                // Inscrição e taxa em vigor neste momento ficam gravadas no jogo
                'entry_fee' => $ranked ? $settings->get('ranked_entry_fee') : 0,
                'platform_fee_percent' => $ranked ? $settings->get('ranked_platform_fee_percent') : null,
            ]);

            $match?->update(['game_id' => $game->id]);

            // Se um dos jogadores não tiver saldo, a exceção desfaz o jogo e o débito do outro
            if ($ranked) {
                foreach ([$game->player1, $game->player2] as $player) {
                    $paid = $this->wallet->debit($player, $game->entry_fee, [
                        'type' => 'EntryFee',
                        'game_id' => $game->id,
                        'description' => "Inscrição no jogo competitivo #{$game->id}",
                    ]);

                    if (! $paid) {
                        throw new InsufficientCoinsException($player, $game->entry_fee);
                    }
                }
            }

            return $game;
        });
    }

    // Idempotente: se o jogo já tinha terminado, não paga prémios nem mexe no rating outra vez
    public function finish(Game $game, array $result): Game
    {
        return DB::transaction(function () use ($game, $result) {
            $claimed = Game::whereKey($game->id)->where('status', 'Playing')->update(['status' => 'Ended']);
            $game->refresh();

            if (! $claimed) {
                return $game;
            }

            $game->update($result);

            if ($game->mode === 'Ranked') {
                $this->settleRanked($game);
            } elseif ($game->mode === 'Tournament') {
                // No torneio não há prémio por jogo, só conta para o rating e para o quadro
                $this->applyRating($game);
                $this->tournaments->gameFinished($game);
            }

            return $game->fresh();
        });
    }

    // Jogo que deixou de existir no servidor WS (ex.: o servidor reiniciou): devolve as inscrições
    public function interrupt(Game $game): bool
    {
        return DB::transaction(function () use ($game) {
            $claimed = Game::whereKey($game->id)
                ->where('status', 'Playing')
                ->update(['status' => 'Interrupted', 'ended_at' => now()]);

            if (! $claimed) {
                return false;
            }

            if ($game->tournament_match_id) {
                $this->tournaments->gameInterrupted($game);
            }

            if ($game->entry_fee > 0) {
                foreach ([$game->player1, $game->player2] as $player) {
                    $this->wallet->credit($player, $game->entry_fee, [
                        'type' => 'Refund',
                        'game_id' => $game->id,
                        'description' => "Jogo #{$game->id} interrompido: inscrição devolvida",
                    ]);
                }
            }

            return true;
        });
    }

    private function settleRanked(Game $game): void
    {
        $player1 = User::withTrashed()->findOrFail($game->player1_user_id);
        $player2 = User::withTrashed()->findOrFail($game->player2_user_id);

        if ($game->is_draw) {
            foreach ([$player1, $player2] as $player) {
                $this->wallet->credit($player, $game->entry_fee, [
                    'type' => 'Refund',
                    'game_id' => $game->id,
                    'description' => "Empate no jogo #{$game->id}: inscrição devolvida",
                ]);
            }
        } else {
            $winner = (int) $game->winner_user_id === $player1->id ? $player1 : $player2;
            $this->wallet->credit($winner, self::prize($game->entry_fee, $game->platform_fee_percent), [
                'type' => 'Prize',
                'game_id' => $game->id,
                'description' => "Vitória no jogo competitivo #{$game->id}",
            ]);
        }

        $this->applyRating($game);
    }

    // Elo dos dois jogadores, guardando a variação no jogo
    private function applyRating(Game $game): void
    {
        $player1 = User::withTrashed()->findOrFail($game->player1_user_id);
        $player2 = User::withTrashed()->findOrFail($game->player2_user_id);

        $score1 = match (true) {
            $game->is_draw => 0.5,
            (int) $game->winner_user_id === $player1->id => 1.0,
            default => 0.0,
        };

        $change = self::ratingChange($player1->rating, $player2->rating, $score1);
        $min = config('games.min_rating');
        $new1 = max($min, $player1->rating + $change);
        $new2 = max($min, $player2->rating - $change);

        User::withTrashed()->whereKey($player1->id)->update(['rating' => $new1]);
        User::withTrashed()->whereKey($player2->id)->update(['rating' => $new2]);

        $game->update([
            'player1_rating_change' => $new1 - $player1->rating,
            'player2_rating_change' => $new2 - $player2->rating,
        ]);
    }
}
