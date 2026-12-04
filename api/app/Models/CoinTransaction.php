<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'user_id',
    'type',
    'status',
    'coins',
    'euros',
    'fee_euros',
    'payment_type',
    'payment_reference',
    'game_id',
    'tournament_id',
    'description',
])]
class CoinTransaction extends Model
{
    protected function casts(): array
    {
        return [
            'coins' => 'integer',
            'euros' => 'integer',
            'fee_euros' => 'decimal:2',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function tournament(): BelongsTo
    {
        return $this->belongsTo(Tournament::class);
    }

    public function game(): BelongsTo
    {
        return $this->belongsTo(Game::class);
    }
}
