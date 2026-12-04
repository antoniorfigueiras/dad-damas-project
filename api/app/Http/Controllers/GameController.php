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

        if ($request->boolean('mine')) {
            $uid = $request->user()->id;
            $query->where(fn($q) => $q->where('player1_user_id', $uid)->orWhere('player2_user_id', $uid));
        }

        return response()->json($query->paginate(15));
    }

    public function show(Game $game)
    {
        return response()->json(
            $game->load(['player1:id,name,nickname', 'player2:id,name,nickname', 'winner:id,name,nickname', 'match'])
        );
    }
}
