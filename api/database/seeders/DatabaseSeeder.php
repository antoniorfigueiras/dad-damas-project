<?php

namespace Database\Seeders;

use App\Models\Game;
use App\Models\User;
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

        if (Game::exists()) {
            $this->command?->warn('A base de dados já tem jogos: só foram criadas as contas de teste que faltavam.');

            return;
        }

        $this->call(DemoDataSeeder::class);
    }
}
