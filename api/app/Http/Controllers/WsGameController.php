<?php

namespace App\Http\Controllers;

use App\Models\Game;
use App\Models\TournamentMatch;
use App\Models\User;
use App\Services\GameService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

// Endpoints usados apenas pelo servidor WebSocket (token de serviço WS_API_TOKEN)
class WsGameController extends Controller
{
    public function __construct(private GameService $games) {}

    // Rating e saldo de um jogador, antes de entrar num jogo competitivo
    public function user(User $user)
    {
        return response()->json([
            'id' => $user->id,
            'rating' => $user->rating,
            'coins_balance' => $user->coins_balance,
            'blocked' => $user->blocked,
        ]);
    }

    // Encontro de torneio que um jogador quer jogar: jogadores (player1 = brancas) e ritmo em ms
    public function tournamentMatch(TournamentMatch $match)
    {
        $match->load('tournament', 'player1', 'player2');
        $player = fn (?User $user) => $user ? [
            'id' => $user->id,
            'name' => $user->nickname ?? $user->name,
            'rating' => $user->rating,
            'photo_avatar_filename' => $user->photo_avatar_filename,
        ] : null;

        return response()->json([
            'id' => $match->id,
            'status' => $match->status,
            'round' => $match->round,
            'tournament' => [
                'id' => $match->tournament->id,
                'name' => $match->tournament->name,
                'rounds' => $match->tournament->rounds,
            ],
            'white' => $player($match->player1),
            'black' => $player($match->player2),
            'time_control' => [
                'base' => $match->tournament->time_base_seconds * 1000,
                'increment' => $match->tournament->time_increment_seconds * 1000,
            ],
        ]);
    }

    // Um jogo entre dois utilizadores registados começou
    public function store(Request $request)
    {
        $data = $request->validate([
            'mode' => 'required|in:Casual,Ranked,Tournament',
            'tournament_match_id' => 'nullable|required_if:mode,Tournament|integer|exists:tournament_matches,id',
            'type' => 'required|in:Classic,Rapid,Blitz',
            'opening_type' => 'sometimes|in:Free,2-move,3-move',
            'player1_user_id' => ['required', Rule::exists('users', 'id')->withoutTrashed()],
            'player2_user_id' => ['required', Rule::exists('users', 'id')->withoutTrashed(), 'different:player1_user_id'],
            'began_at' => 'nullable|date',
            'custom' => 'nullable|array',
        ]);

        if ($data['mode'] !== 'Tournament') {
            unset($data['tournament_match_id']);
        }

        return response()->json($this->games->start($data), 201);
    }

    // O jogo terminou no servidor WS
    public function end(Request $request, Game $game)
    {
        $players = [$game->player1_user_id, $game->player2_user_id];

        $data = $request->validate([
            'is_draw' => 'required|boolean',
            'winner_user_id' => ['nullable', 'required_if:is_draw,false', Rule::in($players)],
            'loser_user_id' => ['nullable', 'required_if:is_draw,false', Rule::in($players), 'different:winner_user_id'],
            'end_reason' => 'nullable|string|max:30',
            'ended_at' => 'nullable|date',
            'total_time' => 'nullable|numeric|min:0',
            'player1_captures' => 'sometimes|integer|min:0|max:12',
            'player2_captures' => 'sometimes|integer|min:0|max:12',
            'total_moves' => 'sometimes|integer|min:0',
            'moves_notation' => 'nullable|array',
            'custom' => 'nullable|array',
        ]);

        if ($data['is_draw']) {
            $data['winner_user_id'] = null;
            $data['loser_user_id'] = null;
        }

        return response()->json($this->games->finish($game, $data));
    }

    // O servidor WS arrancou: os jogos que estavam a decorrer antes do arranque perderam-se
    public function interrupt(Request $request)
    {
        $request->validate(['started_before' => 'nullable|date']);

        $games = Game::where('status', 'Playing')
            ->when($request->filled('started_before'), fn ($q) => $q->where('began_at', '<', $request->date('started_before')))
            ->get();

        $count = 0;
        // Um jogo com problemas não impede os outros de serem interrompidos (e reembolsados)
        foreach ($games as $game) {
            try {
                $count += $this->games->interrupt($game) ? 1 : 0;
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return response()->json(['interrupted' => $count]);
    }
}
