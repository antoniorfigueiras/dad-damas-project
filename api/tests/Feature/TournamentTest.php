<?php

use App\Models\CoinTransaction;
use App\Models\Tournament;
use App\Models\TournamentMatch;
use App\Models\User;
use App\Services\TournamentService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    config()->set('services.ws.token', 'segredo-teste-ws');
});

function newTournament(array $attributes = []): Tournament
{
    return Tournament::create([
        'name' => 'Torneio de teste',
        'entry_fee' => 10,
        'max_players' => 4,
        'time_base_seconds' => 300,
        'time_increment_seconds' => 3,
        'created_by' => User::factory()->create(['type' => 'A'])->id,
        ...$attributes,
    ]);
}

function signUp(Tournament $tournament, int $count): array
{
    $players = User::factory($count)->create(['coins_balance' => 10])->all();
    foreach ($players as $player) {
        test()->actingAs($player, 'sanctum')->postJson("/api/tournaments/{$tournament->id}/registration")->assertOk();
    }

    return $players;
}

// Joga o encontro pelo servidor WS: começa o jogo e termina-o com o resultado dado
function playMatch(TournamentMatch $match, ?int $winnerId): int
{
    $gameId = test()->withToken('segredo-teste-ws')->postJson('/api/ws/games', [
        'mode' => 'Tournament',
        'tournament_match_id' => $match->id,
        'type' => 'Rapid',
        'player1_user_id' => $match->player1_user_id,
        'player2_user_id' => $match->player2_user_id,
    ])->assertCreated()->json('id');

    $loserId = $winnerId === $match->player1_user_id ? $match->player2_user_id : $match->player1_user_id;

    test()->withToken('segredo-teste-ws')->postJson("/api/ws/games/{$gameId}/end", [
        'is_draw' => $winnerId === null,
        'winner_user_id' => $winnerId,
        'loser_user_id' => $winnerId ? $loserId : null,
        'end_reason' => $winnerId ? 'Resignation' : 'DrawAgreement',
    ])->assertOk();

    return $gameId;
}

test('só os administradores criam torneios', function () {
    $payload = [
        'name' => 'Taça de Inverno',
        'entry_fee' => 20,
        'max_players' => 8,
        'time_base_minutes' => 5,
        'time_increment_seconds' => 3,
    ];

    $this->actingAs(User::factory()->create(), 'sanctum')->postJson('/api/tournaments', $payload)->assertForbidden();

    $this->actingAs(User::factory()->create(['type' => 'A']), 'sanctum')
        ->postJson('/api/tournaments', $payload)
        ->assertCreated()
        ->assertJsonPath('status', 'Open')
        ->assertJsonPath('time_base_seconds', 300);

    $this->getJson('/api/tournaments')->assertOk()->assertJsonCount(1);
});

test('repartição do pote pelos premiados', function () {
    // 8 x 10 = 80, taxa 8, pote 72: finalista 21, semifinalistas 7 cada, campeão o resto
    expect(TournamentService::prizes(10, 8))->toBe(['pool' => 72, 'champion' => 37, 'finalist' => 21, 'semifinalist' => 7])
        ->and(TournamentService::prizes(10, 2))->toBe(['pool' => 18, 'champion' => 13, 'finalist' => 5, 'semifinalist' => 0]);
});

test('a inscrição é paga e com o quadro completo o torneio começa', function () {
    $tournament = newTournament();
    $players = signUp($tournament, 4);

    expect($players[0]->fresh()->coins_balance)->toBe(0)
        ->and(CoinTransaction::where('type', 'EntryFee')->where('tournament_id', $tournament->id)->count())->toBe(4);

    $this->getJson("/api/tournaments/{$tournament->id}")
        ->assertOk()
        ->assertJsonPath('status', 'Running')
        ->assertJsonPath('rounds', 2)
        ->assertJsonCount(4, 'players')
        ->assertJsonCount(3, 'matches')
        ->assertJsonPath('matches.0.status', 'Ready')
        ->assertJsonPath('matches.2.status', 'Pending');

    $late = User::factory()->create(['coins_balance' => 10]);
    $this->actingAs($late, 'sanctum')->postJson("/api/tournaments/{$tournament->id}/registration")->assertUnprocessable();
});

test('sem saldo não há inscrição', function () {
    $tournament = newTournament();
    $poor = User::factory()->create(['coins_balance' => 5]);

    $this->actingAs($poor, 'sanctum')->postJson("/api/tournaments/{$tournament->id}/registration")
        ->assertUnprocessable()
        ->assertJsonPath('user_id', $poor->id);

    expect($tournament->fresh()->players_count)->toBe(0)
        ->and($poor->fresh()->coins_balance)->toBe(5);
});

test('administradores não se inscrevem', function () {
    $tournament = newTournament();

    $this->actingAs(User::factory()->create(['type' => 'A']), 'sanctum')
        ->postJson("/api/tournaments/{$tournament->id}/registration")
        ->assertForbidden();
});

test('sair do torneio e cancelar devolvem a inscrição', function () {
    $tournament = newTournament();
    [$a, $b] = signUp($tournament, 2);

    $this->actingAs($a, 'sanctum')->deleteJson("/api/tournaments/{$tournament->id}/registration")->assertOk();
    expect($a->fresh()->coins_balance)->toBe(10)
        ->and($tournament->fresh()->players_count)->toBe(1);

    $admin = User::factory()->create(['type' => 'A']);
    $this->actingAs($admin, 'sanctum')->postJson("/api/tournaments/{$tournament->id}/cancel")
        ->assertOk()
        ->assertJsonPath('status', 'Cancelled');

    expect($b->fresh()->coins_balance)->toBe(10);
    $this->actingAs($b, 'sanctum')->deleteJson("/api/tournaments/{$tournament->id}/registration")->assertUnprocessable();
});

test('com 3 jogadores há uma isenção e o isento passa logo à final', function () {
    $tournament = newTournament();
    signUp($tournament, 3);

    $admin = User::factory()->create(['type' => 'A']);
    $this->actingAs($admin, 'sanctum')->postJson("/api/tournaments/{$tournament->id}/start")
        ->assertOk()
        ->assertJsonPath('status', 'Running');

    $bye = TournamentMatch::where('round', 1)->whereNull('player2_user_id')->sole();
    $final = TournamentMatch::where('round', 2)->sole();

    expect($bye->status)->toBe('Finished')
        ->and($bye->winner_user_id)->toBe($bye->player1_user_id)
        ->and($final->player2_user_id)->toBe($bye->player1_user_id)
        ->and($final->status)->toBe('Pending');
});

test('torneio jogado até ao fim: o vencedor avança e os prémios são pagos', function () {
    $tournament = newTournament();
    signUp($tournament, 4);

    foreach (TournamentMatch::where('round', 1)->get() as $match) {
        playMatch($match, $match->player1_user_id);
    }

    $final = TournamentMatch::where('round', 2)->sole();
    expect($final->status)->toBe('Ready');
    playMatch($final, $final->player2_user_id);

    $tournament->refresh();
    $champion = User::find($final->player2_user_id);
    $finalist = User::find($final->player1_user_id);

    // 4 x 10 = 40, taxa 4, pote 36: finalista 10, semifinalistas 3 cada, campeão 20
    expect($tournament->status)->toBe('Finished')
        ->and($tournament->winner_user_id)->toBe($champion->id)
        ->and($champion->coins_balance)->toBe(20)
        ->and($finalist->coins_balance)->toBe(10)
        ->and($champion->rating)->toBeGreaterThan(1200)
        ->and(CoinTransaction::where('type', 'Prize')->where('tournament_id', $tournament->id)->sum('coins'))->toEqual(36);

    $this->getJson("/api/tournaments/{$tournament->id}")
        ->assertJsonPath('players.0.id', $champion->id)
        ->assertJsonPath('players.0.final_position', 1)
        ->assertJsonPath('players.0.prize_coins', 20);
});

test('empate repete o jogo com cores trocadas e ao segundo empate passam as pretas', function () {
    $tournament = newTournament();
    signUp($tournament, 2);
    $this->actingAs(User::factory()->create(['type' => 'A']), 'sanctum')
        ->postJson("/api/tournaments/{$tournament->id}/start")
        ->assertOk()
        ->assertJsonPath('rounds', 1);

    $match = TournamentMatch::sole();
    [$white, $black] = [$match->player1_user_id, $match->player2_user_id];

    playMatch($match, null);
    $match->refresh();
    expect($match->status)->toBe('Ready')
        ->and($match->replays)->toBe(1)
        ->and($match->player1_user_id)->toBe($black)
        ->and($match->player2_user_id)->toBe($white);

    playMatch($match, null);
    expect($match->fresh()->winner_user_id)->toBe($white)
        ->and($tournament->fresh()->status)->toBe('Finished');
});

test('jogo de torneio só começa com o encontro pronto e as cores do quadro', function () {
    $tournament = newTournament();
    signUp($tournament, 4);
    $match = TournamentMatch::where('round', 1)->first();

    $this->withToken('segredo-teste-ws')->postJson('/api/ws/games', [
        'mode' => 'Tournament',
        'tournament_match_id' => $match->id,
        'type' => 'Rapid',
        'player1_user_id' => $match->player2_user_id,
        'player2_user_id' => $match->player1_user_id,
    ])->assertStatus(409);

    $this->withToken('segredo-teste-ws')->getJson("/api/ws/tournament-matches/{$match->id}")
        ->assertOk()
        ->assertJsonPath('white.id', $match->player1_user_id)
        ->assertJsonPath('white.photo_avatar_filename', null)
        ->assertJsonPath('time_control.base', 300000);
});

test('jogo interrompido devolve o encontro ao estado pronto', function () {
    $tournament = newTournament();
    signUp($tournament, 4);
    $match = TournamentMatch::where('round', 1)->first();

    $this->withToken('segredo-teste-ws')->postJson('/api/ws/games', [
        'mode' => 'Tournament',
        'tournament_match_id' => $match->id,
        'type' => 'Rapid',
        'player1_user_id' => $match->player1_user_id,
        'player2_user_id' => $match->player2_user_id,
    ])->assertCreated();
    expect($match->fresh()->status)->toBe('Playing');

    $this->withToken('segredo-teste-ws')->postJson('/api/ws/games/interrupt')->assertJsonPath('interrupted', 1);
    expect($match->fresh()->status)->toBe('Ready');
});

test('o administrador pode dar a vitória por falta de comparência', function () {
    $tournament = newTournament();
    signUp($tournament, 4);
    $match = TournamentMatch::where('round', 1)->where('position', 0)->sole();

    $this->actingAs(User::factory()->create(), 'sanctum')
        ->postJson("/api/tournament-matches/{$match->id}/walkover", ['winner_user_id' => $match->player2_user_id])
        ->assertForbidden();

    $this->actingAs(User::factory()->create(['type' => 'A']), 'sanctum')
        ->postJson("/api/tournament-matches/{$match->id}/walkover", ['winner_user_id' => $match->player2_user_id])
        ->assertOk();

    expect($match->fresh()->winner_user_id)->toBe($match->player2_user_id)
        ->and(TournamentMatch::where('round', 2)->sole()->player1_user_id)->toBe($match->player2_user_id);
});
