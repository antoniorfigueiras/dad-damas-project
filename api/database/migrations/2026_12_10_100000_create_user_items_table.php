<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Novo tipo de transação: compras na loja
        Schema::table('coin_transactions', function (Blueprint $table) {
            $table->enum('type', ['Purchase', 'Withdrawal', 'EntryFee', 'Prize', 'Refund', 'Bonus', 'Shop'])->change();
        });

        // O que cada jogador comprou na loja (ex.: board:azulejo, pieces:bolas, song:gaivota)
        Schema::create('user_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users');
            $table->string('item', 40);
            $table->foreignId('coin_transaction_id')->nullable()->constrained('coin_transactions');
            $table->timestamps();

            $table->unique(['user_id', 'item']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_items');

        Schema::table('coin_transactions', function (Blueprint $table) {
            $table->enum('type', ['Purchase', 'Withdrawal', 'EntryFee', 'Prize', 'Refund', 'Bonus'])->change();
        });
    }
};
