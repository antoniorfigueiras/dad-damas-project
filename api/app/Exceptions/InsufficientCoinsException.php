<?php

namespace App\Exceptions;

use App\Models\User;
use Exception;
use Illuminate\Http\JsonResponse;

class InsufficientCoinsException extends Exception
{
    public function __construct(public User $user, public int $coins)
    {
        parent::__construct(($user->nickname ?? $user->name)." não tem {$coins} ".config('wallet.currency').' para a inscrição.');
    }

    public function render(): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'user_id' => $this->user->id,
        ], 422);
    }
}
