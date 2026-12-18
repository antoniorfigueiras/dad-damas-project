<?php

namespace Database\Seeders;

use App\Models\AdminLog;
use App\Models\CoinTransaction;
use App\Models\Game;
use App\Models\Tournament;
use App\Models\TournamentMatch;
use App\Models\User;
use App\Services\GameService;
use App\Services\Shop;
use App\Services\TournamentService;
use App\Services\Wallet;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

// Dados de exemplo dos últimos 90 dias: jogadores, compras e levantamentos de Coroas (também recusados),
// compras na loja, jogos (casuais, competitivos e interrompidos), torneios (terminados, cancelado e aberto)
// e jogadores bloqueados pelo administrador (com registo de administração).
// Tudo passa pelos serviços da API, com o relógio do Laravel a avançar, por isso saldos,
// transações, ratings e quadros dos torneios ficam como se os jogos tivessem sido jogados no site.
// Os lances vêm de data/games.json (jogos do bot, gerados com websockets/scripts/gerar-jogos-seed.js).
class DemoDataSeeder extends Seeder
{
    private const PLAYERS = [
        ['Rui Mendes', 'ruimendes'], ['Ana Carvalho', 'anacarvalho'], ['João Gonçalves', 'jgoncalves'],
        ['Marta Ribeiro', 'martar'], ['Pedro Santos', 'pedros'], ['Inês Ferreira', 'inesf'],
        ['Tiago Almeida', 'tiagoalmeida'], ['Beatriz Costa', 'biacosta'], ['Miguel Pereira', 'mpereira'],
        ['Sofia Martins', 'sofiam'], ['Diogo Rodrigues', 'diogor'], ['Carolina Lopes', 'carolopes'],
        ['André Sousa', 'andresousa'], ['Mariana Oliveira', 'marianao'], ['Francisco Pinto', 'chicopinto'],
        ['Catarina Silva', 'catsilva'], ['Ricardo Marques', 'rmarques'], ['Joana Fernandes', 'joanaf'],
        ['Bruno Teixeira', 'brunot'], ['Rita Moreira', 'ritamoreira'], ['Hugo Correia', 'hugoc'],
        ['Leonor Cardoso', 'leonorc'], ['Filipe Rocha', 'filiperocha'], ['Daniela Nunes', 'danin'],
        ['Gonçalo Vieira', 'goncalov'], ['Patrícia Batista', 'patib'], ['Nuno Monteiro', 'nunom'],
        ['Helena Antunes', 'helenaa'], ['Vasco Henriques', 'vascoh'], ['Teresa Fonseca', 'teresaf'],
    ];

    // Ritmos dos jogos, como no lobby (ms); null = sem relógio
    private const TIME_CONTROLS = [
        ['base' => 180000, 'increment' => 2000],
        ['base' => 300000, 'increment' => 3000],
        ['base' => 600000, 'increment' => 5000],
        null,
    ];

    // Segundos por lance, em média, em cada ritmo (para a duração dos jogos)
    private const SECONDS_PER_MOVE = ['Blitz' => 4, 'Rapid' => 9, 'Classic' => 20];

    private const PAYMENT_TYPES = ['MBWAY', 'MBWAY', 'PAYPAL', 'IBAN', 'MB', 'VISA'];

    // Saldo da conta de teste no fim, para a apresentação (loja, competitivos e torneios)
    private const DEMO_BALANCE = 5000;

    // Motivos dos bloqueios definitivos
    private const BLOCK_REASONS = [
        'Linguagem ofensiva no chat com outros jogadores.',
        'Abandonou de propósito vários jogos competitivos.',
        'Várias contas para subir no ranking.',
    ];

    private array $fixtures = [];

    private array $used = [];

    // Força de cada jogador (1 a 100): o mais forte ganha mais vezes, para os ratings fazerem sentido
    private array $skill = [];

    // Método de pagamento habitual de cada jogador: [tipo, referência]
    private array $payment = [];

    private Collection $active;

    private Carbon $clock;

    private User $admin;

    private User $testUser;

    // Jogador suspenso por uma semana, à espera de ser desbloqueado
    private ?User $suspended = null;

    public function __construct(
        private Wallet $wallet,
        private GameService $games,
        private TournamentService $tournaments,
        private Shop $shop,
    ) {}

    public function run(): void
    {
        $this->fixtures = json_decode(file_get_contents(__DIR__.'/data/games.json'), true);
        $this->active = collect();

        $now = Carbon::now();
        $start = $now->copy()->subDays(90)->setTime(10, 0);
        $this->clock = $start->copy();

        // Contas de teste: já existiam desde o início
        $this->admin = User::where('email', 'admin@example.com')->firstOrFail();
        $this->testUser = User::where('email', 'test@example.com')->firstOrFail();
        User::whereIn('email', array_column(DatabaseSeeder::ACCOUNTS, 0))->update(['created_at' => $start]);

        $events = [];
        foreach (User::where('type', 'P')->whereIn('email', array_column(DatabaseSeeder::ACCOUNTS, 0))->get() as $user) {
            $events[] = [$start->copy()->addMinutes(random_int(10, 600)), fn (Carbon $at) => $this->welcome($user, $at, 50)];
        }

        // Os jogadores vão-se registando nos primeiros 50 dias
        $password = Hash::make('password');
        foreach (self::PLAYERS as [$name, $nickname]) {
            $at = $this->daytime($start->copy()->addDays(random_int(0, 50)));
            $events[] = [$at, fn (Carbon $at) => $this->join($name, $nickname, $password, $at)];
        }

        for ($i = 0; $i < 140; $i++) {
            $events[] = [$this->randomTime($start->copy()->addDays(2), $now->copy()->subHours(6)), fn (Carbon $at) => $this->casualOrRanked($at)];
        }
        for ($i = 0; $i < 3; $i++) {
            $events[] = [$this->randomTime($start->copy()->addDays(10), $now->copy()->subDays(2)), fn (Carbon $at) => $this->interrupted($at)];
        }
        for ($i = 0; $i < 10; $i++) {
            $events[] = [$this->randomTime($start->copy()->addDays(20), $now->copy()->subDays(1)), fn (Carbon $at) => $this->withdrawal($at)];
        }
        for ($i = 0; $i < 6; $i++) {
            $events[] = [$this->randomTime($start->copy()->addDays(5), $now->copy()->subDays(1)), fn (Carbon $at) => $this->failedPurchase($at)];
        }
        for ($i = 0; $i < 3; $i++) {
            $events[] = [$this->randomTime($start->copy()->addDays(20), $now->copy()->subDays(1)), fn (Carbon $at) => $this->failedWithdrawal($at)];
        }
        for ($i = 0; $i < 30; $i++) {
            $events[] = [$this->randomTime($start->copy()->addDays(15), $now->copy()->subHours(12)), fn (Carbon $at) => $this->shopping($at)];
        }
        // Bloqueios: três definitivos e um de uma semana (todos antes do torneio aberto)
        for ($i = 0; $i < 3; $i++) {
            $events[] = [$this->randomTime($start->copy()->addDays(40), $now->copy()->subDays(5)), fn (Carbon $at) => $this->block($at)];
        }
        $events[] = [$this->daytime($now->copy()->subDays(30)), fn (Carbon $at) => $this->block($at, suspension: true)];
        $events[] = [$this->daytime($now->copy()->subDays(23)), fn (Carbon $at) => $this->unblock($at)];
        // A conta de teste já comprou um pacote e duas músicas; o resto fica para comprar na apresentação
        $events[] = [$this->daytime($now->copy()->subDays(12)), fn (Carbon $at) => $this->testUserShopping($at)];

        $tournaments = [
            [70, 'Torneio Relâmpago', 'Quatro jogadores, partidas rápidas de 3 minutos.', 4, 10, 3, 2, 'Finished', 4],
            [55, 'Torneio de Outono', 'Torneio de oito jogadores a ritmo rápido.', 8, 20, 10, 5, 'Finished', 8],
            [32, 'Torneio de S. Martinho', 'Cancelado por falta de inscrições.', 8, 15, 5, 3, 'Cancelled', 3],
            [20, 'Taça de Leiria', 'O maior torneio do semestre: dezasseis jogadores, eliminação direta.', 16, 25, 10, 5, 'Finished', 16],
            [3, 'Torneio de Natal', 'Inscrições abertas! Começa assim que o quadro estiver completo.', 8, 20, 5, 3, 'Open', 4],
        ];
        foreach ($tournaments as $t) {
            $events[] = [$this->daytime($now->copy()->subDays($t[0])), fn (Carbon $at) => $this->tournament($at, ...array_slice($t, 1))];
        }

        usort($events, fn ($a, $b) => $a[0] <=> $b[0]);
        foreach ($events as [$at, $event]) {
            $event($at);
        }

        $this->demoBalance($now);

        Carbon::setTestNow();

        $this->command?->info(sprintf(
            'Dados de exemplo: %d jogadores, %d jogos, %d torneios.',
            User::where('type', 'P')->count(),
            Game::count(),
            Tournament::count(),
        ));
    }

    // ---------- Jogadores e carteira ----------

    private function join(string $name, string $nickname, string $password, Carbon $at): void
    {
        $this->travel($at);
        $user = User::create([
            'name' => $name,
            'nickname' => $nickname,
            'email' => Str::of(Str::ascii($name))->lower()->replace(' ', '.').'@example.com',
            'password' => $password,
            'type' => 'P',
        ]);

        $this->welcome($user, $at, random_int(1, 100));
    }

    // Jogador novo: fica disponível para jogar e faz logo a primeira compra
    private function welcome(User $user, Carbon $at, int $skill): void
    {
        $this->skill[$user->id] = $skill;
        $this->payment[$user->id] = $this->paymentMethod($user);
        $this->active->push($user);

        $this->purchase($user, [5, 10, 10, 20, 25][random_int(0, 4)], $at->copy()->addMinutes(random_int(2, 90)));
    }

    // Mesmas contas do WalletController: 1 € = 10 Coroas, menos a taxa da plataforma
    private function purchase(User $user, int $euros, Carbon $at): void
    {
        $this->travel($at);
        [$type, $reference] = $this->payment[$user->id];

        $this->wallet->credit($user, intdiv($euros * config('wallet.coins_per_euro') * (100 - config('wallet.fee_percent')), 100), [
            'type' => 'Purchase',
            'status' => 'Completed',
            'euros' => $euros,
            'fee_euros' => round($euros * config('wallet.fee_percent') / 100, 2),
            'payment_type' => $type,
            'payment_reference' => $reference,
        ]);
    }

    // Quem tem muitas Coroas às vezes levanta uma parte
    private function withdrawal(Carbon $at): void
    {
        $euros = [5, 10, 15][random_int(0, 2)];
        $coins = intdiv($euros * config('wallet.coins_per_euro') * (100 + config('wallet.fee_percent')) + 99, 100);

        $user = User::whereIn('id', $this->active->pluck('id'))
            ->where('coins_balance', '>=', $coins + 40)
            ->inRandomOrder()
            ->first();
        if (! $user) {
            return;
        }

        $this->travel($at);
        [$type, $reference] = $this->payment[$user->id];
        $this->wallet->debit($user, $coins, [
            'type' => 'Withdrawal',
            'status' => 'Completed',
            'euros' => $euros,
            'fee_euros' => round($euros * config('wallet.fee_percent') / 100, 2),
            'payment_type' => $type,
            'payment_reference' => $reference,
        ]);
    }

    // Compra recusada pelo gateway: fica registada como Failed e o saldo não muda
    private function failedPurchase(Carbon $at): void
    {
        $user = $this->active->random();
        $euros = [5, 10, 20][random_int(0, 2)];
        [$type, $reference] = $this->payment[$user->id];

        $this->travel($at);
        CoinTransaction::create([
            'user_id' => $user->id,
            'type' => 'Purchase',
            'status' => 'Failed',
            'coins' => intdiv($euros * config('wallet.coins_per_euro') * (100 - config('wallet.fee_percent')), 100),
            'euros' => $euros,
            'fee_euros' => round($euros * config('wallet.fee_percent') / 100, 2),
            'payment_type' => $type,
            'payment_reference' => $reference,
            'description' => 'O pagamento foi recusado pelo serviço de pagamentos.',
        ]);
    }

    // Levantamento recusado pelo gateway: o débito fica Failed e o saldo é reposto
    private function failedWithdrawal(Carbon $at): void
    {
        $euros = [5, 10][random_int(0, 1)];
        $coins = intdiv($euros * config('wallet.coins_per_euro') * (100 + config('wallet.fee_percent')) + 99, 100);

        $user = User::whereIn('id', $this->active->pluck('id'))
            ->where('coins_balance', '>=', $coins)
            ->inRandomOrder()
            ->first();
        if (! $user) {
            return;
        }

        $this->travel($at);
        [$type, $reference] = $this->payment[$user->id];
        $transaction = $this->wallet->debit($user, $coins, [
            'type' => 'Withdrawal',
            'status' => 'Pending',
            'euros' => $euros,
            'fee_euros' => round($euros * config('wallet.fee_percent') / 100, 2),
            'payment_type' => $type,
            'payment_reference' => $reference,
        ]);
        if ($transaction) {
            $this->wallet->cancel($transaction);
        }
    }

    // A conta de teste é a da apresentação: fica com um saldo alto
    private function demoBalance(Carbon $now): void
    {
        $missing = self::DEMO_BALANCE - $this->testUser->fresh()->coins_balance;
        if ($missing <= 0) {
            return;
        }

        $this->travel($now->copy()->subHour());
        $this->wallet->credit($this->testUser, $missing, ['type' => 'Bonus', 'description' => 'Conta de demonstração']);
    }

    // Antes de um jogo competitivo ou de um torneio, quem não tem saldo compra Coroas
    private function topUp(User $user, int $coins, Carbon $at): void
    {
        $balance = $user->fresh()->coins_balance;
        if ($balance >= $coins) {
            return;
        }

        $needed = (int) ceil(($coins - $balance) / 9);
        $this->purchase($user, max($needed, [5, 10, 10, 20][random_int(0, 3)]), $at->copy()->subMinutes(random_int(5, 60)));
    }

    // Referências no formato que o gateway aceita
    private function paymentMethod(User $user): array
    {
        $digits = fn (int $n) => implode('', array_map(fn () => random_int(0, 9), range(1, $n)));
        $type = self::PAYMENT_TYPES[random_int(0, count(self::PAYMENT_TYPES) - 1)];

        return [$type, match ($type) {
            'MBWAY' => '9'.random_int(1, 6).$digits(7),
            'PAYPAL' => $user->email,
            'IBAN' => 'PT'.'0035'.$digits(19),
            'MB' => $digits(5).'-'.$digits(9),
            'VISA' => '4'.$digits(15),
        }];
    }

    // ---------- Loja e moderação ----------

    // Um jogador compra um artigo que ainda não tem; às vezes um pacote
    private function shopping(Carbon $at): void
    {
        $user = $this->active->reject(fn (User $u) => $u->id === $this->testUser->id)->random()->fresh();
        $owned = $this->shop->owned($user);
        $this->travel($at);

        try {
            if (random_int(1, 4) === 1) {
                $bundle = collect($this->shop->catalog($user)['bundles'])
                    ->filter(fn (array $b) => count($b['missing']) >= 2 && $b['price'] <= $user->coins_balance)
                    ->shuffle()
                    ->first();
                if ($bundle) {
                    $this->shop->buyBundle($user, $bundle['id']);

                    return;
                }
            }

            $item = collect($this->shop->items())
                ->filter(fn (array $item, string $id) => $item['price'] > 0 && $item['price'] <= $user->coins_balance && ! in_array($id, $owned, true))
                ->keys()
                ->shuffle()
                ->first();
            if ($item) {
                $this->shop->buyItem($user, $item);
            }
        } catch (HttpException) {
            // Já tem o artigo ou o saldo não chega: fica sem comprar
        }
    }

    private function testUserShopping(Carbon $at): void
    {
        $this->topUp($this->testUser, 400, $at);
        $this->travel($at);
        $this->shop->buyBundle($this->testUser->fresh(), 'azulejo');

        $this->travel($at->copy()->addMinutes(random_int(2, 10)));
        $this->shop->buyItem($this->testUser->fresh(), 'song:gaivota');
        $this->shop->buyItem($this->testUser->fresh(), 'song:verdes-anos');
    }

    // ---------- Administração ----------

    // O administrador bloqueia um jogador de exemplo (nunca as contas de teste); deixa de jogar
    private function block(Carbon $at, bool $suspension = false): void
    {
        $user = $this->active
            ->reject(fn (User $u) => in_array($u->email, array_column(DatabaseSeeder::ACCOUNTS, 0)))
            ->random()
            ->fresh();
        $this->active = $this->active->reject(fn (User $u) => $u->id === $user->id)->values();

        $this->travel($at);
        $user->update(['blocked' => true]);
        $reason = $suspension ? 'Insultos no chat: suspenso por uma semana.' : self::BLOCK_REASONS[random_int(0, 2)];
        AdminLog::record($this->admin, 'block', $user, $reason);

        if ($suspension) {
            $this->suspended = $user;
        }
    }

    // Fim da suspensão: volta a jogar
    private function unblock(Carbon $at): void
    {
        if (! $this->suspended) {
            return;
        }

        $this->travel($at);
        $this->suspended->update(['blocked' => false]);
        AdminLog::record($this->admin, 'unblock', $this->suspended, 'Fim da suspensão de uma semana.');
        $this->active->push($this->suspended);
        $this->suspended = null;
    }

    // ---------- Jogos ----------

    private function casualOrRanked(Carbon $at): void
    {
        if ($this->active->count() < 2) {
            return;
        }

        // Duas em cada cinco partidas são da conta de teste, para o histórico dela ter jogos
        $first = random_int(1, 5) <= 2 ? $this->testUser : $this->active->random();
        $second = $this->active->reject(fn (User $u) => $u->id === $first->id)->random();
        [$white, $black] = random_int(0, 1) ? [$first, $second] : [$second, $first];

        $ranked = random_int(1, 100) <= 55;
        // Os competitivos têm sempre relógio
        $timeControl = self::TIME_CONTROLS[random_int(0, $ranked ? 2 : 3)];

        if ($ranked) {
            $this->topUp($white, config('games.ranked_entry_fee'), $at);
            $this->topUp($black, config('games.ranked_entry_fee'), $at);
        }

        $this->play($at, $white, $black, $ranked ? 'Ranked' : 'Casual', $timeControl);
    }

    // Jogo competitivo perdido num reinício do servidor WS: as inscrições são devolvidas
    private function interrupted(Carbon $at): void
    {
        [$white, $black] = $this->active->random(2)->all();
        $this->topUp($white, config('games.ranked_entry_fee'), $at);
        $this->topUp($black, config('games.ranked_entry_fee'), $at);

        $began = $this->travel($at);
        $game = $this->games->start($this->gameData('Ranked', $white, $black, self::TIME_CONTROLS[1], $began));

        $this->travel($began->copy()->addMinutes(random_int(3, 15)));
        $this->games->interrupt($game);
    }

    private function play(Carbon $at, User $white, User $black, string $mode, ?array $timeControl, ?int $matchId = null): Game
    {
        $fixture = $this->fixtureFor($white, $black, $timeControl !== null);
        $moves = $fixture['moves'];
        $type = $this->rhythm($timeControl);

        $began = $this->travel($at);
        $game = $this->games->start($this->gameData($mode, $white, $black, $timeControl, $began, $matchId));

        $seconds = (int) round(count($moves) * self::SECONDS_PER_MOVE[$type] * random_int(70, 130) / 100);
        $ended = $this->travel($began->copy()->addSeconds($seconds));

        $winner = match ($fixture['winner']) {
            'w' => $white,
            'b' => $black,
            default => null,
        };
        $loser = $winner ? ($winner->id === $white->id ? $black : $white) : null;

        return $this->games->finish($game, [
            'is_draw' => $winner === null,
            'winner_user_id' => $winner?->id,
            'loser_user_id' => $loser?->id,
            'end_reason' => $fixture['end_reason'],
            'ended_at' => $ended,
            'total_time' => $began->diffInSeconds($ended),
            'player1_captures' => $fixture['player1_captures'],
            'player2_captures' => $fixture['player2_captures'],
            'total_moves' => count($moves),
            'moves_notation' => $moves,
        ]);
    }

    // Os mesmos campos que o servidor WS envia quando um jogo começa
    private function gameData(string $mode, User $white, User $black, ?array $timeControl, Carbon $began, ?int $matchId = null): array
    {
        return [
            'mode' => $mode,
            'tournament_match_id' => $matchId,
            'type' => $this->rhythm($timeControl),
            'opening_type' => 'Free',
            'player1_user_id' => $white->id,
            'player2_user_id' => $black->id,
            'began_at' => $began,
            'custom' => ['time_control' => $timeControl],
        ];
    }

    // Escolhe um jogo do ficheiro: empate em 15% dos casos; senão o mais forte ganha 70% das vezes
    private function fixtureFor(User $white, User $black, bool $hasClock): array
    {
        $winner = null;
        if (random_int(1, 100) > 15) {
            $whiteIsStronger = $this->skill[$white->id] >= $this->skill[$black->id];
            $favouriteWins = random_int(1, 100) <= 70;
            $winner = $whiteIsStronger === $favouriteWins ? 'w' : 'b';
        }

        // Derrotas por tempo só em jogos com relógio
        $fits = fn (array $f) => $f['winner'] === $winner && ($hasClock || $f['end_reason'] !== 'Timeout');

        foreach ($this->fixtures as $i => $fixture) {
            if (! isset($this->used[$i]) && $fits($fixture)) {
                $this->used[$i] = true;

                return $fixture;
            }
        }

        // Já se usaram todos os jogos com este resultado: repete um
        return collect($this->fixtures)->filter($fits)->random();
    }

    // Igual ao rhythmOf do servidor WS (websockets/game/persist.js)
    private function rhythm(?array $timeControl): string
    {
        if (! $timeControl) {
            return 'Classic';
        }
        $effectiveMs = $timeControl['base'] + 30 * $timeControl['increment'];

        return match (true) {
            $effectiveMs < 7.5 * 60 * 1000 => 'Blitz',
            $effectiveMs < 15 * 60 * 1000 => 'Rapid',
            default => 'Classic',
        };
    }

    // ---------- Torneios ----------

    private function tournament(Carbon $at, string $name, string $description, int $size, int $fee, int $baseMinutes, int $increment, string $status, int $registered): void
    {
        $this->travel($at);
        $tournament = Tournament::create([
            'name' => $name,
            'description' => $description,
            'entry_fee' => $fee,
            'max_players' => $size,
            'time_base_seconds' => $baseMinutes * 60,
            'time_increment_seconds' => $increment,
            'created_by' => $this->admin->id,
        ]);

        // A conta de teste joga os torneios terminados; o aberto fica livre para ela se inscrever
        $others = $this->active->reject(fn (User $u) => $u->id === $this->testUser->id)->shuffle();
        $entrants = ($status === 'Finished' ? $others->prepend($this->testUser) : $others)->take($registered);

        $time = $at->copy();
        foreach ($entrants as $user) {
            $time->addMinutes(random_int(20, 240));
            $this->topUp($user, $fee, $time);
            $this->travel($time);
            // Com o quadro completo, o torneio começa sozinho
            $this->tournaments->register($tournament->fresh(), $user);
        }

        if ($status === 'Cancelled') {
            $this->travel($time->addHours(random_int(2, 6)));
            $this->tournaments->cancel($tournament->fresh());

            return;
        }

        if ($status !== 'Finished') {
            return;
        }

        $timeControl = ['base' => $baseMinutes * 60000, 'increment' => $increment * 1000];
        $time->addMinutes(30);

        // Joga os encontros por ordem, ronda a ronda (um empate repete o encontro com as cores trocadas)
        while ($match = TournamentMatch::where('tournament_id', $tournament->id)->where('status', 'Ready')->orderBy('round')->orderBy('position')->first()) {
            $white = User::findOrFail($match->player1_user_id);
            $black = User::findOrFail($match->player2_user_id);

            $game = $this->play($time, $white, $black, 'Tournament', $timeControl, $match->id);
            $time = $game->ended_at->copy()->addMinutes(random_int(5, 20));
        }
    }

    // ---------- Relógio ----------

    // Avança o relógio do Laravel (now()) sem nunca voltar atrás, para os ids e as datas ficarem pela mesma ordem
    private function travel(Carbon $to): Carbon
    {
        $this->clock = $to->greaterThan($this->clock)
            ? $to->copy()
            : $this->clock->copy()->addSeconds(random_int(30, 300));
        Carbon::setTestNow($this->clock);

        return $this->clock->copy();
    }

    private function randomTime(Carbon $from, Carbon $to): Carbon
    {
        $at = $this->daytime($from->copy()->addDays(random_int(0, (int) $from->diffInDays($to))));

        return $at->greaterThan($to) ? $to->copy() : $at;
    }

    // Os jogadores jogam entre as 9h e a meia-noite
    private function daytime(Carbon $day): Carbon
    {
        return $day->setTime(random_int(9, 23), random_int(0, 59));
    }
}
