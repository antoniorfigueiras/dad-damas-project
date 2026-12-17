<?php

use App\Models\Game;
use App\Models\Tournament;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

// Cria um jogo já terminado entre dois jogadores (sem passar pelo servidor WS)
function rankingGame(User $p1, User $p2, string $mode, ?User $winner = null): Game
{
    return Game::create([
        'type' => 'Rapid',
        'mode' => $mode,
        'status' => 'Ended',
        'player1_user_id' => $p1->id,
        'player2_user_id' => $p2->id,
        'is_draw' => $winner === null,
        'winner_user_id' => $winner?->id,
        'loser_user_id' => $winner ? ($winner->is($p1) ? $p2->id : $p1->id) : null,
    ]);
}

test('o ranking ordena pelo rating e só conta competitivos e torneios', function () {
    $ana = User::factory()->create(['name' => 'Ana', 'rating' => 1250]);
    $rui = User::factory()->create(['name' => 'Rui', 'rating' => 1180]);
    $eva = User::factory()->create(['name' => 'Eva', 'rating' => 1250]);

    rankingGame($ana, $rui, 'Ranked', $ana);
    rankingGame($ana, $rui, 'Tournament', $ana);
    rankingGame($eva, $rui, 'Ranked');            // empate
    rankingGame($rui, $ana, 'Casual', $rui);      // casual: não conta

    $this->getJson('/api/ranking')
        ->assertOk()
        ->assertJsonPath('total_players', 3)
        // Ana e Eva têm o mesmo rating: a Ana fica à frente por ter mais vitórias
        ->assertJsonPath('players.0.id', $ana->id)
        ->assertJsonPath('players.0.position', 1)
        ->assertJsonPath('players.0.wins', 2)
        ->assertJsonPath('players.0.games', 2)
        ->assertJsonPath('players.0.win_rate', 100)
        ->assertJsonPath('players.1.id', $eva->id)
        ->assertJsonPath('players.1.position', 1)
        ->assertJsonPath('players.1.draws', 1)
        ->assertJsonPath('players.2.id', $rui->id)
        ->assertJsonPath('players.2.position', 3)
        ->assertJsonPath('players.2.losses', 2)
        ->assertJsonPath('players.2.draws', 1)
        ->assertJsonMissingPath('players.0.email');
});

test('o ranking deixa de fora bloqueados, administradores, contas de teste e quem só jogou casuais', function () {
    $ok = User::factory()->create();
    $blocked = User::factory()->create(['blocked' => true]);
    $admin = User::factory()->create(['type' => 'A']);
    $tester = User::factory()->create(['email' => config('games.test_accounts')[0]]);
    $casualOnly = User::factory()->create();
    $other = User::factory()->create();

    rankingGame($ok, $blocked, 'Ranked', $ok);
    rankingGame($admin, $tester, 'Ranked', $tester);
    rankingGame($casualOnly, $other, 'Casual', $casualOnly);

    $this->getJson('/api/ranking')
        ->assertOk()
        ->assertJsonPath('total_players', 1)
        ->assertJsonPath('players.0.id', $ok->id);
});

test('o ranking mostra os torneios ganhos', function () {
    $p1 = User::factory()->create();
    $p2 = User::factory()->create();
    $admin = User::factory()->create(['type' => 'A']);
    rankingGame($p1, $p2, 'Tournament', $p1);

    Tournament::forceCreate([
        'name' => 'Taça de teste',
        'max_players' => 4,
        'time_base_seconds' => 180,
        'status' => 'Finished',
        'winner_user_id' => $p1->id,
        'created_by' => $admin->id,
    ]);

    $this->getJson('/api/ranking')
        ->assertOk()
        ->assertJsonPath('players.0.id', $p1->id)
        ->assertJsonPath('players.0.tournaments_won', 1)
        ->assertJsonPath('players.1.tournaments_won', 0);
});
