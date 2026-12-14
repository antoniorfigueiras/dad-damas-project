<?php

return [
    // Nome da moeda virtual e taxa de câmbio (1 € = 10 Coroas)
    'currency' => 'Coroas',
    'coins_per_euro' => 10,

    // Taxa da plataforma sobre compras e levantamentos (%)
    'fee_percent' => 10,

    // Limites do gateway de pagamentos (valores inteiros em euros)
    'min_euros' => 1,
    'max_euros' => 99,

    'gateway_url' => env('PAYMENTS_API_URL', 'https://dad-payments-api.vercel.app'),
];
