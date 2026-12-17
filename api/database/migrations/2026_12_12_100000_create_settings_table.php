<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Ponto 18 — configuração do sistema e de negócio
return new class extends Migration
{
    public function up(): void
    {
        // Só guarda o que o administrador mudou; o resto vem dos valores por omissão (config/)
        Schema::create('settings', function (Blueprint $table) {
            $table->string('key', 50)->primary();
            $table->json('value');
            $table->foreignId('updated_by')->nullable()->constrained('users');
            $table->timestamps();
        });

        // Regras gravadas no momento da criação: mudar as definições não mexe em jogos/torneios já começados
        Schema::table('games', function (Blueprint $table) {
            $table->unsignedTinyInteger('platform_fee_percent')->nullable();
        });

        Schema::table('tournaments', function (Blueprint $table) {
            $table->json('prize_rules')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('tournaments', fn (Blueprint $table) => $table->dropColumn('prize_rules'));
        Schema::table('games', fn (Blueprint $table) => $table->dropColumn('platform_fee_percent'));
        Schema::dropIfExists('settings');
    }
};
