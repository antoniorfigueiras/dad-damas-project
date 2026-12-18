<?php

namespace App\Http\Controllers;

use App\Models\Tournament;
use App\Models\TournamentMatch;
use App\Models\User;
use App\Services\Settings;
use App\Services\TournamentService;
use Illuminate\Http\Request;

class TournamentController extends Controller
{
    public function __construct(private TournamentService $tournaments) {}

    // Público: os torneios e os seus jogos podem ser vistos por todos
    public function index()
    {
        $tournaments = Tournament::with('winner:id,name,nickname,rating')
            ->latest('id')
            ->limit(50)
            ->get()
            ->map(fn (Tournament $t) => [
                ...$this->summary($t),
                'winner' => $this->person($t->winner),
            ]);

        return response()->json($tournaments);
    }

    public function show(Tournament $tournament)
    {
        $tournament->load([
            'players.user:id,name,nickname,rating',
            'matches' => fn ($q) => $q->orderBy('round')->orderBy('position'),
            'matches.player1:id,name,nickname,rating',
            'matches.player2:id,name,nickname,rating',
            'matches.game:id,custom',
        ]);

        return response()->json([
            ...$this->summary($tournament),
            'players' => $tournament->players
                // Classificação: primeiro os premiados, depois quem foi mais longe
                ->sortBy(fn ($p) => [$p->final_position ?? 9, -($p->eliminated_round ?? 99)])
                ->values()
                ->map(fn ($p) => [
                    ...($this->person($p->user) ?? ['name' => '—', 'rating' => null]),
                    'id' => $p->user_id,
                    'eliminated_round' => $p->eliminated_round,
                    'final_position' => $p->final_position,
                    'prize_coins' => $p->prize_coins,
                ]),
            'matches' => $tournament->matches->map(fn (TournamentMatch $m) => [
                'id' => $m->id,
                'round' => $m->round,
                'position' => $m->position,
                'status' => $m->status,
                'replays' => $m->replays,
                'player1' => $this->person($m->player1),
                'player2' => $this->person($m->player2),
                'winner_user_id' => $m->winner_user_id,
                'game_id' => $m->game_id,
                // Para assistir ao jogo em curso no servidor WS
                'ws_game_id' => $m->status === 'Playing' ? ($m->game?->custom['ws_game_id'] ?? null) : null,
            ]),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:80',
            'description' => 'nullable|string|max:1000',
            'entry_fee' => 'required|integer|min:0|max:1000',
            'max_players' => 'required|integer|in:'.implode(',', app(Settings::class)->get('tournament_sizes')),
            'time_base_minutes' => 'required|integer|min:1|max:60',
            'time_increment_seconds' => 'required|integer|min:0|max:60',
        ]);

        $tournament = Tournament::create([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'entry_fee' => $data['entry_fee'],
            'max_players' => $data['max_players'],
            'time_base_seconds' => $data['time_base_minutes'] * 60,
            'time_increment_seconds' => $data['time_increment_seconds'],
            'created_by' => $request->user()->id,
            // Ponto 18: as percentagens em vigor ficam gravadas no torneio
            'prize_rules' => app(Settings::class)->tournamentRules(),
        ]);

        return response()->json($this->summary($tournament->fresh()), 201);
    }

    public function start(Tournament $tournament)
    {
        return response()->json($this->summary($this->tournaments->start($tournament)));
    }

    public function cancel(Tournament $tournament)
    {
        return response()->json($this->summary($this->tournaments->cancel($tournament)));
    }

    public function walkover(Request $request, TournamentMatch $match)
    {
        $data = $request->validate(['winner_user_id' => 'required|integer']);

        $this->tournaments->walkover($match, $data['winner_user_id']);

        return $this->show($match->tournament);
    }

    public function register(Request $request, Tournament $tournament)
    {
        $user = $request->user();

        if ($user->isAdmin()) {
            abort(403, 'Os administradores não participam em torneios.');
        }
        if ($user->blocked) {
            abort(403, 'A tua conta está bloqueada.');
        }

        return response()->json($this->summary($this->tournaments->register($tournament, $user)));
    }

    public function unregister(Request $request, Tournament $tournament)
    {
        return response()->json($this->summary($this->tournaments->unregister($tournament, $request->user())));
    }

    private function summary(Tournament $t): array
    {
        // Antes de começar, os prémios são calculados para o quadro completo
        $players = $t->status === 'Open' ? $t->max_players : $t->players_count;

        return [
            ...$t->only([
                'id', 'name', 'description', 'entry_fee', 'max_players', 'players_count', 'status', 'rounds',
                'time_base_seconds', 'time_increment_seconds', 'winner_user_id', 'started_at', 'ended_at', 'created_at',
            ]),
            'prizes' => TournamentService::prizes($t->entry_fee, $players, $t->prize_rules),
        ];
    }

    private function person(?User $user): ?array
    {
        return $user ? [
            'id' => $user->id,
            'name' => $user->nickname ?? $user->name,
            'rating' => $user->rating,
        ] : null;
    }
}
