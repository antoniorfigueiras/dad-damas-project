<?php

use App\Models\CoinTransaction;
use App\Models\Game;
use App\Models\User;
use App\Services\GameService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    config()->set('services.ws.token', 'segredo-teste-ws');
});

function startRanked(User $p1, User $p2)
{
    return test()->withToken('segredo-teste-ws')->postJson('/api/ws/games', [
        'mode' => 'Ranked',
        'type' => 'Rapid',
        'player1_user_id' => $p1->id,
        'player2_user_id' => $p2->id,
    ]);
}

function endGame(int $gameId, array $result)
{
    return test()->withToken('segredo-teste-ws')->postJson("/api/ws/games/{$gameId}/end", $result);
}

test('prémio e variação Elo seguem as regras definidas', function () {
    expect(GameService::prize(10))->toBe(18)
        ->and(GameService::ratingChange(1200, 1200, 1))->toBe(16)
        ->and(GameService::ratingChange(1200, 1200, 0.5))->toBe(0)
        ->and(GameService::ratingChange(1600, 1200, 1))->toBe(3)
        ->and(GameService::ratingChange(1200, 1600, 1))->toBe(29);
});

test('jogo competitivo cobra a inscrição aos dois jogadores', function () {
    $p1 = User::factory()->create(['coins_balance' => 50]);
    $p2 = User::factory()->create(['coins_balance' => 10]);

    startRanked($p1, $p2)
        ->assertCreated()
        ->assertJsonPath('mode', 'Ranked')
        ->assertJsonPath('entry_fee', 10);

    expect($p1->fresh()->coins_balance)->toBe(40)
        ->and($p2->fresh()->coins_balance)->toBe(0)
        ->and(CoinTransaction::where('type', 'EntryFee')->count())->toBe(2);
});

test('sem saldo de um dos jogadores o jogo não começa e ninguém paga', function () {
    $p1 = User::factory()->create(['coins_balance' => 50]);
    $p2 = User::factory()->create(['coins_balance' => 5]);

    startRanked($p1, $p2)
        ->assertUnprocessable()
        ->assertJsonPath('user_id', $p2->id);

    expect($p1->fresh()->coins_balance)->toBe(50)
        ->and($p2->fresh()->coins_balance)->toBe(5)
        ->and(Game::count())->toBe(0)
        ->and(CoinTransaction::count())->toBe(0);
});

test('vencedor recebe o prémio e os ratings são atualizados uma só vez', function () {
    $p1 = User::factory()->create(['coins_balance' => 10]);
    $p2 = User::factory()->create(['coins_balance' => 10]);
    $gameId = startRanked($p1, $p2)->json('id');

    $result = [
        'is_draw' => false,
        'winner_user_id' => $p2->id,
        'loser_user_id' => $p1->id,
        'end_reason' => 'CaptureAll',
    ];

    endGame($gameId, $result)
        ->assertOk()
        ->assertJsonPath('player1_rating_change', -16)
        ->assertJsonPath('player2_rating_change', 16);

    // O servidor WS pode repetir o pedido (ex.: falha de rede); não paga duas vezes
    endGame($gameId, $result)->assertOk();

    expect($p2->fresh()->coins_balance)->toBe(18)
        ->and($p2->fresh()->rating)->toBe(1216)
        ->and($p1->fresh()->coins_balance)->toBe(0)
        ->and($p1->fresh()->rating)->toBe(1184)
        ->and(CoinTransaction::where('type', 'Prize')->count())->toBe(1);
});

test('empate devolve a inscrição aos dois jogadores', function () {
    $p1 = User::factory()->create(['coins_balance' => 10, 'rating' => 1300]);
    $p2 = User::factory()->create(['coins_balance' => 10, 'rating' => 1300]);
    $gameId = startRanked($p1, $p2)->json('id');

    endGame($gameId, ['is_draw' => true, 'end_reason' => 'DrawAgreement'])->assertOk();

    expect($p1->fresh()->coins_balance)->toBe(10)
        ->and($p2->fresh()->coins_balance)->toBe(10)
        ->and($p1->fresh()->rating)->toBe(1300);
});

test('vencedor tem de ser um dos jogadores', function () {
    $p1 = User::factory()->create(['coins_balance' => 10]);
    $p2 = User::factory()->create(['coins_balance' => 10]);
    $other = User::factory()->create();
    $gameId = startRanked($p1, $p2)->json('id');

    endGame($gameId, [
        'is_draw' => false,
        'winner_user_id' => $other->id,
        'loser_user_id' => $p1->id,
    ])->assertUnprocessable();
});

test('jogos casuais não mexem no saldo nem no rating', function () {
    $p1 = User::factory()->create(['coins_balance' => 10]);
    $p2 = User::factory()->create(['coins_balance' => 10]);

    $gameId = test()->withToken('segredo-teste-ws')->postJson('/api/ws/games', [
        'mode' => 'Casual',
        'type' => 'Blitz',
        'player1_user_id' => $p1->id,
        'player2_user_id' => $p2->id,
    ])->json('id');

    endGame($gameId, ['is_draw' => false, 'winner_user_id' => $p1->id, 'loser_user_id' => $p2->id]);

    expect($p1->fresh()->coins_balance)->toBe(10)
        ->and($p1->fresh()->rating)->toBe(1200)
        ->and(CoinTransaction::count())->toBe(0);
});

test('reinício do servidor WS interrompe os jogos e devolve as inscrições', function () {
    $p1 = User::factory()->create(['coins_balance' => 10]);
    $p2 = User::factory()->create(['coins_balance' => 10]);
    $gameId = startRanked($p1, $p2)->json('id');

    test()->withToken('segredo-teste-ws')
        ->postJson('/api/ws/games/interrupt')
        ->assertOk()
        ->assertJsonPath('interrupted', 1);

    expect(Game::find($gameId)->status)->toBe('Interrupted')
        ->and($p1->fresh()->coins_balance)->toBe(10)
        ->and($p2->fresh()->coins_balance)->toBe(10);

    // Terminar depois de interrompido não faz nada
    endGame($gameId, ['is_draw' => false, 'winner_user_id' => $p1->id, 'loser_user_id' => $p2->id])
        ->assertJsonPath('status', 'Interrupted');

    expect($p1->fresh()->coins_balance)->toBe(10);
});

test('jogador com a conta apagada continua a receber prémios e reembolsos', function () {
    // Prémio: o vencedor apagou a conta a meio do jogo
    $p1 = User::factory()->create(['coins_balance' => 10]);
    $p2 = User::factory()->create(['coins_balance' => 10]);
    $gameId = startRanked($p1, $p2)->json('id');
    $p2->delete();

    endGame($gameId, ['is_draw' => false, 'winner_user_id' => $p2->id, 'loser_user_id' => $p1->id, 'end_reason' => 'Resignation'])
        ->assertOk()
        ->assertJsonPath('status', 'Ended');
    expect($p2->fresh()->coins_balance)->toBe(18);

    // Reembolso: um jogo com um jogador apagado não impede os outros de serem interrompidos
    $p3 = User::factory()->create(['coins_balance' => 10]);
    $p4 = User::factory()->create(['coins_balance' => 10]);
    $p5 = User::factory()->create(['coins_balance' => 10]);
    $p6 = User::factory()->create(['coins_balance' => 10]);
    startRanked($p3, $p4)->assertCreated();
    startRanked($p5, $p6)->assertCreated();
    $p3->delete();

    test()->withToken('segredo-teste-ws')
        ->postJson('/api/ws/games/interrupt')
        ->assertOk()
        ->assertJsonPath('interrupted', 2);

    expect($p3->fresh()->coins_balance)->toBe(10)
        ->and($p4->fresh()->coins_balance)->toBe(10)
        ->and($p6->fresh()->coins_balance)->toBe(10);

    // Uma conta apagada não pode começar jogos
    startRanked($p3, $p5)->assertUnprocessable();
});

test('leaderboard de rating só inclui jogadores com jogos competitivos', function () {
    $p1 = User::factory()->create(['coins_balance' => 10]);
    $p2 = User::factory()->create(['coins_balance' => 10]);
    User::factory()->create(['rating' => 2000]);
    $gameId = startRanked($p1, $p2)->json('id');
    endGame($gameId, ['is_draw' => false, 'winner_user_id' => $p1->id, 'loser_user_id' => $p2->id]);

    $this->getJson('/api/leaderboards')
        ->assertOk()
        ->assertJsonCount(2, 'top_ratings')
        ->assertJsonPath('top_ratings.0.id', $p1->id)
        ->assertJsonPath('top_ratings.0.rating', 1216);
});

test('definições públicas mostram inscrição e prémio', function () {
    $this->getJson('/api/settings')
        ->assertOk()
        ->assertJsonPath('currency', 'Coroas')
        ->assertJsonPath('ranked_entry_fee', 10)
        ->assertJsonPath('ranked_prize', 18);
});
