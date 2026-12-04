<?php

namespace App\Services;

use App\Exceptions\PaymentFailedException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

// Gateway de pagamentos da cadeira (Anexo A do enunciado)
class PaymentGateway
{
    public const TYPES = ['MBWAY', 'PAYPAL', 'IBAN', 'MB', 'VISA'];

    private const REFERENCE_PATTERNS = [
        'MBWAY' => '/^9\d{8}$/',
        'IBAN' => '/^[A-Z]{2}\d{23}$/',
        'MB' => '/^\d{5}-\d{9}$/',
        'VISA' => '/^4\d{15}$/',
    ];

    public static function isValidReference(string $type, string $reference): bool
    {
        if ($type === 'PAYPAL') {
            return filter_var($reference, FILTER_VALIDATE_EMAIL) !== false;
        }

        return isset(self::REFERENCE_PATTERNS[$type])
            && preg_match(self::REFERENCE_PATTERNS[$type], $reference) === 1;
    }

    // Dinheiro do jogador para a plataforma
    public function payment(string $type, string $reference, int $euros): void
    {
        $this->send('payments', $type, $reference, $euros);
    }

    // Dinheiro da plataforma para o jogador
    public function withdraw(string $type, string $reference, int $euros): void
    {
        $this->send('withdraws', $type, $reference, $euros);
    }

    private function send(string $endpoint, string $type, string $reference, int $euros): void
    {
        try {
            $response = Http::acceptJson()
                ->timeout(10)
                ->post(config('wallet.gateway_url')."/api/{$endpoint}", [
                    'type' => $type,
                    'reference' => $reference,
                    'value' => $euros,
                ]);
        } catch (ConnectionException) {
            throw new PaymentFailedException('O serviço de pagamentos não está disponível. Tenta mais tarde.', 503);
        }

        if ($response->status() === 422) {
            throw new PaymentFailedException(
                $response->json('message') ?? 'O pagamento foi recusado pelo serviço de pagamentos.',
                422,
            );
        }

        if (! $response->successful()) {
            throw new PaymentFailedException('O serviço de pagamentos devolveu um erro. Tenta mais tarde.', 502);
        }
    }
}
