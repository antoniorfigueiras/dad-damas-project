<?php

// Ponto 19 — estatísticas e métricas da plataforma

use App\Models\Game;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

beforeEach(function () {
    config()->set('services.ws.token', 'segredo-teste-ws');
    config()->set('services.ws.url', 'http://ws.teste');
});

function statsAdmin(): User
{
    return User::factory()->create(['type' => 'A', 'nickname' => 'st'.fake()->unique()->numberBetween(1, 99999)]);
}

// Jogo terminado gravado (player1 = brancas)
function endedGame(User $white, User $black, array $attributes = []): Game
{
    return Game::create([
        'type' => 'Rapid', 'mode' => 'Casual', 'status' => 'Ended', 'opening_type' => 'Free',
        'player1_user_id' => $white->id, 'player2_user_id' => $black->id,
        'winner_user_id' => $white->id, 'loser_user_id' => $black->id, 'is_draw' => false,
        'began_at' => now()->subDay(), 'ended_at' => now()->subDay()->addMinutes(5),
        'total_time' => 300, 'total_moves' => 40, 'end_reason' => 'Resignation',
        ...$attributes,
    ]);
}

test('só administradores veem as estatísticas', function () {
    $this->getJson('/api/admin/stats')->assertUnauthorized();
    $this->actingAs(User::factory()->create(), 'sanctum')->getJson('/api/admin/stats')->assertForbidden();
    $this->actingAs(statsAdmin(), 'sanctum')->getJson('/api/admin/stats')->assertOk()->assertJsonPath('bucket', 'day');
});

test('jogos: totais, por modo, resultados das brancas e pretas e médias', function () {
    [$ana, $rui, $eva] = User::factory()->count(3)->create();
    endedGame($ana, $rui);
    endedGame($rui, $eva, ['mode' => 'Ranked', 'winner_user_id' => $eva->id, 'loser_user_id' => $rui->id, 'total_time' => 600, 'total_moves' => 60]);
    endedGame($eva, $ana, ['is_draw' => true, 'winner_user_id' => null, 'loser_user_id' => null, 'end_reason' => 'DrawAgreement']);
    endedGame($ana, $rui, ['status' => 'Interrupted']);

    $games = $this->actingAs(statsAdmin(), 'sanctum')->getJson('/api/admin/stats')->assertOk()->json('games');

    expect($games['totals']['ended'])->toBe(3)
        ->and($games['totals']['interrupted'])->toBe(1)
        ->and($games['totals']['avg_moves'])->toEqual(46.7)
        ->and($games['by_mode'])->toBe(['Casual' => 2, 'Ranked' => 1])
        ->and($games['results'])->toBe(['white' => 1, 'black' => 1, 'draws' => 1])
        ->and($games['by_end_reason']['Resignation'])->toBe(2);

    // A série tem um ponto por dia (30 dias), também nos dias sem jogos
    expect($games['series'])->toHaveCount(30)
        ->and(collect($games['series'])->sum('Casual'))->toBe(2);
});

test('utilizadores: registos, ativos, bloqueados, apagados e os mais ativos', function () {
    $ana = User::factory()->create(['nickname' => 'ana']);
    $rui = User::factory()->create();
    $blocked = User::factory()->create(['blocked' => true]);
    User::factory()->create()->delete();
    User::factory()->create(['created_at' => now()->subYear()]); // fora do período

    // A Ana joga 3 jogos, o Rui 2 e o bloqueado 1
    endedGame($ana, $rui);
    endedGame($ana, $rui);
    endedGame($blocked, $ana);

    $users = $this->actingAs(statsAdmin(), 'sanctum')->getJson('/api/admin/stats')->assertOk()->json('users');

    expect($users['totals']['players'])->toBe(4)
        ->and($users['totals']['blocked'])->toBe(1)
        ->and($users['totals']['deleted'])->toBe(1)
        ->and($users['totals']['registrations'])->toBe(4)
        ->and($users['totals']['active'])->toBe(3)
        ->and($users['top_players'][0])->toBe(['id' => $ana->id, 'name' => 'ana', 'games' => 3]);
});

test('as contas de teste ficam de fora, a não ser que se peça', function () {
    $tester = User::factory()->create(['email' => config('games.test_accounts')[0]]);
    [$ana, $rui] = User::factory()->count(2)->create();
    endedGame($tester, $ana);
    endedGame($ana, $rui);

    $admin = statsAdmin();
    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/stats')->assertJsonPath('games.totals.ended', 1);
    $this->actingAs($admin, 'sanctum')->getJson('/api/admin/stats?include_tests=1')->assertJsonPath('games.totals.ended', 2);
});

test('períodos longos agrupam por mês', function () {
    $this->actingAs(statsAdmin(), 'sanctum')
        ->getJson('/api/admin/stats?from=2026-01-01&to=2026-12-31')
        ->assertOk()
        ->assertJsonPath('bucket', 'month')
        ->assertJsonCount(12, 'games.series')
        ->assertJsonPath('games.series.0.bucket', '2026-01');
});

test('o "agora" vem do servidor WS e aguenta o WS em baixo', function () {
    Http::fake(['ws.teste/internal/stats' => Http::response(['ok' => true, 'games_playing' => 4, 'users_online' => 9])]);

    $this->actingAs(statsAdmin(), 'sanctum')->getJson('/api/admin/stats/live')
        ->assertOk()
        ->assertJsonPath('available', true)
        ->assertJsonPath('live.games_playing', 4);

    Http::assertSent(fn ($r) => $r->method() === 'GET' && $r->hasHeader('Authorization', 'Bearer segredo-teste-ws'));
});

test('sem resposta do WS o painel diz que o "agora" não está disponível', function () {
    Http::fake(['ws.teste/*' => fn () => throw new ConnectionException('WS em baixo')]);

    $this->actingAs(statsAdmin(), 'sanctum')->getJson('/api/admin/stats/live')
        ->assertOk()
        ->assertJsonPath('available', false)
        ->assertJsonPath('live', null);
});
