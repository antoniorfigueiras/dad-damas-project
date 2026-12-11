<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Models\Game;
use App\Models\User;
use App\Services\WsNotifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

// Ponto 17 — gestão de utilizadores e moderação (só administradores: middleware EnsureUserIsAdmin)
class UserAdminController extends Controller
{
    public function __construct(private WsNotifier $ws) {}

    // Colunas mostradas na lista e na ficha (nunca a password)
    private const COLUMNS = [
        'id', 'name', 'email', 'nickname', 'type', 'blocked', 'coins_balance', 'rating',
        'photo_avatar_filename', 'created_at', 'deleted_at',
    ];

    // Lista com pesquisa (nome, email, nickname), filtros (tipo, estado) e paginação
    public function index(Request $request)
    {
        $request->validate([
            'q' => 'nullable|string|max:100',
            'type' => 'nullable|in:A,P',
            'status' => 'nullable|in:active,blocked,deleted',
        ]);

        // Contas apagadas (soft delete) só aparecem quando se pede o estado "deleted"
        $query = $request->status === 'deleted' ? User::onlyTrashed() : User::query();

        if ($request->filled('q')) {
            $term = '%'.$request->q.'%';
            $query->where(fn ($q) => $q->where('name', 'like', $term)
                ->orWhere('email', 'like', $term)
                ->orWhere('nickname', 'like', $term));
        }
        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }
        if ($request->status === 'active') {
            $query->where('blocked', false);
        } elseif ($request->status === 'blocked') {
            $query->where('blocked', true);
        }

        return response()->json($query->orderBy('name')->paginate(15, self::COLUMNS));
    }

    // Ficha completa: dados, saldo e transações, jogos e rating, histórico de moderação
    public function show(int $id)
    {
        $user = User::withTrashed()->findOrFail($id, self::COLUMNS);

        $ended = Game::where('status', 'Ended')
            ->where(fn ($q) => $q->where('player1_user_id', $id)->orWhere('player2_user_id', $id));

        return response()->json([
            'user' => $user,
            'games' => [
                'played' => (clone $ended)->count(),
                'wins' => (clone $ended)->where('winner_user_id', $id)->count(),
                'losses' => (clone $ended)->where('loser_user_id', $id)->count(),
                'draws' => (clone $ended)->where('is_draw', true)->count(),
                'recent' => Game::with(['player1:id,name,nickname', 'player2:id,name,nickname'])
                    ->where(fn ($q) => $q->where('player1_user_id', $id)->orWhere('player2_user_id', $id))
                    ->latest('id')
                    ->limit(10)
                    ->get(['id', 'mode', 'type', 'status', 'player1_user_id', 'player2_user_id', 'winner_user_id', 'is_draw', 'end_reason', 'began_at', 'player1_rating_change', 'player2_rating_change']),
            ],
            'transactions' => $user->coinTransactions()->latest('id')->limit(15)->get(),
            'moderation' => AdminLog::with('admin:id,name,nickname')
                ->where('target_user_id', $id)
                ->latest('id')
                ->get(),
            // Para o painel saber se pode apagar a conta
            'is_playing' => $user->isPlaying(),
            'in_tournament' => $user->isInActiveTournament(),
        ]);
    }

    // Bloquear: motivo obrigatório, expulsão imediata (tokens + sockets) e registo
    public function block(Request $request, int $id)
    {
        $data = $request->validate(['reason' => 'required|string|min:3|max:500']);
        $user = User::findOrFail($id);
        $this->ensureCanModerate($request->user(), $user, 'bloquear');

        if ($user->blocked) {
            abort(422, 'Esta conta já está bloqueada.');
        }

        $user->update(['blocked' => true]);

        // 1) A API deixa de aceitar os tokens dele (próximo pedido → 401 → sessão termina no browser)
        $user->tokens()->delete();

        AdminLog::record($request->user(), 'block', $user, $data['reason']);

        // 2) Avisa o servidor WS para desligar já os sockets dele (se o WS falhar, o bloqueio vale na mesma)
        $notified = $this->ws->disconnectUser($user->id, 'blocked');

        return response()->json([
            'user' => $user->fresh()->only(self::COLUMNS),
            'ws_notified' => $notified,
        ]);
    }

    // Desbloquear: também com motivo, para o histórico de moderação ficar completo
    public function unblock(Request $request, int $id)
    {
        $data = $request->validate(['reason' => 'required|string|min:3|max:500']);
        $user = User::findOrFail($id);

        if (! $user->blocked) {
            abort(422, 'Esta conta não está bloqueada.');
        }

        $user->update(['blocked' => false]);
        AdminLog::record($request->user(), 'unblock', $user, $data['reason']);

        return response()->json(['user' => $user->fresh()->only(self::COLUMNS)]);
    }

    // Apagar (soft delete): mesmas regras que o jogador tem para apagar a própria conta
    public function destroy(Request $request, int $id)
    {
        $data = $request->validate(['reason' => 'required|string|min:3|max:500']);
        $user = User::findOrFail($id);
        $this->ensureCanModerate($request->user(), $user, 'apagar');

        if ($user->isPlaying()) {
            abort(422, 'Este jogador está a meio de um jogo. Espera que termine.');
        }
        if ($user->isInActiveTournament()) {
            abort(422, 'Este jogador está num torneio por terminar. Tem de sair do torneio ou esperar que acabe.');
        }

        // Guarda no registo o saldo que se perde (dado importante para a auditoria financeira)
        AdminLog::record($request->user(), 'delete_user', $user, $data['reason'], [
            'coins_balance' => $user->coins_balance,
            'email' => $user->email,
        ]);

        if ($user->photo_avatar_filename) {
            Storage::disk('public')->delete('photos/'.$user->photo_avatar_filename);
            $user->update(['photo_avatar_filename' => null]);
        }
        $user->tokens()->delete();
        $user->delete(); // soft delete: os jogos e as transações continuam a apontar para ele

        $this->ws->disconnectUser($user->id, 'deleted');

        return response()->json(['message' => 'Conta apagada.']);
    }

    // Criar outro administrador (conta nova; os administradores não têm carteira)
    public function storeAdmin(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'nickname' => 'required|string|max:20|unique:users,nickname',
            'password' => 'required|string|min:6|confirmed',
        ]);

        $admin = User::create([...$data, 'type' => 'A']);
        AdminLog::record($request->user(), 'create_admin', $admin);

        return response()->json($admin->only(self::COLUMNS), 201);
    }

    // Regras de proteção: ninguém se bloqueia/apaga a si próprio, e os administradores não se moderam entre si
    // (assim nunca se fica sem administradores)
    private function ensureCanModerate(User $admin, User $target, string $verb): void
    {
        if ($admin->id === $target->id) {
            abort(422, "Não te podes {$verb} a ti próprio.");
        }
        if ($target->isAdmin()) {
            abort(422, "Não é possível {$verb} outro administrador.");
        }
    }
}
