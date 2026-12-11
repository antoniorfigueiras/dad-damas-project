<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Http\JsonResponse;

// Ponto 18: ação bloqueada por uma definição do administrador (manutenção, registo ou carteira desligados)
class MaintenanceException extends Exception
{
    public function __construct(string $message = 'A plataforma está em manutenção: não é possível começar jogos competitivos nem inscrever-se em torneios. Tenta mais tarde.')
    {
        parent::__construct($message);
    }

    // 503 = serviço temporariamente indisponível; "maintenance" deixa o servidor WS reconhecer o caso
    public function render(): JsonResponse
    {
        return response()->json(['message' => $this->getMessage(), 'maintenance' => true], 503);
    }
}
