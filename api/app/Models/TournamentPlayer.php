<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'tournament_id',
    'user_id',
    'eliminated_round',
    'final_position',
    'prize_coins',
])]
class TournamentPlayer extends Model
{
    protected function casts(): array
    {
        return [
            'eliminated_round' => 'integer',
            'final_position' => 'integer',
            'prize_coins' => 'integer',
        ];
    }

    public function tournament(): BelongsTo
    {
        return $this->belongsTo(Tournament::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
