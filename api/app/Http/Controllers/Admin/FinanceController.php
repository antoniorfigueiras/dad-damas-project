<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Services\FinanceReport;
use App\Services\PaymentGateway;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

// Ponto 20 — análise financeira e auditoria (só leitura; só administradores)
class FinanceController extends Controller
{
    private const TYPES = ['Purchase', 'Withdrawal', 'EntryFee', 'Prize', 'Refund', 'Bonus', 'Shop'];

    private const STATUSES = ['Pending', 'Completed', 'Failed'];

    public function __construct(private FinanceReport $report) {}

    // GET /api/admin/finance/summary
    public function summary(Request $request)
    {
        [$from, $to, $includeTests] = $this->period($request);

        return response()->json($this->report->summary($from, $to, $includeTests));
    }

    // GET /api/admin/finance/transactions — livro-razão com filtros, 25 por página
    public function transactions(Request $request)
    {
        return response()->json($this->ledger($request)->paginate(25));
    }

    // GET /api/admin/finance/transactions/export — o mesmo livro-razão em CSV (abre no Excel)
    public function export(Request $request)
    {
        $query = $this->ledger($request);
        $rows = (clone $query)->count();

        // Exportar tira dados pessoais da plataforma: fica no registo de ações
        AdminLog::record($request->user(), 'export_ledger', null, null, [
            'filters' => $request->only(['from', 'to', 'include_tests', 'type', 'status', 'payment_type', 'q']),
            'rows' => $rows,
        ]);

        $filename = 'livro-razao-'.now()->format('Ymd-His').'.csv';

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // BOM: o Excel reconhece os acentos
            fputcsv($out, ['id', 'data', 'utilizador_id', 'nome', 'email', 'tipo', 'estado', 'coroas', 'euros', 'taxa_euros', 'metodo', 'referencia', 'jogo_id', 'torneio_id', 'descricao'], ';');

            // lazy(): lê aos poucos, não carrega o livro-razão inteiro para a memória
            foreach ($query->lazy(500) as $t) {
                fputcsv($out, [
                    $t->id, $t->created_at?->toDateTimeString(), $t->user_id, $t->user?->name, $t->user?->email,
                    $t->type, $t->status, $t->coins, $t->euros, $t->fee_euros, $t->payment_type,
                    $t->payment_reference, $t->game_id, $t->tournament_id, $t->description,
                ], ';');
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    // GET /api/admin/finance/reconciliation
    public function reconciliation()
    {
        return response()->json($this->report->reconciliation());
    }

    // GET /api/admin/finance/issues
    public function issues(Request $request)
    {
        [$from, $to, $includeTests] = $this->period($request);

        return response()->json($this->report->issues($from, $to, $includeTests));
    }

    // Consulta do livro-razão, partilhada pela lista e pela exportação
    private function ledger(Request $request): Builder
    {
        [$from, $to, $includeTests] = $this->period($request);

        $filters = $request->validate([
            'type' => ['sometimes', 'nullable', Rule::in(self::TYPES)],
            'status' => ['sometimes', 'nullable', Rule::in(self::STATUSES)],
            'payment_type' => ['sometimes', 'nullable', Rule::in(PaymentGateway::TYPES)],
            'q' => 'sometimes|nullable|string|max:100',
        ]);

        return $this->report->transactions($from, $to, $includeTests)
            ->with(['user' => fn ($u) => $u->withTrashed()->select('id', 'name', 'email', 'nickname', 'deleted_at')])
            ->when($filters['type'] ?? null, fn ($q, $v) => $q->where('type', $v))
            ->when($filters['status'] ?? null, fn ($q, $v) => $q->where('status', $v))
            ->when($filters['payment_type'] ?? null, fn ($q, $v) => $q->where('payment_type', $v))
            // Pesquisa por utilizador: número = id; texto = nome, email ou nickname (também contas apagadas)
            ->when($filters['q'] ?? null, function ($q, $term) {
                if (ctype_digit($term)) {
                    return $q->where('user_id', (int) $term);
                }

                return $q->whereHas('user', fn ($u) => $u->withTrashed()->where(fn ($w) => $w
                    ->where('name', 'like', "%{$term}%")
                    ->orWhere('email', 'like', "%{$term}%")
                    ->orWhere('nickname', 'like', "%{$term}%")));
            })
            ->latest('id');
    }

    // Período comum a todos os ecrãs: por omissão, os últimos 30 dias, sem contas de teste
    private function period(Request $request): array
    {
        $request->validate([
            'from' => 'sometimes|nullable|date',
            'to' => ['sometimes', 'nullable', 'date', ...($request->filled('from') ? ['after_or_equal:from'] : [])],
            'include_tests' => 'sometimes|boolean',
        ]);

        $to = $request->filled('to') ? CarbonImmutable::parse($request->to) : CarbonImmutable::today();
        $from = $request->filled('from') ? CarbonImmutable::parse($request->from) : $to->subDays(29);

        return [$from, $to, $request->boolean('include_tests')];
    }
}
