<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'name',
    'description',
    'entry_fee',
    'max_players',
    'time_base_seconds',
    'time_increment_seconds',
    'status',
    'players_count',
    'rounds',
    'winner_user_id',
    'created_by',
    'started_at',
    'ended_at',
    'prize_rules',
])]
class Tournament extends Model
{
    protected function casts(): array
    {
        return [
            'entry_fee' => 'integer',
            'max_players' => 'integer',
            'time_base_seconds' => 'integer',
            'time_increment_seconds' => 'integer',
            'players_count' => 'integer',
            'rounds' => 'integer',
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
            'prize_rules' => 'array',
        ];
    }

    public function players(): HasMany
    {
        return $this->hasMany(TournamentPlayer::class);
    }

    public function matches(): HasMany
    {
        return $this->hasMany(TournamentMatch::class);
    }

    public function winner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'winner_user_id');
    }
}
