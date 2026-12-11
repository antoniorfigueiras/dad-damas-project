<?php

namespace App\Http\Controllers\Admin\Concerns;

use Carbon\CarbonImmutable;
use Illuminate\Http\Request;

// Período comum às finanças (ponto 20) e às estatísticas (ponto 19):
// por omissão os últimos 30 dias, sem contas de teste
trait ReadsPeriod
{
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
