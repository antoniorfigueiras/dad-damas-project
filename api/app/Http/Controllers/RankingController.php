<?php

namespace App\Http\Controllers;

use App\Models\Game;
use App\Models\Tournament;
use App\Models\User;

// Ranking público dos jogadores (ponto 14: "competitive rank").
// O rating (Elo) só muda nos jogos competitivos e nos torneios,
// por isso as vitórias, empates e derrotas também só contam esses jogos.
class RankingController extends Controller
{
    // Quantos jogadores aparecem na tabela
    private const LIMIT = 100;

    public function index()
    {
        // Jogos que contam para o ranking: competitivos e de torneio já terminados
        $games = Game::where('status', 'Ended')
            ->whereIn('mode', ['Ranked', 'Tournament'])
            ->get(['player1_user_id', 'player2_user_id', 'winner_user_id', 'is_draw']);

        // Jogos, vitórias, empates e derrotas de cada jogador (uma só passagem pelos jogos)
        $stats = [];
        foreach ($games as $game) {
            foreach ([(int) $game->player1_user_id, (int) $game->player2_user_id] as $uid) {
                $s = $stats[$uid] ?? ['games' => 0, 'wins' => 0, 'draws' => 0, 'losses' => 0];
                $s['games']++;
                if ($game->is_draw) {
                    $s['draws']++;
                } elseif ((int) $game->winner_user_id === $uid) {
                    $s['wins']++;
                } elseif ($game->winner_user_id !== null) {
                    $s['losses']++;
                }
                $stats[$uid] = $s;
            }
        }

        // Torneios ganhos por cada jogador
        $titles = Tournament::where('status', 'Finished')
            ->whereNotNull('winner_user_id')
            ->selectRaw('winner_user_id, COUNT(*) as total')
            ->groupBy('winner_user_id')
            ->pluck('total', 'winner_user_id');

        // Só jogadores com pelo menos um jogo que conta; ficam de fora os
        // administradores, as contas bloqueadas ou apagadas e as contas de teste
        // (estas têm botões para ganhar logo e estragavam a classificação)
        $players = User::where('type', 'P')
            ->where('blocked', false)
            ->whereNotIn('email', config('games.test_accounts', []))
            ->whereIn('id', array_keys($stats))
            ->get(['id', 'name', 'nickname', 'photo_avatar_filename', 'rating'])
            ->map(function (User $user) use ($stats, $titles) {
                $s = $stats[$user->id];

                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'nickname' => $user->nickname,
                    'photo_avatar_filename' => $user->photo_avatar_filename,
                    'rating' => (int) $user->rating,
                    'games' => $s['games'],
                    'wins' => $s['wins'],
                    'draws' => $s['draws'],
                    'losses' => $s['losses'],
                    'win_rate' => round($s['wins'] / $s['games'] * 100, 1),
                    'tournaments_won' => (int) ($titles[$user->id] ?? 0),
                ];
            })
            // Ordem: rating; no empate, mais vitórias; depois menos jogos; depois o nome
            ->sort(fn ($a, $b) => [$b['rating'], $b['wins'], $a['games'], $a['name']]
                <=> [$a['rating'], $a['wins'], $b['games'], $b['name']])
            ->values();

        $total = $players->count();

        // Posição: quem tem o mesmo rating fica na mesma posição (1, 2, 2, 4…)
        $position = 0;
        $previous = null;
        $ranked = $players->take(self::LIMIT)->map(function (array $p, int $i) use (&$position, &$previous) {
            if ($p['rating'] !== $previous) {
                $position = $i + 1;
                $previous = $p['rating'];
            }

            return ['position' => $position] + $p;
        });

        return response()->json([
            'players' => $ranked,
            'total_players' => $total,
            'k_factor' => (int) config('games.elo_k'),
        ]);
    }
}
