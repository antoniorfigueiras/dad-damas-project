<?php

use App\Http\Controllers\Admin\AdminLogController;
use App\Http\Controllers\Admin\FinanceController;
use App\Http\Controllers\Admin\SettingsAdminController;
use App\Http\Controllers\Admin\StatsController;
use App\Http\Controllers\Admin\UserAdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\GameController;
use App\Http\Controllers\MatchController;
use App\Http\Controllers\RankingController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\ShopController;
use App\Http\Controllers\StatisticsController;
use App\Http\Controllers\TournamentController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\WalletController;
use App\Http\Controllers\WsGameController;
use App\Http\Middleware\EnsureUserIsAdmin;
use App\Http\Middleware\VerifyWsToken;
use Illuminate\Support\Facades\Route;

// Rotas públicas
Route::post('/login', [AuthController::class, 'login']);
Route::post('/register', [AuthController::class, 'register']);
Route::get('/statistics', [StatisticsController::class, 'summary']);
Route::get('/leaderboards', [StatisticsController::class, 'leaderboards']);
// Ponto 14: ranking público (rating Elo dos competitivos e torneios)
Route::get('/ranking', [RankingController::class, 'index']);
Route::get('/settings', [SettingsController::class, 'show']);
Route::get('/tournaments', [TournamentController::class, 'index']);
Route::get('/tournaments/{tournament}', [TournamentController::class, 'show']);

// Integração interna servidor WebSocket -> API
Route::middleware(VerifyWsToken::class)->prefix('ws')->group(function () {
    Route::get('/users/{user}', [WsGameController::class, 'user']);
    Route::get('/tournament-matches/{match}', [WsGameController::class, 'tournamentMatch']);
    Route::post('/games', [WsGameController::class, 'store']);
    Route::post('/games/interrupt', [WsGameController::class, 'interrupt']);
    Route::post('/games/{game}/end', [WsGameController::class, 'end']);
});

// Rotas autenticadas (Sanctum)
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);

    // Perfil do utilizador autenticado
    Route::get('/users/me', [UserController::class, 'me']);
    Route::get('/users/me/statistics', [StatisticsController::class, 'myStatistics']);
    Route::put('/users/me', [UserController::class, 'update']);
    Route::delete('/users/me', [UserController::class, 'destroy']);
    Route::post('/users/me/photo', [UserController::class, 'updatePhoto']);
    Route::delete('/users/me/photo', [UserController::class, 'deletePhoto']);

    // Carteira (Coroas)
    Route::get('/wallet', [WalletController::class, 'show']);
    Route::get('/wallet/transactions', [WalletController::class, 'transactions']);
    Route::post('/wallet/purchases', [WalletController::class, 'purchase']);
    Route::post('/wallet/withdrawals', [WalletController::class, 'withdraw']);

    // Loja: tabuleiros, peças e músicas
    Route::get('/shop', [ShopController::class, 'index']);
    Route::post('/shop/purchases', [ShopController::class, 'purchase']);
    Route::put('/users/me/collection', [ShopController::class, 'collection']);

    // Jogos e partidas: só leitura, os resultados são gravados pelo servidor WS
    Route::get('/games', [GameController::class, 'index']);
    Route::get('/games/{game}', [GameController::class, 'show']);
    Route::get('/matches', [MatchController::class, 'index']);
    Route::get('/matches/{match}', [MatchController::class, 'show']);

    // Torneios: inscrição dos jogadores
    Route::post('/tournaments/{tournament}/registration', [TournamentController::class, 'register']);
    Route::delete('/tournaments/{tournament}/registration', [TournamentController::class, 'unregister']);

    // Torneios: gestão pelo administrador
    Route::middleware(EnsureUserIsAdmin::class)->group(function () {
        Route::post('/tournaments', [TournamentController::class, 'store']);
        Route::post('/tournaments/{tournament}/start', [TournamentController::class, 'start']);
        Route::post('/tournaments/{tournament}/cancel', [TournamentController::class, 'cancel']);
        Route::post('/tournament-matches/{match}/walkover', [TournamentController::class, 'walkover']);

        // Administração — ponto 17: gestão de utilizadores e moderação
        Route::prefix('admin')->group(function () {
            Route::get('/users', [UserAdminController::class, 'index']);
            Route::get('/users/{id}', [UserAdminController::class, 'show'])->whereNumber('id');
            Route::post('/users/{id}/block', [UserAdminController::class, 'block'])->whereNumber('id');
            Route::post('/users/{id}/unblock', [UserAdminController::class, 'unblock'])->whereNumber('id');
            Route::delete('/users/{id}', [UserAdminController::class, 'destroy'])->whereNumber('id');
            Route::post('/admins', [UserAdminController::class, 'storeAdmin']);
            Route::get('/logs', [AdminLogController::class, 'index']);

            // Ponto 18: configuração do sistema e de negócio
            Route::get('/settings', [SettingsAdminController::class, 'index']);
            Route::put('/settings', [SettingsAdminController::class, 'update']);
            Route::post('/settings/reset', [SettingsAdminController::class, 'reset']);

            // Ponto 19: estatísticas e métricas (o "agora" vem do servidor WS)
            Route::get('/stats', [StatsController::class, 'index']);
            Route::get('/stats/live', [StatsController::class, 'live']);

            // Ponto 20: análise financeira e auditoria (só leitura)
            Route::prefix('finance')->controller(FinanceController::class)->group(function () {
                Route::get('/summary', 'summary');
                Route::get('/transactions', 'transactions');
                Route::get('/transactions/export', 'export');
                Route::get('/reconciliation', 'reconciliation');
                Route::get('/issues', 'issues');
            });
        });
    });
});
