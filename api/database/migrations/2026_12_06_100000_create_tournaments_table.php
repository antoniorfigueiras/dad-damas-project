<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tournaments', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80);
            $table->text('description')->nullable();

            // Inscrição em Coroas e número máximo de jogadores (quadro de eliminação direta)
            $table->unsignedInteger('entry_fee')->default(0);
            $table->unsignedTinyInteger('max_players');

            // Ritmo dos jogos do torneio
            $table->unsignedInteger('time_base_seconds');
            $table->unsignedInteger('time_increment_seconds')->default(0);

            $table->enum('status', ['Open', 'Running', 'Finished', 'Cancelled'])->default('Open');
            $table->unsignedTinyInteger('players_count')->default(0);
            $table->unsignedTinyInteger('rounds')->nullable();

            $table->foreignId('winner_user_id')->nullable()->constrained('users');
            $table->foreignId('created_by')->constrained('users');

            $table->dateTime('started_at')->nullable();
            $table->dateTime('ended_at')->nullable();
            $table->timestamps();
        });

        Schema::create('tournament_players', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tournament_id')->constrained('tournaments')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users');

            // Ronda em que foi eliminado e classificação final (1 campeão, 2 finalista, 3 semifinalistas)
            $table->unsignedTinyInteger('eliminated_round')->nullable();
            $table->unsignedTinyInteger('final_position')->nullable();
            $table->unsignedInteger('prize_coins')->default(0);
            $table->timestamps();

            $table->unique(['tournament_id', 'user_id']);
        });

        Schema::create('tournament_matches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tournament_id')->constrained('tournaments')->cascadeOnDelete();

            // Ronda (1 = primeira) e posição no quadro; o vencedor passa para (ronda + 1, posição / 2)
            $table->unsignedTinyInteger('round');
            $table->unsignedTinyInteger('position');

            // player1 joga com as brancas
            $table->foreignId('player1_user_id')->nullable()->constrained('users');
            $table->foreignId('player2_user_id')->nullable()->constrained('users');
            $table->foreignId('winner_user_id')->nullable()->constrained('users');

            // Jogo em curso ou último jogo deste encontro
            $table->foreignId('game_id')->nullable()->constrained('games');
            $table->unsignedTinyInteger('replays')->default(0);

            // Pending: à espera dos jogadores; Ready: pode ser jogado; Playing: jogo a decorrer
            $table->enum('status', ['Pending', 'Ready', 'Playing', 'Finished'])->default('Pending');
            $table->timestamps();

            $table->unique(['tournament_id', 'round', 'position']);
        });

        Schema::table('games', function (Blueprint $table) {
            $table->foreignId('tournament_match_id')->nullable()->constrained('tournament_matches');
        });

        Schema::table('coin_transactions', function (Blueprint $table) {
            $table->foreignId('tournament_id')->nullable()->constrained('tournaments');
        });
    }

    public function down(): void
    {
        Schema::table('coin_transactions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('tournament_id');
        });

        Schema::table('games', function (Blueprint $table) {
            $table->dropConstrainedForeignId('tournament_match_id');
        });

        Schema::dropIfExists('tournament_matches');
        Schema::dropIfExists('tournament_players');
        Schema::dropIfExists('tournaments');
    }
};
