<?php

use App\Models\Tournament;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    Storage::fake('public');
});

test('o jogador carrega uma foto e a nova substitui a antiga', function () {
    $user = User::factory()->create();

    $first = $this->actingAs($user, 'sanctum')
        ->postJson('/api/users/me/photo', ['photo' => UploadedFile::fake()->image('robo.png')])
        ->assertOk()
        ->json('photo_avatar_filename');

    Storage::disk('public')->assertExists('photos/'.$first);

    $second = $this->actingAs($user, 'sanctum')
        ->postJson('/api/users/me/photo', ['photo' => UploadedFile::fake()->image('outro.jpg')])
        ->assertOk()
        ->json('photo_avatar_filename');

    Storage::disk('public')->assertExists('photos/'.$second);
    Storage::disk('public')->assertMissing('photos/'.$first);

    $this->actingAs($user, 'sanctum')->deleteJson('/api/users/me/photo')
        ->assertOk()
        ->assertJsonPath('photo_avatar_filename', null);
    Storage::disk('public')->assertMissing('photos/'.$second);
});

test('só aceita imagens até 2 MB', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'sanctum')
        ->postJson('/api/users/me/photo', ['photo' => UploadedFile::fake()->create('notas.pdf', 10, 'application/pdf')])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('photo');

    $this->actingAs($user, 'sanctum')
        ->postJson('/api/users/me/photo', ['photo' => UploadedFile::fake()->image('grande.jpg')->size(3000)])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('photo');

    expect($user->fresh()->photo_avatar_filename)->toBeNull();
});

test('mudar a password pede a password atual', function () {
    $user = User::factory()->create();
    $new = ['password' => 'nova-pass', 'password_confirmation' => 'nova-pass'];

    $this->actingAs($user, 'sanctum')->putJson('/api/users/me', $new)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('current_password');

    $this->actingAs($user, 'sanctum')->putJson('/api/users/me', [...$new, 'current_password' => 'errada'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('current_password');

    $this->actingAs($user, 'sanctum')->putJson('/api/users/me', [...$new, 'current_password' => 'password'])
        ->assertOk();

    expect(Hash::check('nova-pass', $user->fresh()->password))->toBeTrue();
});

test('não se apaga a conta durante um jogo nem com um torneio por acabar', function () {
    config()->set('services.ws.token', 'segredo-teste-ws');
    [$a, $b] = User::factory(2)->create()->all();

    $gameId = $this->withToken('segredo-teste-ws')->postJson('/api/ws/games', [
        'mode' => 'Casual',
        'type' => 'Rapid',
        'player1_user_id' => $a->id,
        'player2_user_id' => $b->id,
    ])->assertCreated()->json('id');

    $this->actingAs($a, 'sanctum')->deleteJson('/api/users/me', ['password' => 'password'])
        ->assertUnprocessable();

    $this->withToken('segredo-teste-ws')->postJson("/api/ws/games/{$gameId}/end", [
        'is_draw' => true,
        'end_reason' => 'DrawAgreement',
    ])->assertOk();

    $tournament = Tournament::create([
        'name' => 'Taça',
        'entry_fee' => 0,
        'max_players' => 4,
        'time_base_seconds' => 300,
        'time_increment_seconds' => 3,
        'created_by' => User::factory()->create(['type' => 'A'])->id,
    ]);
    $this->actingAs($a, 'sanctum')->postJson("/api/tournaments/{$tournament->id}/registration")->assertOk();

    $this->actingAs($a, 'sanctum')->deleteJson('/api/users/me', ['password' => 'password'])
        ->assertUnprocessable();

    $this->actingAs($a, 'sanctum')->deleteJson("/api/tournaments/{$tournament->id}/registration")->assertOk();
    $this->actingAs($a, 'sanctum')->deleteJson('/api/users/me', ['password' => 'password'])
        ->assertOk();
});

test('apagar a conta apaga a foto e um administrador não apaga a sua', function () {
    $admin = User::factory()->create(['type' => 'A']);
    $this->actingAs($admin, 'sanctum')->deleteJson('/api/users/me', ['password' => 'password'])
        ->assertForbidden();

    $user = User::factory()->create();
    $photo = $this->actingAs($user, 'sanctum')
        ->postJson('/api/users/me/photo', ['photo' => UploadedFile::fake()->image('robo.png')])
        ->json('photo_avatar_filename');

    $this->actingAs($user, 'sanctum')->deleteJson('/api/users/me', ['password' => 'password'])
        ->assertOk();

    Storage::disk('public')->assertMissing('photos/'.$photo);
    expect(User::withTrashed()->find($user->id)->trashed())->toBeTrue();
});
