<?php

// Ponto 18 — configuração do sistema e de negócio

use App\Models\AdminLog;
use App\Models\Setting;
use App\Models\Tournament;
use App\Models\User;
use App\Services\Settings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

beforeEach(function () {
    config()->set('services.ws.token', 'segredo-teste-ws');
    config()->set('services.ws.url', 'http://ws.teste');
    Http::fake(['ws.teste/*' => Http::response(['ok' => true])]);
});

function settingsAdmin(): User
{
    return User::factory()->create(['type' => 'A', 'nickname' => 'cfg'.fake()->unique()->numberBetween(1, 99999)]);
}

// Altera definições como administrador (o motivo é obrigatório)
function changeSettings(array $values, string $reason = 'Teste de configuração')
{
    return test()->actingAs(settingsAdmin(), 'sanctum')->putJson('/api/admin/settings', [...$values, 'reason' => $reason]);
}

function rankedStart(User $p1, User $p2)
{
    return test()->withToken('segredo-teste-ws')->postJson('/api/ws/games', [
        'mode' => 'Ranked', 'type' => 'Rapid', 'player1_user_id' => $p1->id, 'player2_user_id' => $p2->id,
    ]);
}

test('só administradores veem e mudam a configuração', function () {
    $this->getJson('/api/admin/settings')->assertUnauthorized();
    $this->actingAs(User::factory()->create(), 'sanctum')->getJson('/api/admin/settings')->assertForbidden();

    $this->actingAs(settingsAdmin(), 'sanctum')->getJson('/api/admin/settings')
        ->assertOk()
        ->assertJsonPath('values.ranked_entry_fee', 10)
        ->assertJsonPath('defaults.maintenance', false);
});

test('mudar exige motivo, fica no registo com antes/depois e é enviado ao WS', function () {
    changeSettings(['ranked_entry_fee' => 15], '')->assertUnprocessable()->assertJsonValidationErrors('reason');

    changeSettings(['ranked_entry_fee' => 15, 'announcement' => 'Manutenção às 22h'])
        ->assertOk()
        ->assertJsonPath('values.ranked_entry_fee', 15)
        ->assertJsonPath('changes.ranked_entry_fee.from', 10)
        ->assertJsonPath('changes.ranked_entry_fee.to', 15)
        ->assertJsonPath('ws_notified', true);

    $log = AdminLog::where('action', 'update_settings')->first();
    expect($log->reason)->toBe('Teste de configuração')
        ->and($log->data['changes']['announcement']['to'])->toBe('Manutenção às 22h');

    // As definições públicas mudam logo (a cache foi limpa) e o WS recebeu-as para enviar a todos
    $this->getJson('/api/settings')
        ->assertJsonPath('ranked_entry_fee', 15)
        ->assertJsonPath('ranked_prize', 27)
        ->assertJsonPath('announcement', 'Manutenção às 22h');

    Http::assertSent(fn ($r) => $r->url() === 'http://ws.teste/internal/settings' && $r['announcement'] === 'Manutenção às 22h');
});

test('valores fora dos limites e repartições impossíveis são recusados', function () {
    changeSettings(['ranked_platform_fee_percent' => 80])->assertJsonValidationErrors('ranked_platform_fee_percent');
    changeSettings(['tournament_sizes' => [4, 32]])->assertJsonValidationErrors('tournament_sizes.1');
    changeSettings(['tournament_sizes' => []])->assertJsonValidationErrors('tournament_sizes');

    // 50% ao finalista + 2 × 10% → o campeão ficava com 30%, menos do que o finalista
    changeSettings(['tournament_finalist_percent' => 50])->assertJsonValidationErrors('tournament_finalist_percent');

    // Nada mudou → 422
    changeSettings(['ranked_entry_fee' => 10])->assertUnprocessable();
    expect(Setting::count())->toBe(0);
});

test('um jogo competitivo já começado mantém as regras com que começou', function () {
    [$ana, $rui] = User::factory()->count(2)->create(['coins_balance' => 100]);
    $gameId = rankedStart($ana, $rui)->assertCreated()->json('id');

    // A meio do jogo, o administrador muda a inscrição e a taxa
    changeSettings(['ranked_entry_fee' => 20, 'ranked_platform_fee_percent' => 50])->assertOk();

    test()->withToken('segredo-teste-ws')->postJson("/api/ws/games/{$gameId}/end", [
        'is_draw' => false, 'winner_user_id' => $ana->id, 'loser_user_id' => $rui->id, 'end_reason' => 'CaptureAll',
    ])->assertOk();

    // Pagou 10 e ganhou 18 (regras do início), não 20 (= 40 − 50%)
    expect($ana->fresh()->coins_balance)->toBe(100 - 10 + 18);

    // O jogo seguinte já usa os valores novos
    $next = rankedStart($ana, $rui)->assertCreated();
    expect($next->json('entry_fee'))->toBe(20)
        ->and($next->json('platform_fee_percent'))->toBe(50);
});

test('um torneio guarda as percentagens do momento em que foi criado', function () {
    $admin = settingsAdmin();
    $id = $this->actingAs($admin, 'sanctum')->postJson('/api/tournaments', [
        'name' => 'Taça', 'entry_fee' => 10, 'max_players' => 8, 'time_base_minutes' => 5, 'time_increment_seconds' => 3,
    ])->assertCreated()->assertJsonPath('prizes.pool', 72)->json('id');

    changeSettings(['tournament_platform_fee_percent' => 20])->assertOk();

    // O torneio já criado continua com 10% de taxa; um novo usa 20%
    expect(Tournament::find($id)->prize_rules['platform_fee_percent'])->toBe(10);
    $this->getJson("/api/tournaments/{$id}")->assertJsonPath('prizes.pool', 72);

    $this->actingAs($admin, 'sanctum')->postJson('/api/tournaments', [
        'name' => 'Taça 2', 'entry_fee' => 10, 'max_players' => 8, 'time_base_minutes' => 5, 'time_increment_seconds' => 3,
    ])->assertJsonPath('prizes.pool', 64);
});

test('os tamanhos de torneio permitidos vêm da configuração', function () {
    changeSettings(['tournament_sizes' => [4]])->assertOk();

    $this->actingAs(settingsAdmin(), 'sanctum')->postJson('/api/tournaments', [
        'name' => 'Grande', 'entry_fee' => 0, 'max_players' => 8, 'time_base_minutes' => 5, 'time_increment_seconds' => 3,
    ])->assertJsonValidationErrors('max_players');
});

test('em manutenção não começam competitivos nem há inscrições, mas os casuais continuam', function () {
    changeSettings(['maintenance' => true])->assertOk();
    [$ana, $rui] = User::factory()->count(2)->create(['coins_balance' => 100]);

    rankedStart($ana, $rui)->assertStatus(503)->assertJsonPath('maintenance', true);
    expect($ana->fresh()->coins_balance)->toBe(100);

    $this->withToken('segredo-teste-ws')->postJson('/api/ws/games', [
        'mode' => 'Casual', 'type' => 'Rapid', 'player1_user_id' => $ana->id, 'player2_user_id' => $rui->id,
    ])->assertCreated();

    $tournament = Tournament::create([
        'name' => 'T', 'entry_fee' => 10, 'max_players' => 4, 'time_base_seconds' => 300,
        'time_increment_seconds' => 3, 'created_by' => settingsAdmin()->id,
    ]);
    $this->actingAs($ana, 'sanctum')->postJson("/api/tournaments/{$tournament->id}/registration")->assertStatus(503);
});

test('registo, compras e levantamentos podem ser desligados', function () {
    changeSettings(['registration_open' => false, 'purchases_enabled' => false, 'withdrawals_enabled' => false])->assertOk();

    $this->postJson('/api/register', [
        'name' => 'Nova', 'email' => 'nova@example.com', 'nickname' => 'nova',
        'password' => 'segredo', 'password_confirmation' => 'segredo',
    ])->assertStatus(503);

    $player = User::factory()->create(['coins_balance' => 500]);
    $this->actingAs($player, 'sanctum')->postJson('/api/wallet/purchases', ['type' => 'MBWAY', 'reference' => '912345678', 'value' => 5])
        ->assertStatus(503);
    $this->actingAs($player, 'sanctum')->postJson('/api/wallet/withdrawals', ['type' => 'MBWAY', 'reference' => '912345678', 'value' => 5])
        ->assertStatus(503);

    // O gateway de pagamentos nunca chegou a ser chamado
    Http::assertNotSent(fn ($r) => str_contains($r->url(), 'payments'));
});

test('repor a omissão de um grupo apaga as alterações desse grupo', function () {
    changeSettings(['maintenance' => true, 'ranked_entry_fee' => 25])->assertOk();

    $this->actingAs(settingsAdmin(), 'sanctum')
        ->postJson('/api/admin/settings/reset', ['group' => 'system', 'reason' => 'Fim da manutenção'])
        ->assertOk()
        ->assertJsonPath('values.maintenance', false)
        ->assertJsonPath('values.ranked_entry_fee', 25);

    expect(Setting::pluck('key')->all())->toBe(['ranked_entry_fee'])
        ->and(app(Settings::class)->get('maintenance'))->toBeFalse();
});
