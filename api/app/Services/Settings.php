<?php

namespace App\Services;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

// Ponto 18 — definições do sistema e de negócio que o administrador pode mudar.
// Os valores por omissão vêm de config/; na tabela settings só ficam os que foram alterados.
class Settings
{
    private const CACHE_KEY = 'settings';

    // Cada definição: grupo, valor por omissão e regras de validação (Laravel)
    public static function definitions(): array
    {
        return [
            // Negócio — jogos competitivos
            'ranked_entry_fee' => ['group' => 'ranked', 'default' => config('games.ranked_entry_fee'), 'rules' => ['integer', 'between:1,1000']],
            'ranked_platform_fee_percent' => ['group' => 'ranked', 'default' => config('games.ranked_platform_fee_percent'), 'rules' => ['integer', 'between:0,50']],

            // Negócio — torneios
            'tournament_platform_fee_percent' => ['group' => 'tournament', 'default' => config('games.tournament_platform_fee_percent'), 'rules' => ['integer', 'between:0,50']],
            'tournament_finalist_percent' => ['group' => 'tournament', 'default' => config('games.tournament_finalist_percent'), 'rules' => ['integer', 'between:0,100']],
            'tournament_semifinalist_percent' => ['group' => 'tournament', 'default' => config('games.tournament_semifinalist_percent'), 'rules' => ['integer', 'between:0,50']],
            'tournament_sizes' => ['group' => 'tournament', 'default' => config('games.tournament_sizes'), 'rules' => ['array', 'min:1'], 'items' => ['integer', 'in:4,8,16']],

            // Sistema
            'maintenance' => ['group' => 'system', 'default' => false, 'rules' => ['boolean']],
            'announcement' => ['group' => 'system', 'default' => null, 'rules' => ['nullable', 'string', 'max:200']],
            'registration_open' => ['group' => 'system', 'default' => true, 'rules' => ['boolean']],
            'purchases_enabled' => ['group' => 'system', 'default' => true, 'rules' => ['boolean']],
            'withdrawals_enabled' => ['group' => 'system', 'default' => true, 'rules' => ['boolean']],
        ];
    }

    // Todas as definições em vigor (omissão + alteradas), guardadas em cache até à próxima alteração
    public function all(): array
    {
        return Cache::rememberForever(self::CACHE_KEY, function () {
            $stored = Setting::pluck('value', 'key')->all();
            $values = [];
            foreach (self::definitions() as $key => $def) {
                $values[$key] = array_key_exists($key, $stored) ? $stored[$key] : $def['default'];
            }

            return $values;
        });
    }

    public function get(string $key): mixed
    {
        return $this->all()[$key];
    }

    // Regras de validação para um pedido de alteração (só as chaves enviadas)
    public static function rules(array $keys): array
    {
        $rules = [];
        foreach ($keys as $key) {
            $def = self::definitions()[$key];
            $rules[$key] = $def['rules'];
            if (isset($def['items'])) {
                $rules["{$key}.*"] = $def['items'];
            }
        }

        return $rules;
    }

    // Grava as alterações e devolve só as que mudaram mesmo: [chave => ['from' => …, 'to' => …]]
    public function update(array $values, User $admin): array
    {
        $current = $this->all();
        $values = $this->normalize($values);
        $next = [...$current, ...$values];
        $this->checkPrizeSplit($next);

        $changes = [];
        foreach ($values as $key => $value) {
            if ($value !== $current[$key]) {
                $changes[$key] = ['from' => $current[$key], 'to' => $value];
            }
        }

        DB::transaction(function () use ($changes, $admin) {
            foreach ($changes as $key => $change) {
                // Voltar ao valor por omissão = apagar a linha (assim segue futuras mudanças no config/)
                if ($change['to'] === self::definitions()[$key]['default']) {
                    Setting::whereKey($key)->delete();
                } else {
                    Setting::updateOrCreate(['key' => $key], ['value' => $change['to'], 'updated_by' => $admin->id]);
                }
            }
        });

        Cache::forget(self::CACHE_KEY);

        return $changes;
    }

    // Repõe os valores por omissão de um grupo (ou de todos) e devolve o que mudou
    public function reset(?string $group, User $admin): array
    {
        $defaults = [];
        foreach (self::definitions() as $key => $def) {
            if ($group === null || $def['group'] === $group) {
                $defaults[$key] = $def['default'];
            }
        }

        return $this->update($defaults, $admin);
    }

    // Converte para o tipo certo (o pedido pode trazer "10" ou "1"), para comparar e guardar sem ambiguidade
    private function normalize(array $values): array
    {
        foreach ($values as $key => $value) {
            $rules = self::definitions()[$key]['rules'];
            $values[$key] = match (true) {
                $key === 'tournament_sizes' => collect($value)->map(fn ($v) => (int) $v)->unique()->sort()->values()->all(),
                in_array('integer', $rules, true) => (int) $value,
                in_array('boolean', $rules, true) => filter_var($value, FILTER_VALIDATE_BOOLEAN),
                $key === 'announcement' => ($value === null || trim($value) === '') ? null : trim($value),
                default => $value,
            };
        }

        return $values;
    }

    // O campeão nunca pode receber menos do que o finalista (e as partes não passam de 100%)
    private function checkPrizeSplit(array $s): void
    {
        $champion = 100 - $s['tournament_finalist_percent'] - 2 * $s['tournament_semifinalist_percent'];
        if ($champion < $s['tournament_finalist_percent']) {
            throw ValidationException::withMessages([
                'tournament_finalist_percent' => ["Com estas percentagens o campeão ficaria com {$champion}% do prémio, menos do que o finalista."],
            ]);
        }
    }

    // As regras de negócio que ficam gravadas num torneio quando é criado
    public function tournamentRules(): array
    {
        return [
            'platform_fee_percent' => $this->get('tournament_platform_fee_percent'),
            'finalist_percent' => $this->get('tournament_finalist_percent'),
            'semifinalist_percent' => $this->get('tournament_semifinalist_percent'),
        ];
    }

    // O que qualquer pessoa pode ver (lobby, carteira, faixa de aviso)
    public function public(): array
    {
        $s = $this->all();

        return [
            'currency' => config('wallet.currency'),
            'coins_per_euro' => config('wallet.coins_per_euro'),
            'fee_percent' => config('wallet.fee_percent'),
            'min_euros' => config('wallet.min_euros'),
            'max_euros' => config('wallet.max_euros'),
            'ranked_entry_fee' => $s['ranked_entry_fee'],
            'ranked_prize' => GameService::prize($s['ranked_entry_fee'], $s['ranked_platform_fee_percent']),
            'tournament_sizes' => $s['tournament_sizes'],
            'maintenance' => $s['maintenance'],
            'announcement' => $s['announcement'],
            'registration_open' => $s['registration_open'],
            'purchases_enabled' => $s['purchases_enabled'],
            'withdrawals_enabled' => $s['withdrawals_enabled'],
        ];
    }
}
