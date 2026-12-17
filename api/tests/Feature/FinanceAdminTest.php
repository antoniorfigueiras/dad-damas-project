<?php

// Ponto 20 — análise financeira e auditoria

use App\Models\AdminLog;
use App\Models\CoinTransaction;
use App\Models\User;
use App\Services\Wallet;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function financeAdmin(): User
{
    return User::factory()->create(['type' => 'A', 'nickname' => 'fin'.fake()->unique()->numberBetween(1, 99999)]);
}

// Compra de X €: o jogador recebe X * 9 Coroas e a plataforma fica com 10% em euros
function buyCoins(User $user, int $euros): CoinTransaction
{
    return app(Wallet::class)->credit($user, $euros * 9, [
        'type' => 'Purchase', 'euros' => $euros, 'fee_euros' => $euros / 10,
        'payment_type' => 'MBWAY', 'payment_reference' => '912345678',
    ]);
}

test('só administradores veem as finanças', function () {
    $this->getJson('/api/admin/finance/summary')->assertUnauthorized();

    $this->actingAs(User::factory()->create(), 'sanctum')
        ->getJson('/api/admin/finance/summary')->assertForbidden();

    $this->actingAs(financeAdmin(), 'sanctum')
        ->getJson('/api/admin/finance/summary')->assertOk();
});

test('o resumo separa a receita em euros (taxas) da margem em Coroas', function () {
    $wallet = app(Wallet::class);
    [$ana, $rui] = User::factory()->count(2)->create();

    buyCoins($ana, 10);  // 90 Coroas, 1 € de taxa
    buyCoins($rui, 20);  // 180 Coroas, 2 € de taxa

    // Jogo competitivo: 10 + 10 de inscrição, 18 de prémio → ficam 2 Coroas na plataforma
    $wallet->debit($ana, 10, ['type' => 'EntryFee']);
    $wallet->debit($rui, 10, ['type' => 'EntryFee']);
    $wallet->credit($ana, 18, ['type' => 'Prize']);

    // Loja: 50 Coroas ficam na plataforma
    $wallet->debit($rui, 50, ['type' => 'Shop', 'description' => 'Tabuleiro de azulejo']);

    // Levantamento de 5 €: custa 55 Coroas, 0,50 € de taxa
    $wallet->debit($ana, 55, ['type' => 'Withdrawal', 'euros' => 5, 'fee_euros' => 0.5, 'payment_type' => 'IBAN']);

    $totals = $this->actingAs(financeAdmin(), 'sanctum')
        ->getJson('/api/admin/finance/summary')
        ->assertOk()
        ->json('totals');

    expect($totals['purchases_euros'])->toBe(30)
        ->and($totals['withdrawals_euros'])->toBe(5)
        ->and($totals['net_euros'])->toBe(25)
        ->and($totals['fees_euros'])->toEqual(3.5)
        ->and($totals['entry_fees_coins'])->toBe(20)
        ->and($totals['prizes_coins'])->toBe(18)
        ->and($totals['games_margin_coins'])->toBe(2)
        ->and($totals['shop_coins'])->toBe(50)
        ->and($totals['platform_coins'])->toBe(52);
});

test('as contas de teste ficam de fora, a não ser que se peça para incluir', function () {
    $tester = User::factory()->create(['email' => config('games.test_accounts')[0]]);
    $player = User::factory()->create();

    buyCoins($tester, 50);
    buyCoins($player, 10);

    $admin = financeAdmin();

    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/finance/summary')
        ->assertJsonPath('totals.purchases_euros', 10);

    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/finance/summary?include_tests=1')
        ->assertJsonPath('totals.purchases_euros', 60);
});

test('o resumo respeita o período e divide por mês', function () {
    $player = User::factory()->create();

    $this->travelTo(now()->setDate(2026, 10, 15));
    buyCoins($player, 5);
    $this->travelTo(now()->setDate(2026, 11, 20));
    buyCoins($player, 10);
    $this->travelBack();

    $admin = financeAdmin();

    $this->actingAs($admin, 'sanctum')
        ->getJson('/api/admin/finance/summary?from=2026-10-01&to=2026-11-30')
        ->assertOk()
        ->assertJsonPath('totals.purchases_euros', 15)
        ->assertJsonCount(2, 'months')
        ->assertJsonPath('months.0.month', '2026-10')
        ->assertJsonPath('months.1.purchases_euros', 10);

    // Datas trocadas são recusadas
    $this->actingAs($admin, 'sanctum')
        ->getJson('/api/admin/finance/summary?from=2026-11-30&to=2026-10-01')
        ->assertUnprocessable();
});

test('o livro-razão filtra por tipo e por utilizador', function () {
    $ana = User::factory()->create(['name' => 'Anabela Zulmira']);
    $rui = User::factory()->create(['name' => 'Rui Mendes']);
    buyCoins($ana, 10);
    buyCoins($rui, 10);
    app(Wallet::class)->debit($rui, 10, ['type' => 'EntryFee']);

    $admin = financeAdmin();

    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/finance/transactions?type=EntryFee')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.user.name', 'Rui Mendes');

    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/finance/transactions?q=zulmira')
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.user_id', $ana->id);

    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/finance/transactions?type=Inventado')
        ->assertUnprocessable();
});

test('exportar o livro-razão dá um CSV e fica no registo de ações', function () {
    $player = User::factory()->create(['name' => 'João Exporta']);
    buyCoins($player, 10);
    $admin = financeAdmin();

    $response = $this->actingAs($admin, 'sanctum')->get('/api/admin/finance/transactions/export');

    $response->assertOk();
    expect($response->headers->get('content-type'))->toContain('text/csv');

    $csv = $response->streamedContent();
    expect($csv)->toContain('id;data;utilizador_id')->toContain('João Exporta');

    $log = AdminLog::where('action', 'export_ledger')->first();
    expect($log)->not->toBeNull()
        ->and($log->admin_user_id)->toBe($admin->id)
        ->and($log->data['rows'])->toBe(1);
});

test('a reconciliação só aponta saldos que não batem com as transações', function () {
    $ok = User::factory()->create();
    $bad = User::factory()->create();
    buyCoins($ok, 10);
    buyCoins($bad, 10);

    // Alguém mexeu no saldo sem passar pelo Wallet (sem transação)
    $bad->forceFill(['coins_balance' => 500])->save();

    // Um levantamento falhado não conta: o Wallet::cancel já repôs o saldo
    $t = app(Wallet::class)->debit($ok, 20, ['type' => 'Withdrawal', 'status' => 'Pending', 'euros' => 1]);
    app(Wallet::class)->cancel($t);

    $this->actingAs(financeAdmin(), 'sanctum')->getJson('/api/admin/finance/reconciliation')
        ->assertOk()
        ->assertJsonPath('checked', 2)
        ->assertJsonCount(1, 'mismatches')
        ->assertJsonPath('mismatches.0.id', $bad->id)
        ->assertJsonPath('mismatches.0.ledger_balance', 90)
        ->assertJsonPath('mismatches.0.difference', 410);
});

test('as falhas mostram pagamentos recusados e levantamentos pendentes presos', function () {
    $player = User::factory()->create(['coins_balance' => 0]);

    CoinTransaction::create([
        'user_id' => $player->id, 'type' => 'Purchase', 'status' => 'Failed', 'coins' => 45,
        'euros' => 5, 'payment_type' => 'MBWAY', 'payment_reference' => '901234567',
        'description' => 'Invalid reference',
    ]);

    // Levantamento que ficou Pending há 1 hora (o servidor caiu antes da resposta do gateway)
    $player->forceFill(['coins_balance' => 100])->save();
    $this->travel(-1)->hours();
    app(Wallet::class)->debit($player, 55, ['type' => 'Withdrawal', 'status' => 'Pending', 'euros' => 5, 'payment_type' => 'IBAN']);
    $this->travelBack();

    $this->actingAs(financeAdmin(), 'sanctum')->getJson('/api/admin/finance/issues')
        ->assertOk()
        ->assertJsonCount(1, 'failed')
        ->assertJsonPath('failed.0.payment_type', 'MBWAY')
        ->assertJsonCount(1, 'stuck_pending')
        ->assertJsonPath('stuck_pending.0.type', 'Withdrawal');
});
