<?php

namespace App\Http\Controllers;

use App\Exceptions\MaintenanceException;
use App\Exceptions\PaymentFailedException;
use App\Models\CoinTransaction;
use App\Services\PaymentGateway;
use App\Services\Settings;
use App\Services\Wallet;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class WalletController extends Controller
{
    public function __construct(private Wallet $wallet, private PaymentGateway $gateway) {}

    public function show(Request $request)
    {
        return response()->json([
            'balance' => $request->user()->fresh()->coins_balance,
            'currency' => config('wallet.currency'),
            'coins_per_euro' => config('wallet.coins_per_euro'),
            'fee_percent' => config('wallet.fee_percent'),
            'min_euros' => config('wallet.min_euros'),
            'max_euros' => config('wallet.max_euros'),
        ]);
    }

    public function transactions(Request $request)
    {
        $request->validate([
            'type' => 'sometimes|in:Purchase,Withdrawal,EntryFee,Prize,Refund,Bonus,Shop',
        ]);

        $query = $request->user()->coinTransactions()->latest('id');

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        return response()->json($query->paginate(15));
    }

    // Compra de Coroas: o jogador paga X € e recebe X * 10 Coroas, menos a taxa da plataforma
    public function purchase(Request $request)
    {
        $user = $request->user();
        abort_if($user->isAdmin(), 403, 'Os administradores não têm carteira.');

        // Ponto 18: o administrador pode suspender as compras (ex.: problemas no gateway)
        if (! app(Settings::class)->get('purchases_enabled')) {
            throw new MaintenanceException('As compras de '.config('wallet.currency').' estão suspensas de momento.');
        }

        $data = $this->validatePayment($request);
        $euros = (int) $data['value'];
        $coins = intdiv($euros * config('wallet.coins_per_euro') * (100 - config('wallet.fee_percent')), 100);

        try {
            $this->gateway->payment($data['type'], $data['reference'], $euros);
        } catch (PaymentFailedException $e) {
            // Ponto 20: a tentativa recusada fica no livro-razão como Failed, sem mexer no saldo
            CoinTransaction::create([
                'user_id' => $user->id,
                'type' => 'Purchase',
                'status' => 'Failed',
                'coins' => $coins,
                'euros' => $euros,
                'fee_euros' => $this->fee($euros),
                'payment_type' => $data['type'],
                'payment_reference' => $data['reference'],
                'description' => mb_substr($e->getMessage(), 0, 255),
            ]);
            throw $e;
        }

        $transaction = $this->wallet->credit($user, $coins, [
            'type' => 'Purchase',
            'status' => 'Completed',
            'euros' => $euros,
            'fee_euros' => $this->fee($euros),
            'payment_type' => $data['type'],
            'payment_reference' => $data['reference'],
        ]);

        return response()->json([
            'transaction' => $transaction,
            'balance' => $user->fresh()->coins_balance,
        ], 201);
    }

    // Levantamento: o jogador recebe X € e paga X * 10 Coroas, mais a taxa da plataforma
    public function withdraw(Request $request)
    {
        $user = $request->user();
        abort_if($user->isAdmin(), 403, 'Os administradores não têm carteira.');

        // Ponto 18: o administrador pode suspender os levantamentos (ex.: durante uma auditoria)
        if (! app(Settings::class)->get('withdrawals_enabled')) {
            throw new MaintenanceException('Os levantamentos estão suspensos de momento.');
        }

        $data = $this->validatePayment($request);
        $euros = (int) $data['value'];
        $coins = intdiv($euros * config('wallet.coins_per_euro') * (100 + config('wallet.fee_percent')) + 99, 100);

        // O saldo é debitado antes de chamar o gateway, para não ser gasto duas vezes
        $transaction = $this->wallet->debit($user, $coins, [
            'type' => 'Withdrawal',
            'status' => 'Pending',
            'euros' => $euros,
            'fee_euros' => $this->fee($euros),
            'payment_type' => $data['type'],
            'payment_reference' => $data['reference'],
        ]);

        if (! $transaction) {
            return response()->json([
                'message' => "Saldo insuficiente: este levantamento custa {$coins} ".config('wallet.currency').'.',
            ], 422);
        }

        try {
            $this->gateway->withdraw($data['type'], $data['reference'], $euros);
        } catch (PaymentFailedException $e) {
            $this->wallet->cancel($transaction);
            throw $e;
        }

        $transaction->update(['status' => 'Completed']);

        return response()->json([
            'transaction' => $transaction->fresh(),
            'balance' => $user->fresh()->coins_balance,
        ], 201);
    }

    private function validatePayment(Request $request): array
    {
        return $request->validate([
            'type' => ['required', Rule::in(PaymentGateway::TYPES)],
            'reference' => [
                'required',
                'string',
                'max:50',
                function (string $attribute, mixed $value, \Closure $fail) use ($request) {
                    if (is_string($value) && ! PaymentGateway::isValidReference((string) $request->input('type'), $value)) {
                        $fail('A referência não é válida para o método de pagamento escolhido.');
                    }
                },
            ],
            'value' => [
                'required',
                'integer',
                'between:'.config('wallet.min_euros').','.config('wallet.max_euros'),
            ],
        ]);
    }

    private function fee(int $euros): float
    {
        return round($euros * config('wallet.fee_percent') / 100, 2);
    }
}
