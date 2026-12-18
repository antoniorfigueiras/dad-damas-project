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
    // Desliga todos os sockets (todas as abas) de um utilizador. Devolve true se o WS confirmou. (ponto 17)
    public function disconnectUser(int $userId, string $reason = 'blocked'): bool
    {
        return $this->post("/internal/users/{$userId}/disconnect", ['reason' => $reason], "desligar o utilizador {$userId}");
    }

    // Envia as definições públicas novas a todos os clientes ligados (aviso global, manutenção…). (ponto 18)
    public function broadcastSettings(array $settings): bool
    {
        return $this->post('/internal/settings', $settings, 'enviar as definições');
    }

    // Métricas "agora" (jogos a decorrer, ligados…), que só o WS conhece. null se o WS não responder. (ponto 19)
    public function liveStats(): ?array
    {
        $url = rtrim((string) config('services.ws.url'), '/');
        $token = (string) config('services.ws.token');

        if ($url === '' || $token === '') {
            return null;
        }

        try {
            $response = Http::withToken($token)->acceptJson()->timeout(3)->get("{$url}/internal/stats");

            return $response->successful() ? $response->json() : null;
        } catch (Throwable $e) {
            Log::warning("Não foi possível obter as métricas do servidor WS: {$e->getMessage()}");

            return null;
        }
    }

    private function post(string $path, array $body, string $what): bool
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
                ->post($url.$path, $body)
                ->successful();
        } catch (Throwable $e) {
            Log::warning("Não foi possível avisar o servidor WS para {$what}: {$e->getMessage()}");

            return false;
        }
    }
}
