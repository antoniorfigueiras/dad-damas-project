<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserItem;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

// Loja: o que cada jogador tem, o preço dos pacotes e as compras
class Shop
{
    public function __construct(private Wallet $wallet) {}

    public function items(): array
    {
        return config('shop.items');
    }

    // Artigos do jogador: os gratuitos mais os comprados
    public function owned(User $user): array
    {
        $free = array_keys(array_filter($this->items(), fn ($item) => $item['price'] === 0));
        $bought = UserItem::where('user_id', $user->id)->pluck('item')->all();

        return array_values(array_unique([...$free, ...$bought]));
    }

    public function owns(User $user, string $item): bool
    {
        return in_array($item, $this->owned($user), true);
    }

    // O catálogo visto por um jogador: o que tem e quanto custa cada pacote
    public function catalog(User $user): array
    {
        $owned = $this->owned($user);

        $items = [];
        foreach ($this->items() as $id => $item) {
            $items[] = ['id' => $id, 'name' => $item['name'], 'price' => $item['price'], 'owned' => in_array($id, $owned, true)];
        }

        $bundles = [];
        foreach (config('shop.bundles') as $id => $bundle) {
            $content = $this->bundleItems($bundle);
            $missing = array_values(array_diff($content, $owned));
            $bundles[] = [
                'id' => $id,
                'name' => $bundle['name'],
                'items' => $content,
                'missing' => $missing,
                'discount' => $bundle['discount'],
                'full_price' => $this->sum($missing),
                'price' => $this->bundlePrice($missing, $bundle['discount']),
            ];
        }

        return ['items' => $items, 'bundles' => $bundles, 'owned' => $owned];
    }

    public function buyItem(User $user, string $id): array
    {
        $item = $this->items()[$id];
        abort_if($item['price'] === 0 || $this->owns($user, $id), 422, 'Já tens este artigo.');

        return $this->pay($user, [$id], $item['price'], $item['name']);
    }

    // Um pacote só se vende se faltarem pelo menos 2 artigos; paga-se só o que falta
    public function buyBundle(User $user, string $id): array
    {
        $bundle = config('shop.bundles')[$id];
        $missing = array_values(array_diff($this->bundleItems($bundle), $this->owned($user)));
        abort_if(count($missing) < 2, 422, 'Já tens quase tudo deste pacote: compra o que falta em separado.');

        return $this->pay($user, $missing, $this->bundlePrice($missing, $bundle['discount']), $bundle['name']);
    }

    private function pay(User $user, array $items, int $price, string $description): array
    {
        // Tudo na mesma transação: se outro pedido comprar o mesmo artigo ao mesmo tempo,
        // o índice único falha e o débito é desfeito
        try {
            return DB::transaction(function () use ($user, $items, $price, $description) {
                $transaction = $this->wallet->debit($user, $price, [
                    'type' => 'Shop',
                    'description' => $description,
                ]);
                abort_unless($transaction, 422, "Saldo insuficiente: custa {$price} ".config('wallet.currency').'.');

                foreach ($items as $item) {
                    UserItem::create(['user_id' => $user->id, 'item' => $item, 'coin_transaction_id' => $transaction->id]);
                }

                return ['transaction' => $transaction, 'items' => $items];
            });
        } catch (UniqueConstraintViolationException) {
            abort(422, 'Já tens este artigo.');
        }
    }

    private function bundleItems(array $bundle): array
    {
        if ($bundle['items'] !== '*') {
            return $bundle['items'];
        }

        return array_keys(array_filter($this->items(), fn ($item) => $item['price'] > 0));
    }

    private function sum(array $ids): int
    {
        return array_sum(array_map(fn ($id) => $this->items()[$id]['price'], $ids));
    }

    private function bundlePrice(array $missing, int $discount): int
    {
        return (int) (round($this->sum($missing) * (100 - $discount) / 100 / 5) * 5);
    }
}
