<?php

namespace App\Services;

use App\Models\Game;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

// Ponto 19 — estatísticas e métricas da plataforma (só leitura).
// Tudo agregado em SQL; as séries têm um ponto por dia (até 90 dias) ou por mês, sem buracos.
class PlatformStats
{
    public const MAX_DAILY_DAYS = 90;

    public function __construct(private FinanceReport $finance) {}

    public function report(CarbonImmutable $from, CarbonImmutable $to, bool $includeTests): array
    {
        $daily = $from->diffInDays($to) < self::MAX_DAILY_DAYS;
        $format = $daily ? '%Y-%m-%d' : '%Y-%m';
        $buckets = $this->buckets($from, $to, $daily);

        return [
            'period' => ['from' => $from->toDateString(), 'to' => $to->toDateString(), 'include_tests' => $includeTests],
            'bucket' => $daily ? 'day' : 'month',
            'users' => $this->users($from, $to, $includeTests, $format, $buckets),
            'games' => $this->games($from, $to, $includeTests, $format, $buckets),
            'economy' => $this->economy($from, $to, $includeTests, $format, $buckets),
        ];
    }

    // ---------------------------------------------------------------- utilizadores

    private function users(CarbonImmutable $from, CarbonImmutable $to, bool $includeTests, string $format, array $buckets): array
    {
        $players = fn () => User::withTrashed()->where('type', 'P')
            ->when(! $includeTests, fn (Builder $q) => $q->whereNotIn('email', $this->testEmails()));

        // Registos por dia/mês (também contas entretanto apagadas: o registo aconteceu)
        $registrations = $players()
            ->whereBetween('created_at', [$from->startOfDay(), $to->endOfDay()])
            ->selectRaw("strftime('{$format}', created_at) AS bucket, COUNT(*) AS total")
            ->groupBy('bucket')
            ->pluck('total', 'bucket')
            ->all();

        // Jogadores ativos = jogaram pelo menos um jogo gravado no período (de brancas ou de pretas)
        $seats = $this->playerSeats($from, $to, $includeTests, $format);
        $activePerBucket = DB::query()->fromSub($seats, 'seats')
            ->selectRaw('bucket, COUNT(DISTINCT user_id) AS total')
            ->groupBy('bucket')
            ->pluck('total', 'bucket')
            ->all();
        $active = DB::query()->fromSub($seats, 'seats')->distinct()->count('user_id');

        // Os mais ativos do período (por número de jogos)
        $top = DB::query()->fromSub($seats, 'seats')
            ->selectRaw('user_id, COUNT(*) AS games')
            ->groupBy('user_id')
            ->orderByDesc('games')
            ->limit(5)
            ->get();
        $names = User::withTrashed()->whereIn('id', $top->pluck('user_id'))->get(['id', 'name', 'nickname'])->keyBy('id');

        return [
            'totals' => [
                'players' => $players()->whereNull('deleted_at')->count(),
                'blocked' => $players()->whereNull('deleted_at')->where('blocked', true)->count(),
                'deleted' => $players()->whereNotNull('deleted_at')->count(),
                'admins' => User::where('type', 'A')->count(),
                'registrations' => array_sum($registrations),
                'active' => $active,
            ],
            'series' => array_map(fn ($b) => [
                'bucket' => $b,
                'registrations' => (int) ($registrations[$b] ?? 0),
                'active' => (int) ($activePerBucket[$b] ?? 0),
            ], $buckets),
            'top_players' => $top->map(fn ($row) => [
                'id' => $row->user_id,
                'name' => $names[$row->user_id]->nickname ?? $names[$row->user_id]->name ?? "#{$row->user_id}",
                'games' => (int) $row->games,
            ]),
        ];
    }

    // Uma linha por jogador por jogo: (bucket, user_id). Base dos "ativos" e do top.
    private function playerSeats(CarbonImmutable $from, CarbonImmutable $to, bool $includeTests, string $format)
    {
        $side = fn (string $column) => $this->endedGames($from, $to, $includeTests)
            ->whereNotNull($column)
            ->selectRaw("strftime('{$format}', began_at) AS bucket, {$column} AS user_id");

        return $side('player1_user_id')->toBase()->unionAll($side('player2_user_id')->toBase());
    }

    // ---------------------------------------------------------------- jogos

    private function games(CarbonImmutable $from, CarbonImmutable $to, bool $includeTests, string $format, array $buckets): array
    {
        $ended = fn () => $this->endedGames($from, $to, $includeTests);

        // Jogos por dia/mês, separados por modo (para o gráfico de barras empilhadas)
        $perBucket = $ended()
            ->selectRaw("strftime('{$format}', began_at) AS bucket, mode, COUNT(*) AS total")
            ->groupBy('bucket', 'mode')
            ->get()
            ->groupBy('bucket');

        $count = fn (string $column) => $ended()
            ->selectRaw("{$column} AS k, COUNT(*) AS total")
            ->groupBy($column)
            ->orderByDesc('total')
            ->pluck('total', 'k')
            ->map(fn ($v) => (int) $v)
            ->all();

        // player1 = brancas: quem ganha mais, as brancas ou as pretas?
        $results = $ended()->selectRaw('
            COALESCE(SUM(CASE WHEN is_draw = 1 THEN 1 END), 0) AS draws,
            COALESCE(SUM(CASE WHEN is_draw = 0 AND winner_user_id = player1_user_id THEN 1 END), 0) AS white,
            COALESCE(SUM(CASE WHEN is_draw = 0 AND winner_user_id = player2_user_id THEN 1 END), 0) AS black,
            AVG(total_time) AS avg_seconds,
            AVG(total_moves) AS avg_moves
        ')->first();

        $interrupted = Game::where('status', 'Interrupted')
            ->whereBetween('began_at', [$from->startOfDay(), $to->endOfDay()])
            ->when(! $includeTests, fn (Builder $q) => $this->withoutTesters($q))
            ->count();

        return [
            'totals' => [
                'ended' => $ended()->count(),
                'interrupted' => $interrupted,
                'avg_minutes' => round(((float) $results->avg_seconds) / 60, 1),
                'avg_moves' => round((float) $results->avg_moves, 1),
            ],
            'series' => array_map(function ($b) use ($perBucket) {
                $rows = $perBucket->get($b, collect())->pluck('total', 'mode');

                return [
                    'bucket' => $b,
                    'Casual' => (int) ($rows['Casual'] ?? 0),
                    'Ranked' => (int) ($rows['Ranked'] ?? 0),
                    'Tournament' => (int) ($rows['Tournament'] ?? 0),
                ];
            }, $buckets),
            'by_mode' => $count('mode'),
            'by_type' => $count('type'),
            'by_end_reason' => $count('end_reason'),
            'by_opening' => $count('opening_type'),
            'results' => ['white' => (int) $results->white, 'black' => (int) $results->black, 'draws' => (int) $results->draws],
        ];
    }

    // Jogos terminados que começaram no período; sem as contas de teste, salvo pedido em contrário
    private function endedGames(CarbonImmutable $from, CarbonImmutable $to, bool $includeTests): Builder
    {
        return Game::query()
            ->where('status', 'Ended')
            ->whereBetween('began_at', [$from->startOfDay(), $to->endOfDay()])
            ->when(! $includeTests, fn (Builder $q) => $this->withoutTesters($q));
    }

    // Exclui os jogos em que entra uma conta de teste (de qualquer cor)
    private function withoutTesters(Builder $q): Builder
    {
        $ids = User::withTrashed()->whereIn('email', $this->testEmails())->pluck('id')->all();

        return $q->whereNotIn('player1_user_id', $ids)
            ->where(fn (Builder $w) => $w->whereNull('player2_user_id')->orWhereNotIn('player2_user_id', $ids));
    }

    // ---------------------------------------------------------------- economia (reaproveita o ponto 20)

    private function economy(CarbonImmutable $from, CarbonImmutable $to, bool $includeTests, string $format, array $buckets): array
    {
        $series = $this->finance->series($from, $to, $includeTests, $format);
        $summary = $this->finance->summary($from, $to, $includeTests);

        return [
            'totals' => [
                'fees_euros' => $summary['totals']['fees_euros'],
                'platform_coins' => $summary['totals']['platform_coins'],
                'purchases_euros' => $summary['totals']['purchases_euros'],
                'coins_in_circulation' => $summary['now']['coins_in_circulation'],
            ],
            'series' => array_map(fn ($b) => [
                'bucket' => $b,
                'fees_euros' => $series[$b]['fees_euros'] ?? 0,
                'platform_coins' => $series[$b]['platform_coins'] ?? 0,
            ], $buckets),
        ];
    }

    // ---------------------------------------------------------------- auxiliares

    // Todos os dias (ou meses) do período, para os gráficos não terem buracos
    private function buckets(CarbonImmutable $from, CarbonImmutable $to, bool $daily): array
    {
        if ($daily) {
            return array_map(fn ($d) => $d->format('Y-m-d'), CarbonPeriod::create($from, $to)->toArray());
        }

        return array_map(
            fn ($d) => $d->format('Y-m'),
            CarbonPeriod::create($from->startOfMonth(), '1 month', $to->startOfMonth())->toArray(),
        );
    }

    private function testEmails(): array
    {
        return config('games.test_accounts', []);
    }
}
