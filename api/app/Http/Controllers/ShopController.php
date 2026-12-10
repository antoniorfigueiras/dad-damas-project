<?php

namespace App\Http\Controllers;

use App\Services\Shop;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ShopController extends Controller
{
    public function __construct(private Shop $shop) {}

    // Catálogo com o que o jogador já tem e o preço dos pacotes para ele
    public function index(Request $request)
    {
        return response()->json([
            ...$this->shop->catalog($request->user()),
            'balance' => $request->user()->fresh()->coins_balance,
        ]);
    }

    // Compra de um artigo ou de um pacote
    public function purchase(Request $request)
    {
        $user = $request->user();
        abort_if($user->isAdmin(), 403, 'Os administradores não têm carteira.');

        $data = $request->validate([
            'item' => ['required_without:bundle', 'prohibits:bundle', 'string', Rule::in(array_keys(config('shop.items')))],
            'bundle' => ['required_without:item', 'string', Rule::in(array_keys(config('shop.bundles')))],
        ], [
            'item.in' => 'Este artigo não existe.',
            'bundle.in' => 'Este pacote não existe.',
        ]);

        $result = isset($data['item'])
            ? $this->shop->buyItem($user, $data['item'])
            : $this->shop->buyBundle($user, $data['bundle']);

        return response()->json([
            ...$result,
            'owned' => $this->shop->owned($user),
            'balance' => $user->fresh()->coins_balance,
        ], 201);
    }

    // Tabuleiro e peças em uso: só os que o jogador tem
    public function collection(Request $request)
    {
        $user = $request->user();
        $owned = $this->shop->owned($user);
        $own = fn (string $kind) => function (string $attribute, mixed $value, \Closure $fail) use ($kind, $owned) {
            if (! in_array("{$kind}:{$value}", $owned, true)) {
                $fail('Ainda não tens este artigo.');
            }
        };

        $data = $request->validate([
            'board' => ['sometimes', 'string', $own('board')],
            'pieces' => ['sometimes', 'string', $own('pieces')],
        ]);

        $user->update(['custom' => [...($user->custom ?? []), ...$data]]);

        return response()->json($user->fresh());
    }
}
