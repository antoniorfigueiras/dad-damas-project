<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Admin\Concerns\ReadsPeriod;
use App\Http\Controllers\Controller;
use App\Services\PlatformStats;
use App\Services\WsNotifier;
use Illuminate\Http\Request;

// Ponto 19 — estatísticas e métricas da plataforma (só administradores, só leitura)
class StatsController extends Controller
{
    use ReadsPeriod;

    // GET /api/admin/stats — utilizadores, jogos e economia no período
    public function index(Request $request, PlatformStats $stats)
    {
        [$from, $to, $includeTests] = $this->period($request);

        return response()->json($stats->report($from, $to, $includeTests));
    }

    // GET /api/admin/stats/live — o que se passa agora (pedido ao servidor WS; o painel repete a cada 10 s)
    public function live(WsNotifier $ws)
    {
        $live = $ws->liveStats();

        return response()->json(['available' => $live !== null, 'live' => $live]);
    }
}
