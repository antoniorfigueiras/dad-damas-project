<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Saldo em Coroas (moeda virtual da plataforma)
            $table->unsignedInteger('coins_balance')->default(0);
        });

        Schema::create('coin_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users');

            // Purchase e Withdrawal passam pelo gateway; os restantes são internos
            $table->enum('type', ['Purchase', 'Withdrawal', 'EntryFee', 'Prize', 'Refund', 'Bonus']);
            $table->enum('status', ['Pending', 'Completed', 'Failed'])->default('Completed');

            // Coroas: positivo = crédito, negativo = débito
            $table->integer('coins');

            // Só para Purchase e Withdrawal
            $table->unsignedInteger('euros')->nullable();
            $table->decimal('fee_euros', 8, 2)->nullable();
            $table->enum('payment_type', ['MBWAY', 'PAYPAL', 'IBAN', 'MB', 'VISA'])->nullable();
            $table->string('payment_reference', 50)->nullable();

            $table->foreignId('game_id')->nullable()->constrained('games');
            $table->string('description')->nullable();

            $table->timestamps();

            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('coin_transactions');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('coins_balance');
        });
    }
};
