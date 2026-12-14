<?php

use App\Models\CoinTransaction;
use App\Models\User;
use App\Models\UserItem;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('o catálogo traz os artigos gratuitos como já comprados', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->getJson('/api/shop')->assertOk();

    expect($response->json('owned'))->toEqualCanonicalizing(['board:madeira', 'pieces:classicas'])
        ->and(collect($response->json('items'))->firstWhere('id', 'board:azulejo'))
        ->toMatchArray(['price' => 180, 'owned' => false]);
});

test('comprar um artigo debita o preço e regista uma transação da loja', function () {
    $user = User::factory()->create(['coins_balance' => 200]);

    $this->actingAs($user)->postJson('/api/shop/purchases', ['item' => 'board:azulejo'])
        ->assertCreated()
        ->assertJsonPath('balance', 20)
        ->assertJsonPath('transaction.type', 'Shop')
        ->assertJsonPath('transaction.coins', -180)
        ->assertJsonPath('transaction.description', 'Tabuleiro Azulejo');

    expect(UserItem::where('user_id', $user->id)->pluck('item')->all())->toBe(['board:azulejo']);

    // A transação aparece na carteira com o filtro da loja
    $this->actingAs($user)->getJson('/api/wallet/transactions?type=Shop')
        ->assertOk()
        ->assertJsonCount(1, 'data');
});

test('não se compra o que já se tem nem um artigo gratuito', function (string $item) {
    $user = User::factory()->create(['coins_balance' => 500]);
    UserItem::create(['user_id' => $user->id, 'item' => 'board:tasca']);

    $this->actingAs($user)->postJson('/api/shop/purchases', ['item' => $item])->assertUnprocessable();

    expect($user->fresh()->coins_balance)->toBe(500);
})->with(['board:tasca', 'board:madeira']);

test('sem saldo a compra é recusada e nada muda', function () {
    $user = User::factory()->create(['coins_balance' => 50]);

    $this->actingAs($user)->postJson('/api/shop/purchases', ['item' => 'pieces:barcelos'])
        ->assertUnprocessable();

    expect($user->fresh()->coins_balance)->toBe(50)
        ->and(UserItem::count())->toBe(0)
        ->and(CoinTransaction::count())->toBe(0);
});

test('artigos e pacotes que não existem são recusados', function (array $payload) {
    $user = User::factory()->create(['coins_balance' => 500]);

    $this->actingAs($user)->postJson('/api/shop/purchases', $payload)->assertUnprocessable();
})->with([
    'artigo' => [['item' => 'board:xadrez']],
    'pacote' => [['bundle' => 'natal']],
    'nenhum' => [[]],
    'os dois' => [['item' => 'board:tasca', 'bundle' => 'tasca']],
]);

test('o pacote cobra só o que falta, com desconto arredondado aos 5', function () {
    $user = User::factory()->create(['coins_balance' => 1000]);

    // Futebol: Relvado 120 + Bolas 120 = 240, menos 15% = 204, arredondado a 205
    $this->actingAs($user)->postJson('/api/shop/purchases', ['bundle' => 'futebol'])
        ->assertCreated()
        ->assertJsonPath('balance', 795)
        ->assertJsonPath('transaction.description', 'Pacote Futebol');

    // Fado sem a Gaivota: 7 x 40 = 280, menos 15% = 238, arredondado a 240
    UserItem::create(['user_id' => $user->id, 'item' => 'song:gaivota']);
    $fado = collect($this->actingAs($user)->getJson('/api/shop')->json('bundles'))->firstWhere('id', 'fado');
    expect($fado['missing'])->toHaveCount(7)
        ->and($fado['full_price'])->toBe(280)
        ->and($fado['price'])->toBe(240);
});

test('um pacote com só um artigo em falta não se vende', function () {
    $user = User::factory()->create(['coins_balance' => 500]);
    UserItem::create(['user_id' => $user->id, 'item' => 'pieces:caricas']);

    $this->actingAs($user)->postJson('/api/shop/purchases', ['bundle' => 'jardim'])
        ->assertUnprocessable();

    expect($user->fresh()->coins_balance)->toBe(500);
});

test('a coleção completa tem 25% de desconto e depois não falta nada', function () {
    $user = User::factory()->create(['coins_balance' => 2000]);

    // Todos os artigos pagos somam 2080; menos 25% = 1560
    $this->actingAs($user)->postJson('/api/shop/purchases', ['bundle' => 'tudo'])
        ->assertCreated()
        ->assertJsonPath('balance', 440);

    $catalog = $this->actingAs($user)->getJson('/api/shop')->json();
    expect(collect($catalog['items'])->every(fn ($item) => $item['owned']))->toBeTrue();
});

test('só se usa um tabuleiro ou peças que se tem', function () {
    $user = User::factory()->create();
    UserItem::create(['user_id' => $user->id, 'item' => 'board:relvado']);

    $this->actingAs($user)->putJson('/api/users/me/collection', ['board' => 'relvado', 'pieces' => 'classicas'])
        ->assertOk()
        ->assertJsonPath('custom.board', 'relvado')
        ->assertJsonPath('custom.pieces', 'classicas');

    $this->actingAs($user)->putJson('/api/users/me/collection', ['pieces' => 'bolas'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('pieces');

    expect($user->fresh()->custom['pieces'])->toBe('classicas');
});

test('os administradores não compram na loja', function () {
    $admin = User::factory()->create(['type' => 'A', 'coins_balance' => 500]);

    $this->actingAs($admin)->postJson('/api/shop/purchases', ['item' => 'board:tasca'])->assertForbidden();
});

test('a loja pede sessão', function () {
    $this->getJson('/api/shop')->assertUnauthorized();
    $this->postJson('/api/shop/purchases', ['item' => 'board:tasca'])->assertUnauthorized();
});
