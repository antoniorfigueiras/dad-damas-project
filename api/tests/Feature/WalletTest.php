<?php

use App\Models\CoinTransaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

function gatewayAccepts(): void
{
    Http::fake(['*' => Http::response(null, 201)]);
}

test('compra de Coroas credita o saldo já com a taxa de 10%', function () {
    gatewayAccepts();
    $user = User::factory()->create();

    $this->actingAs($user)->postJson('/api/wallet/purchases', [
        'type' => 'MBWAY',
        'reference' => '915785345',
        'value' => 10,
    ])->assertCreated()
        ->assertJsonPath('balance', 90)
        ->assertJsonPath('transaction.type', 'Purchase')
        ->assertJsonPath('transaction.coins', 90)
        ->assertJsonPath('transaction.fee_euros', '1.00');

    Http::assertSent(fn ($request) => str_ends_with($request->url(), '/api/payments')
        && $request['type'] === 'MBWAY'
        && $request['reference'] === '915785345'
        && $request['value'] === 10);
});

test('referências e valores inválidos são rejeitados sem chamar o gateway', function (array $payload) {
    gatewayAccepts();
    $user = User::factory()->create();

    $this->actingAs($user)->postJson('/api/wallet/purchases', $payload)->assertUnprocessable();

    Http::assertNothingSent();
    expect($user->fresh()->coins_balance)->toBe(0);
})->with([
    'mbway sem 9' => [['type' => 'MBWAY', 'reference' => '815785345', 'value' => 5]],
    'paypal sem email' => [['type' => 'PAYPAL', 'reference' => 'john.doe', 'value' => 5]],
    'iban curto' => [['type' => 'IBAN', 'reference' => 'PT5012345678', 'value' => 5]],
    'mb sem hífen' => [['type' => 'MB', 'reference' => '45634123456789', 'value' => 5]],
    'visa sem 4' => [['type' => 'VISA', 'reference' => '5321567812345678', 'value' => 5]],
    'tipo desconhecido' => [['type' => 'BITCOIN', 'reference' => 'abc', 'value' => 5]],
    'valor decimal' => [['type' => 'MB', 'reference' => '45634-123456789', 'value' => 3.01]],
    'valor acima de 99' => [['type' => 'MB', 'reference' => '45634-123456789', 'value' => 100]],
    'valor zero' => [['type' => 'MB', 'reference' => '45634-123456789', 'value' => 0]],
]);

test('pagamento recusado pelo gateway não altera o saldo', function () {
    Http::fake(['*' => Http::response(['message' => 'Invalid reference'], 422)]);
    $user = User::factory()->create();

    $this->actingAs($user)->postJson('/api/wallet/purchases', [
        'type' => 'MBWAY',
        'reference' => '901645932',
        'value' => 5,
    ])->assertUnprocessable();

    // O saldo não muda, mas a tentativa fica registada como falhada (auditoria, ponto 20)
    expect($user->fresh()->coins_balance)->toBe(0)
        ->and(CoinTransaction::count())->toBe(1)
        ->and(CoinTransaction::first()->status)->toBe('Failed');
});

test('levantamento debita o valor mais a taxa de 10%', function () {
    gatewayAccepts();
    $user = User::factory()->create(['coins_balance' => 200]);

    $this->actingAs($user)->postJson('/api/wallet/withdrawals', [
        'type' => 'IBAN',
        'reference' => 'PT50123456781234567812349',
        'value' => 10,
    ])->assertCreated()
        ->assertJsonPath('balance', 90)
        ->assertJsonPath('transaction.coins', -110)
        ->assertJsonPath('transaction.status', 'Completed');

    Http::assertSent(fn ($request) => str_ends_with($request->url(), '/api/withdraws') && $request['value'] === 10);
});

test('levantamento sem saldo suficiente é recusado', function () {
    gatewayAccepts();
    $user = User::factory()->create(['coins_balance' => 100]);

    $this->actingAs($user)->postJson('/api/wallet/withdrawals', [
        'type' => 'IBAN',
        'reference' => 'PT50123456781234567812349',
        'value' => 10,
    ])->assertUnprocessable();

    Http::assertNothingSent();
    expect($user->fresh()->coins_balance)->toBe(100);
});

test('levantamento recusado pelo gateway repõe o saldo', function () {
    Http::fake(['*' => Http::response(['message' => 'Invalid reference'], 422)]);
    $user = User::factory()->create(['coins_balance' => 200]);

    $this->actingAs($user)->postJson('/api/wallet/withdrawals', [
        'type' => 'IBAN',
        'reference' => 'XX50123456781234567812349',
        'value' => 10,
    ])->assertUnprocessable();

    expect($user->fresh()->coins_balance)->toBe(200)
        ->and(CoinTransaction::first()->status)->toBe('Failed');
});

test('carteira mostra saldo e histórico apenas do próprio jogador', function () {
    $user = User::factory()->create(['coins_balance' => 50]);
    $other = User::factory()->create();
    CoinTransaction::create(['user_id' => $user->id, 'type' => 'Bonus', 'coins' => 50]);
    CoinTransaction::create(['user_id' => $other->id, 'type' => 'Bonus', 'coins' => 10]);

    $this->actingAs($user)->getJson('/api/wallet')
        ->assertOk()
        ->assertJsonPath('balance', 50)
        ->assertJsonPath('coins_per_euro', 10);

    $this->actingAs($user)->getJson('/api/wallet/transactions')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.coins', 50);
});

test('administradores não podem comprar Coroas', function () {
    gatewayAccepts();
    $admin = User::factory()->create(['type' => 'A']);

    $this->actingAs($admin)->postJson('/api/wallet/purchases', [
        'type' => 'MB',
        'reference' => '45634-123456789',
        'value' => 5,
    ])->assertForbidden();
});
