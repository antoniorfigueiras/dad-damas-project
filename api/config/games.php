<?php

return [
    // Rating Elo (todos começam com 1200, ver migration add_ranked_games)
    'elo_k' => 32,
    'min_rating' => 100,

    // Jogos competitivos: inscrição por jogador; o vencedor leva o pote menos a taxa da plataforma
    'ranked_entry_fee' => 10,
    'ranked_platform_fee_percent' => 10,
];
