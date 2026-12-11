<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Models\Setting;
use App\Services\Settings;
use App\Services\WsNotifier;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

// Ponto 18 — configuração do sistema e de negócio (só administradores)
class SettingsAdminController extends Controller
{
    public function __construct(private Settings $settings, private WsNotifier $ws) {}

    // GET /api/admin/settings — valores em vigor, valores por omissão e quem mudou o quê
    public function index()
    {
        return response()->json($this->state());
    }

    // PUT /api/admin/settings — altera uma ou mais definições (motivo obrigatório)
    public function update(Request $request)
    {
        $keys = array_values(array_intersect(array_keys($request->all()), array_keys(Settings::definitions())));

        $data = $request->validate([
            'reason' => 'required|string|min:3|max:500',
            ...Settings::rules($keys),
        ]);

        if (! $keys) {
            abort(422, 'Não foi enviada nenhuma definição para alterar.');
        }

        $changes = $this->settings->update(array_intersect_key($data, array_flip($keys)), $request->user());

        return $this->saved($request, $changes, $data['reason']);
    }

    // POST /api/admin/settings/reset — repõe os valores por omissão de um grupo (ou de todos)
    public function reset(Request $request)
    {
        $data = $request->validate([
            'group' => ['nullable', Rule::in(['ranked', 'tournament', 'system'])],
            'reason' => 'required|string|min:3|max:500',
        ]);

        $changes = $this->settings->reset($data['group'] ?? null, $request->user());

        return $this->saved($request, $changes, $data['reason']);
    }

    // Regista no admin_logs (antes/depois) e avisa os clientes ligados através do WS
    private function saved(Request $request, array $changes, string $reason)
    {
        if (! $changes) {
            abort(422, 'Os valores enviados são iguais aos que já estão em vigor.');
        }

        AdminLog::record($request->user(), 'update_settings', null, $reason, ['changes' => $changes]);

        // Melhor esforço: se o WS estiver em baixo, os clientes leem as definições ao abrir a página
        $wsNotified = $this->ws->broadcastSettings($this->settings->public());

        return response()->json([...$this->state(), 'changes' => $changes, 'ws_notified' => $wsNotified]);
    }

    private function state(): array
    {
        $defaults = array_map(fn ($def) => $def['default'], Settings::definitions());
        $groups = array_map(fn ($def) => $def['group'], Settings::definitions());

        // Para cada definição alterada: quando e por quem
        $changed = Setting::query()
            ->leftJoin('users', 'users.id', '=', 'settings.updated_by')
            ->get(['settings.key', 'settings.updated_at', 'users.name as updated_by_name', 'users.nickname as updated_by_nickname'])
            ->keyBy('key');

        return [
            'values' => $this->settings->all(),
            'defaults' => $defaults,
            'groups' => $groups,
            'changed' => $changed,
        ];
    }
}
