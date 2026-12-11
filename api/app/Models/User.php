<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable([
    'name',
    'email',
    'password',
    'type',
    'nickname',
    'blocked',
    'photo_avatar_filename',
    'custom',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, HasApiTokens, SoftDeletes;

    protected $appends = ['tester'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'blocked' => 'boolean',
            'custom' => 'array',
            'coins_balance' => 'integer',
            'rating' => 'integer',
        ];
    }

    public function coinTransactions(): HasMany
    {
        return $this->hasMany(CoinTransaction::class);
    }

    // Está a jogar um jogo gravado que ainda não terminou? (usado ao apagar contas)
    public function isPlaying(): bool
    {
        return Game::where('status', 'Playing')
            ->where(fn ($q) => $q->where('player1_user_id', $this->id)->orWhere('player2_user_id', $this->id))
            ->exists();
    }

    // Inscrito num torneio por começar, ou ainda em prova num torneio a decorrer
    public function isInActiveTournament(): bool
    {
        return TournamentPlayer::where('user_id', $this->id)
            ->whereNull('eliminated_round')
            ->whereHas('tournament', fn ($q) => $q->whereIn('status', ['Open', 'Running']))
            ->exists();
    }

    public function isAdmin(): bool
    {
        return $this->type === 'A';
    }

    // Conta de teste (config/games.php)
    protected function tester(): Attribute
    {
        return Attribute::get(fn () => in_array($this->email, config('games.test_accounts'), true));
    }

    public function gamesAsPlayer1(): HasMany
    {
        return $this->hasMany(Game::class, 'player1_user_id');
    }

    public function gamesAsPlayer2(): HasMany
    {
        return $this->hasMany(Game::class, 'player2_user_id');
    }

    public function matchesAsPlayer1(): HasMany
    {
        return $this->hasMany(GameMatch::class, 'player1_user_id');
    }

    public function matchesAsPlayer2(): HasMany
    {
        return $this->hasMany(GameMatch::class, 'player2_user_id');
    }
}
