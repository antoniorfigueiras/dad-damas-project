<?php

namespace App\Http\Controllers;

use App\Models\Game;
use Illuminate\Http\Request;

class GameController extends Controller
{
    public function index(Request $request)
    {
        $query = Game::with(['player1:id,name,nickname', 'player2:id,name,nickname'])
            ->orderByDesc('id');

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        if ($request->filled('mode')) {
            $query->where('mode', $request->mode);
        }

        if ($request->boolean('mine')) {
            $uid = $request->user()->id;
            $query->where(fn($q) => $q->where('player1_user_id', $uid)->orWhere('player2_user_id', $uid));
        }

        // Os lances só fazem falta no detalhe (replay)
        $games = $query->paginate(15);
        $games->getCollection()->each->makeHidden('moves_notation');

        return response()->json($games);
    }

    public function show(Request $request, Game $game)
    {
        // Jogos competitivos e de torneio são públicos; os casuais só os jogadores (e os administradores) veem
        $user = $request->user();
        $isPlayer = in_array($user->id, [(int) $game->player1_user_id, (int) $game->player2_user_id], true);
        if ($game->mode === 'Casual' && ! $isPlayer && ! $user->isAdmin()) {
            return response()->json(['message' => 'Este jogo é privado.'], 403);
        }

        return response()->json(
            $game->load(['player1:id,name,nickname', 'player2:id,name,nickname', 'winner:id,name,nickname', 'match'])
        );
    }
}
