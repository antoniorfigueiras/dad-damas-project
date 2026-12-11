<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

// Avisos da API para o servidor WebSocket (o sentido inverso do habitual: normalmente é o WS que chama a API).
// Usa o mesmo segredo de serviço (WS_API_TOKEN). É "melhor esforço": se o WS não responder,
// a operação na API continua válida e o método devolve false.
class WsNotifier
{
    // Desliga todos os sockets (todas as abas) de um utilizador. Devolve true se o WS confirmou.
    public function disconnectUser(int $userId, string $reason = 'blocked'): bool
    {
        $url = rtrim((string) config('services.ws.url'), '/');
        $token = (string) config('services.ws.token');

        if ($url === '' || $token === '') {
            return false;
        }

        try {
            return Http::withToken($token)
                ->acceptJson()
                ->timeout(3)
                ->post("{$url}/internal/users/{$userId}/disconnect", ['reason' => $reason])
                ->successful();
        } catch (Throwable $e) {
            Log::warning("Não foi possível avisar o servidor WS para desligar o utilizador {$userId}: {$e->getMessage()}");

            return false;
        }
    }
}
