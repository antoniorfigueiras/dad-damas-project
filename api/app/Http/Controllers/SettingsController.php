<?php

namespace App\Http\Controllers;

use App\Services\GameService;

class SettingsController extends Controller
{
    // Regras de negócio públicas (moeda, taxas, inscrições)
    public function show()
    {
        return response()->json([
            'currency' => config('wallet.currency'),
            'coins_per_euro' => config('wallet.coins_per_euro'),
            'fee_percent' => config('wallet.fee_percent'),
            'min_euros' => config('wallet.min_euros'),
            'max_euros' => config('wallet.max_euros'),
            'ranked_entry_fee' => config('games.ranked_entry_fee'),
            'ranked_prize' => GameService::prize(config('games.ranked_entry_fee')),
        ]);
    }
}
