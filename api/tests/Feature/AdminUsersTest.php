<?php

// Ponto 17 — gestão de utilizadores e moderação pelos administradores

use App\Models\AdminLog;
use App\Models\Game;
use App\Models\Tournament;
use App\Models\TournamentPlayer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

beforeEach(function () {
    // O aviso ao servidor WS é simulado: nenhum teste depende de um WS a correr
    config()->set('services.ws.token', 'segredo-teste-ws');
    config()->set('services.ws.url', 'http://ws.teste');
    Http::fake(['ws.teste/*' => Http::response(['ok' => true, 'disconnected' => 1])]);
});

function adminUser(): User
{
    return User::factory()->create(['type' => 'A', 'nickname' => 'admin'.fake()->unique()->numberBetween(1, 99999)]);
}

test('só administradores acedem à gestão de utilizadores', function () {
    $this->getJson('/api/admin/users')->assertUnauthorized();

    $player = User::factory()->create();
    $this->actingAs($player, 'sanctum')->getJson('/api/admin/users')->assertForbidden();

    $this->actingAs(adminUser(), 'sanctum')->getJson('/api/admin/users')->assertOk();
});

test('a lista pesquisa por nome, email ou nickname e filtra por estado', function () {
    $admin = adminUser();
    User::factory()->create(['name' => 'Rui Mendes', 'nickname' => 'ruim']);
    User::factory()->create(['name' => 'Ana Costa', 'blocked' => true]);

    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/users?q=ruim')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Rui Mendes');

    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/users?status=blocked')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Ana Costa');

    // A password nunca sai na resposta
    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/users')->assertJsonMissingPath('data.0.password');
});

test('bloquear exige motivo, revoga os tokens, regista e avisa o servidor WS', function () {
    $admin = adminUser();
    $player = User::factory()->create();
    $player->createToken('browser');

    $this->actingAs($admin, 'sanctum')->postJson("/api/admin/users/{$player->id}/block")
        ->assertUnprocessable()->assertJsonValidationErrors('reason');

    $this->actingAs($admin, 'sanctum')
        ->postJson("/api/admin/users/{$player->id}/block", ['reason' => 'Linguagem ofensiva no chat'])
        ->assertOk()
        ->assertJsonPath('user.blocked', true)
        ->assertJsonPath('ws_notified', true);

    expect($player->fresh()->blocked)->toBeTrue()
        ->and($player->tokens()->count())->toBe(0);

    $this->assertDatabaseHas('admin_logs', [
        'admin_user_id' => $admin->id, 'action' => 'block', 'target_user_id' => $player->id,
        'reason' => 'Linguagem ofensiva no chat',
    ]);

    // A API pediu ao WS para desligar os sockets deste utilizador, com o token de serviço
    Http::assertSent(fn ($request) => $request->url() === "http://ws.teste/internal/users/{$player->id}/disconnect"
        && $request->hasHeader('Authorization', 'Bearer segredo-teste-ws'));

    // E já não consegue entrar
    // O actingAs(..., 'sanctum') mudou o guard por omissão; o login precisa do guard 'web' (sessão)
    $this->app['auth']->shouldUse('web');
    $this->postJson('/api/login', ['email' => $player->email, 'password' => 'password'])->assertForbidden();
});

test('o bloqueio vale mesmo com o servidor WS em baixo', function () {
    Http::fake(['ws.teste/*' => fn () => throw new ConnectionException('WS em baixo')]);
    $player = User::factory()->create();

    $this->actingAs(adminUser(), 'sanctum')
        ->postJson("/api/admin/users/{$player->id}/block", ['reason' => 'Batota'])
        ->assertOk()
        ->assertJsonPath('ws_notified', false);

    expect($player->fresh()->blocked)->toBeTrue();
});

test('ninguém se bloqueia ou apaga a si próprio, nem a outro administrador', function () {
    $admin = adminUser();
    $other = adminUser();

    $this->actingAs($admin, 'sanctum')->postJson("/api/admin/users/{$admin->id}/block", ['reason' => 'teste'])
        ->assertUnprocessable();
    $this->actingAs($admin, 'sanctum')->postJson("/api/admin/users/{$other->id}/block", ['reason' => 'teste'])
        ->assertUnprocessable();
    $this->actingAs($admin, 'sanctum')->deleteJson("/api/admin/users/{$other->id}", ['reason' => 'teste'])
        ->assertUnprocessable();

    expect($other->fresh()->blocked)->toBeFalse();
    expect(AdminLog::count())->toBe(0);
});

test('desbloquear também exige motivo e fica registado', function () {
    $admin = adminUser();
    $player = User::factory()->create(['blocked' => true]);

    $this->actingAs($admin, 'sanctum')->postJson("/api/admin/users/{$player->id}/unblock")
        ->assertUnprocessable();
    $this->actingAs($admin, 'sanctum')->postJson("/api/admin/users/{$player->id}/unblock", ['reason' => 'Pediu desculpa'])
        ->assertOk()->assertJsonPath('user.blocked', false);

    $this->assertDatabaseHas('admin_logs', ['action' => 'unblock', 'target_user_id' => $player->id]);
});

test('não se apaga quem está a jogar ou num torneio por acabar', function () {
    $admin = adminUser();
    [$a, $b] = User::factory(2)->create()->all();

    Game::create([
        'type' => 'Blitz', 'mode' => 'Casual', 'status' => 'Playing',
        'player1_user_id' => $a->id, 'player2_user_id' => $b->id,
    ]);
    $this->actingAs($admin, 'sanctum')->deleteJson("/api/admin/users/{$a->id}", ['reason' => 'Spam'])
        ->assertUnprocessable();

    $c = User::factory()->create();
    $tournament = Tournament::create([
        'name' => 'Aberto', 'entry_fee' => 0, 'max_players' => 4, 'time_base_seconds' => 300,
        'created_by' => $admin->id,
    ]);
    TournamentPlayer::create(['tournament_id' => $tournament->id, 'user_id' => $c->id]);
    $this->actingAs($admin, 'sanctum')->deleteJson("/api/admin/users/{$c->id}", ['reason' => 'Spam'])
        ->assertUnprocessable();

    expect($a->fresh())->not->toBeNull()->and($c->fresh())->not->toBeNull();
});

test('apagar faz soft delete, guarda o saldo perdido no registo e mantém a ficha', function () {
    $admin = adminUser();
    $player = User::factory()->create(['coins_balance' => 45]);

    $this->actingAs($admin, 'sanctum')->deleteJson("/api/admin/users/{$player->id}", ['reason' => 'Conta falsa'])
        ->assertOk();

    expect(User::find($player->id))->toBeNull()                 // já não aparece nas consultas normais
        ->and(User::withTrashed()->find($player->id))->not->toBeNull(); // mas a linha existe (histórico)

    $log = AdminLog::where('action', 'delete_user')->first();
    expect($log->data['coins_balance'])->toBe(45);

    // A ficha continua acessível, com o histórico de moderação
    $this->actingAs($admin, 'sanctum')->getJson("/api/admin/users/{$player->id}")
        ->assertOk()
        ->assertJsonPath('moderation.0.action', 'delete_user');

    // E aparece no filtro de contas apagadas
    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/users?status=deleted')
        ->assertJsonPath('data.0.id', $player->id);
});

test('criar um administrador novo', function () {
    $admin = adminUser();

    $this->actingAs($admin, 'sanctum')->postJson('/api/admin/admins', [
        'name' => 'Maria Admin', 'email' => 'maria@example.com', 'nickname' => 'maria',
        'password' => 'segredo', 'password_confirmation' => 'segredo',
    ])->assertCreated()->assertJsonPath('type', 'A');

    // O actingAs(..., 'sanctum') mudou o guard por omissão; o login precisa do guard 'web' (sessão)
    $this->app['auth']->shouldUse('web');
    $this->postJson('/api/login', ['email' => 'maria@example.com', 'password' => 'segredo'])->assertOk();
    $this->assertDatabaseHas('admin_logs', ['action' => 'create_admin']);
});

test('a ficha mostra saldo, transações, jogos e histórico de moderação', function () {
    $admin = adminUser();
    $player = User::factory()->create(['coins_balance' => 90]);
    $player->coinTransactions()->create(['type' => 'Purchase', 'status' => 'Completed', 'coins' => 90, 'euros' => 10]);

    $this->actingAs($admin, 'sanctum')->getJson("/api/admin/users/{$player->id}")
        ->assertOk()
        ->assertJsonPath('user.coins_balance', 90)
        ->assertJsonPath('transactions.0.coins', 90)
        ->assertJsonPath('games.played', 0)
        ->assertJsonPath('is_playing', false);
});

test('o registo de ações lista o que os administradores fizeram', function () {
    $admin = adminUser();
    $player = User::factory()->create();
    $this->actingAs($admin, 'sanctum')->postJson("/api/admin/users/{$player->id}/block", ['reason' => 'Batota']);

    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/logs')
        ->assertOk()
        ->assertJsonPath('data.0.action', 'block')
        ->assertJsonPath('data.0.admin.id', $admin->id)
        ->assertJsonPath('data.0.target.id', $player->id);
});
