<?php

return [
    // Rating Elo (todos começam com 1200, ver migration add_ranked_games)
    'elo_k' => 32,
    'min_rating' => 100,

    // Jogos competitivos: inscrição por jogador; o vencedor leva o pote menos a taxa da plataforma
    'ranked_entry_fee' => 10,
    'ranked_platform_fee_percent' => 10,

    // Torneios: a plataforma fica com a taxa e o resto do pote é repartido no fim.
    // O finalista e cada semifinalista vencido recebem a sua parte; o campeão fica com o restante.
    'tournament_platform_fee_percent' => 10,
    'tournament_finalist_percent' => 30,
    'tournament_semifinalist_percent' => 10,
    'tournament_sizes' => [4, 8, 16],

    // Contas de teste: no jogo têm botões para acabar logo com vitória, derrota ou empate
    // (só contra outra conta de teste ou contra o bot; 4 contas chegam para um torneio)
    'test_accounts' => ['teste1@example.com', 'teste2@example.com', 'teste3@example.com', 'teste4@example.com'],
];
