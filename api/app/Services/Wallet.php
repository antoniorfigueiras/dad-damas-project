<?php

namespace App\Services;

use App\Models\CoinTransaction;
use App\Models\User;
use Illuminate\Support\Facades\DB;

// Todas as alterações ao saldo passam por aqui, sempre com o registo da transação.
// O débito é um UPDATE condicional, por isso dois pedidos ao mesmo tempo nunca deixam o saldo negativo.
class Wallet
{
    public function credit(User $user, int $coins, array $attributes = []): CoinTransaction
    {
        return DB::transaction(function () use ($user, $coins, $attributes) {
            User::withTrashed()->whereKey($user->id)->increment('coins_balance', $coins);

            return CoinTransaction::create([...$attributes, 'user_id' => $user->id, 'coins' => $coins]);
        });
    }

    // Devolve null quando o saldo não chega
    public function debit(User $user, int $coins, array $attributes = []): ?CoinTransaction
    {
        return DB::transaction(function () use ($user, $coins, $attributes) {
            $updated = User::whereKey($user->id)
                ->where('coins_balance', '>=', $coins)
                ->decrement('coins_balance', $coins);

            if (! $updated) {
                return null;
            }

            return CoinTransaction::create([...$attributes, 'user_id' => $user->id, 'coins' => -$coins]);
        });
    }

    // Anula um débito pendente (ex.: levantamento recusado pelo gateway) e repõe o saldo
    public function cancel(CoinTransaction $transaction): void
    {
        DB::transaction(function () use ($transaction) {
            $transaction->update(['status' => 'Failed']);
            User::withTrashed()->whereKey($transaction->user_id)->increment('coins_balance', -$transaction->coins);
        });
    }
}
