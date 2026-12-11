<?php

namespace App\Services;

use App\Models\CoinTransaction;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

// Ponto 20 — análise financeira e auditoria.
// Só lê dados: todas as contas saem da tabela coin_transactions (o livro-razão da plataforma).
class FinanceReport
{
    // Pendentes há mais do que isto são "presos" (o gateway nunca respondeu ou o servidor caiu a meio)
    public const STUCK_PENDING_MINUTES = 10;

    // Somas usadas no resumo e na tabela por mês (uma só passagem pela tabela)
    private const TOTALS_SQL = "
        COUNT(*) AS transactions,
        COALESCE(SUM(CASE WHEN type = 'Purchase' AND status = 'Completed' THEN euros END), 0) AS purchases_euros,
        COALESCE(SUM(CASE WHEN type = 'Purchase' AND status = 'Completed' THEN 1 END), 0) AS purchases_count,
        COALESCE(SUM(CASE WHEN type = 'Withdrawal' AND status = 'Completed' THEN euros END), 0) AS withdrawals_euros,
        COALESCE(SUM(CASE WHEN type = 'Withdrawal' AND status = 'Completed' THEN 1 END), 0) AS withdrawals_count,
        COALESCE(SUM(CASE WHEN type IN ('Purchase', 'Withdrawal') AND status = 'Completed' THEN fee_euros END), 0) AS fees_euros,
        COALESCE(-SUM(CASE WHEN type = 'EntryFee' AND status = 'Completed' THEN coins END), 0) AS entry_fees_coins,
        COALESCE(SUM(CASE WHEN type = 'Prize' AND status = 'Completed' THEN coins END), 0) AS prizes_coins,
        COALESCE(SUM(CASE WHEN type = 'Refund' AND status = 'Completed' THEN coins END), 0) AS refunds_coins,
        COALESCE(-SUM(CASE WHEN type = 'Shop' AND status = 'Completed' THEN coins END), 0) AS shop_coins,
        COALESCE(SUM(CASE WHEN type = 'Bonus' AND status = 'Completed' THEN coins END), 0) AS bonus_coins,
        COALESCE(SUM(CASE WHEN status = 'Failed' THEN 1 END), 0) AS failed_count
    ";

    // Base de todas as consultas: intervalo de datas e, por omissão, sem as contas de teste
    public function transactions(CarbonImmutable $from, CarbonImmutable $to, bool $includeTests): Builder
    {
        return CoinTransaction::query()
            ->whereBetween('coin_transactions.created_at', [$from->startOfDay(), $to->endOfDay()])
            ->when(! $includeTests, fn (Builder $q) => $q->whereNotIn('coin_transactions.user_id', $this->testUserIds()));
    }

    // Resumo do período: euros, Coroas, receita da plataforma e uma linha por mês
    public function summary(CarbonImmutable $from, CarbonImmutable $to, bool $includeTests): array
    {
        $totals = $this->totals($this->transactions($from, $to, $includeTests)->selectRaw(self::TOTALS_SQL)->first());

        $months = $this->transactions($from, $to, $includeTests)
            ->selectRaw("strftime('%Y-%m', coin_transactions.created_at) AS month, ".self::TOTALS_SQL)
            ->groupBy('month')
            ->orderBy('month')
            ->get()
            ->map(fn ($row) => ['month' => $row->month, ...$this->totals($row)]);

        // Movimentos por tipo (quantos e quantas Coroas), só os concluídos
        $byType = $this->transactions($from, $to, $includeTests)
            ->where('status', 'Completed')
            ->selectRaw('type, COUNT(*) AS count, SUM(coins) AS coins')
            ->groupBy('type')
            ->orderBy('type')
            ->get();

        return [
            'period' => ['from' => $from->toDateString(), 'to' => $to->toDateString(), 'include_tests' => $includeTests],
            'totals' => $totals,
            'months' => $months,
            'by_type' => $byType,
            'now' => $this->position($includeTests),
        ];
    }

    // Somas por dia ou por mês (formato do strftime), para os gráficos das estatísticas (ponto 19)
    public function series(CarbonImmutable $from, CarbonImmutable $to, bool $includeTests, string $format): array
    {
        return $this->transactions($from, $to, $includeTests)
            ->selectRaw("strftime('{$format}', coin_transactions.created_at) AS bucket, ".self::TOTALS_SQL)
            ->groupBy('bucket')
            ->get()
            ->mapWithKeys(fn ($row) => [$row->bucket => $this->totals($row)])
            ->all();
    }

    // Converte uma linha de somas em números e calcula a receita da plataforma
    private function totals(object $row): array
    {
        $t = [];
        foreach ((array) $row->getAttributes() as $key => $value) {
            if ($key !== 'month' && $key !== 'bucket') {
                $t[$key] = $key === 'fees_euros' ? round((float) $value, 2) : (int) $value;
            }
        }

        // Receita em € = taxas de 10%; margem em Coroas = o que fica na plataforma
        $t['net_euros'] = $t['purchases_euros'] - $t['withdrawals_euros'];
        $t['games_margin_coins'] = $t['entry_fees_coins'] - $t['prizes_coins'] - $t['refunds_coins'];
        $t['platform_coins'] = $t['games_margin_coins'] + $t['shop_coins'];

        return $t;
    }

    // Situação neste momento (não depende do período): Coroas na mão dos jogadores
    // e quanto valem em euros, comparado com o dinheiro que entrou menos o que saiu
    private function position(bool $includeTests): array
    {
        $players = User::where('type', 'P')
            ->when(! $includeTests, fn (Builder $q) => $q->whereNotIn('email', config('games.test_accounts', [])));

        $coins = (int) $players->sum('coins_balance');

        $cash = CoinTransaction::where('status', 'Completed')
            ->when(! $includeTests, fn (Builder $q) => $q->whereNotIn('user_id', $this->testUserIds()))
            ->selectRaw("
                COALESCE(SUM(CASE WHEN type = 'Purchase' THEN euros END), 0)
              - COALESCE(SUM(CASE WHEN type = 'Withdrawal' THEN euros END), 0) AS net
            ")
            ->value('net');

        $liability = round($coins / config('wallet.coins_per_euro'), 2);

        return [
            'coins_in_circulation' => $coins,
            'liability_euros' => $liability,
            'net_cash_euros' => (int) $cash,
            'coverage_euros' => round((int) $cash - $liability, 2),
        ];
    }

    // Reconciliação: o saldo guardado em users.coins_balance tem de ser igual à soma das transações
    // (as falhadas não contam: ou nunca mexeram no saldo, ou foram repostas pelo Wallet::cancel)
    public function reconciliation(): array
    {
        $ledger = CoinTransaction::selectRaw('user_id, SUM(coins) AS total, COUNT(*) AS count')
            ->where('status', '!=', 'Failed')
            ->groupBy('user_id');

        $players = User::withTrashed()->where('type', 'P');

        $mismatches = (clone $players)
            ->leftJoinSub($ledger, 'ledger', 'ledger.user_id', '=', 'users.id')
            ->whereRaw('users.coins_balance <> COALESCE(ledger.total, 0)')
            ->select('users.id', 'users.name', 'users.email', 'users.nickname', 'users.coins_balance', 'users.deleted_at')
            ->selectRaw('COALESCE(ledger.total, 0) AS ledger_balance')
            ->selectRaw('COALESCE(ledger.count, 0) AS transactions')
            ->selectRaw('users.coins_balance - COALESCE(ledger.total, 0) AS difference')
            ->orderByRaw('ABS(users.coins_balance - COALESCE(ledger.total, 0)) DESC')
            ->get();

        return [
            'checked' => $players->count(),
            'mismatches' => $mismatches,
            'total_difference' => (int) $mismatches->sum('difference'),
            'checked_at' => now()->toIso8601String(),
        ];
    }

    // Problemas com o gateway: pagamentos/levantamentos falhados no período e pendentes presos
    public function issues(CarbonImmutable $from, CarbonImmutable $to, bool $includeTests): array
    {
        $failed = $this->transactions($from, $to, $includeTests)
            ->where('status', 'Failed')
            ->with(['user' => fn ($u) => $u->withTrashed()->select('id', 'name', 'email', 'nickname', 'deleted_at')])
            ->latest('id')
            ->limit(200)
            ->get();

        // Os pendentes presos não dependem do período: interessam todos
        $stuck = CoinTransaction::where('status', 'Pending')
            ->where('created_at', '<', now()->subMinutes(self::STUCK_PENDING_MINUTES))
            ->with(['user' => fn ($u) => $u->withTrashed()->select('id', 'name', 'email', 'nickname', 'deleted_at')])
            ->oldest('id')
            ->get();

        $byMethod = $this->transactions($from, $to, $includeTests)
            ->where('status', 'Failed')
            ->selectRaw('type, payment_type, COUNT(*) AS count')
            ->groupBy('type', 'payment_type')
            ->get();

        return ['failed' => $failed, 'stuck_pending' => $stuck, 'by_method' => $byMethod];
    }

    // Ids das contas de teste (config/games.php), incluindo as apagadas
    private function testUserIds()
    {
        return User::withTrashed()->whereIn('email', config('games.test_accounts', []))->select('id');
    }
}
