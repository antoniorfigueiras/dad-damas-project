<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    config()->set('services.ws.token', 'segredo-teste-ws');
});

// Joga um jogo completo pelo servidor WS, com os lances dados
function playedGame(User $white, User $black, string $mode = 'Casual'): int
{
    $id = test()->withToken('segredo-teste-ws')->postJson('/api/ws/games', [
        'mode' => $mode,
        'type' => 'Rapid',
        'player1_user_id' => $white->id,
        'player2_user_id' => $black->id,
    ])->assertCreated()->json('id');

    test()->withToken('segredo-teste-ws')->postJson("/api/ws/games/{$id}/end", [
        'is_draw' => false,
        'winner_user_id' => $white->id,
        'loser_user_id' => $black->id,
        'end_reason' => 'Resignation',
        'total_moves' => 3,
        'moves_notation' => ['10-14', '23-19', '14x23'],
    ])->assertOk();

    return $id;
}

test('o histórico mostra só os meus jogos, sem os lances, e filtra por modo', function () {
    [$a, $b, $c] = User::factory(3)->create(['coins_balance' => 50])->all();
    playedGame($a, $b);
    playedGame($a, $c, 'Ranked');
    playedGame($b, $c);

    $this->actingAs($a, 'sanctum')->getJson('/api/games?mine=1')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonMissingPath('data.0.moves_notation');

    $this->actingAs($a, 'sanctum')->getJson('/api/games?mine=1&mode=Ranked')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.mode', 'Ranked');
});

test('o detalhe traz os lances; um jogo casual só o veem os jogadores', function () {
    [$a, $b, $c] = User::factory(3)->create(['coins_balance' => 50])->all();
    $casual = playedGame($a, $b);
    $ranked = playedGame($a, $b, 'Ranked');

    $this->actingAs($b, 'sanctum')->getJson("/api/games/{$casual}")
        ->assertOk()
        ->assertJsonPath('moves_notation', ['10-14', '23-19', '14x23'])
        ->assertJsonPath('winner.id', $a->id);

    $this->actingAs($c, 'sanctum')->getJson("/api/games/{$casual}")->assertForbidden();
    $this->actingAs($c, 'sanctum')->getJson("/api/games/{$ranked}")->assertOk();
    $this->actingAs(User::factory()->create(['type' => 'A']), 'sanctum')
        ->getJson("/api/games/{$casual}")->assertOk();
});
