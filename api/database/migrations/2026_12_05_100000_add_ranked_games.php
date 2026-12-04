<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Rating Elo; só muda em jogos competitivos e de torneio
            $table->unsignedInteger('rating')->default(1200);
        });

        Schema::table('games', function (Blueprint $table) {
            $table->enum('mode', ['Casual', 'Ranked', 'Tournament'])->default('Casual');

            // Inscrição paga por cada jogador (0 nos jogos casuais)
            $table->unsignedInteger('entry_fee')->default(0);

            // Variação do rating de cada jogador no fim do jogo
            $table->integer('player1_rating_change')->nullable();
            $table->integer('player2_rating_change')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('games', function (Blueprint $table) {
            $table->dropColumn(['mode', 'entry_fee', 'player1_rating_change', 'player2_rating_change']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('rating');
        });
    }
};
