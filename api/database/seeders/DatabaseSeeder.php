<?php

namespace Database\Seeders;

use App\Models\Game;
use App\Models\User;
use App\Services\Wallet;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    // Contas de teste (password "password"): só são criadas se ainda não existirem
    public const ACCOUNTS = [
        ['admin@example.com', 'Administrador', 'admin', 'A'],
        ['test@example.com', 'Utilizador Teste', 'teste', 'P'],
        ['second@example.com', 'Segundo Utilizador', 'segundo', 'P'],
        ['player1@example.com', 'Jogador Um', 'jogador1', 'P'],
        ['player2@example.com', 'Jogador Dois', 'jogador2', 'P'],
    ];

    // Contas para testar jogos e torneios depressa (config/games.php). Ficam fora dos dados de exemplo.
    public const TESTERS = [
        ['teste1@example.com', 'Conta de Teste 1', 'teste1'],
        ['teste2@example.com', 'Conta de Teste 2', 'teste2'],
        ['teste3@example.com', 'Conta de Teste 3', 'teste3'],
        ['teste4@example.com', 'Conta de Teste 4', 'teste4'],
    ];

    // Pode correr mais do que uma vez (por exemplo no cluster, para criar o administrador):
    // os dados de exemplo só entram numa base de dados que ainda não tem jogos
    public function run(): void
    {
        foreach (self::ACCOUNTS as [$email, $name, $nickname, $type]) {
            User::firstOrCreate(['email' => $email], [
                'name' => $name,
                'nickname' => $nickname,
                'password' => 'password',
                'type' => $type,
            ]);
        }

        // Começam com 1000 Coroas para os competitivos e os torneios
        foreach (self::TESTERS as [$email, $name, $nickname]) {
            $user = User::firstOrCreate(['email' => $email], [
                'name' => $name,
                'nickname' => $nickname,
                'password' => 'password',
                'type' => 'P',
            ]);
            if ($user->wasRecentlyCreated) {
                app(Wallet::class)->credit($user, 1000, ['type' => 'Bonus', 'description' => 'Conta de teste']);
            }
        }

        if (Game::exists()) {
            $this->command?->warn('A base de dados já tem jogos: só foram criadas as contas de teste que faltavam.');

            return;
        }

        $this->call(DemoDataSeeder::class);
    }
}
