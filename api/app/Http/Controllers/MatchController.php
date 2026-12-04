<?php

namespace App\Http\Controllers;

use App\Models\GameMatch;
use Illuminate\Http\Request;

class MatchController extends Controller
{
    public function index(Request $request)
    {
        $query = GameMatch::with(['player1:id,name,nickname', 'player2:id,name,nickname'])
            ->orderByDesc('id');

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->boolean('mine')) {
            $uid = $request->user()->id;
            $query->where(fn($q) => $q->where('player1_user_id', $uid)->orWhere('player2_user_id', $uid));
        }

        return response()->json($query->paginate(15));
    }

    public function show(GameMatch $match)
    {
        return response()->json(
            $match->load(['player1:id,name,nickname', 'player2:id,name,nickname', 'games'])
        );
    }
}
