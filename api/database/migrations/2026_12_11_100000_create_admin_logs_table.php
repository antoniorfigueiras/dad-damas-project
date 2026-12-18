<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Registo de todas as ações dos administradores (quem fez o quê, a quem, porquê e quando)
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_logs', function (Blueprint $table) {
            $table->id();

            // Administrador que fez a ação
            $table->foreignId('admin_user_id')->constrained('users');

            // Ação: block, unblock, delete_user, create_admin (e, no ponto 18, update_settings)
            $table->string('action', 40);

            // Utilizador afetado (nulo em ações que não são sobre um utilizador)
            $table->foreignId('target_user_id')->nullable()->constrained('users');

            // Motivo escrito pelo administrador
            $table->text('reason')->nullable();

            // Pormenores da ação (ex.: saldo perdido ao apagar, valores antes/depois)
            $table->json('data')->nullable();

            $table->timestamps();

            $table->index('action');
            $table->index(['target_user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_logs');
    }
};
