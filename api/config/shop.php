<?php

// Loja: tabuleiros, peças e músicas, com o preço em Coroas.
// Os artigos a 0 vêm com todas as contas.
return [
    'items' => [
        'board:madeira' => ['name' => 'Tabuleiro Madeira', 'price' => 0],
        'board:cortica' => ['name' => 'Tabuleiro Cortiça', 'price' => 60],
        'board:tasca' => ['name' => 'Tabuleiro Tasca', 'price' => 80],
        'board:jardim' => ['name' => 'Tabuleiro Mesa de jardim', 'price' => 100],
        'board:relvado' => ['name' => 'Tabuleiro Relvado', 'price' => 120],
        'board:azulejo' => ['name' => 'Tabuleiro Azulejo', 'price' => 180],
        'board:calcada' => ['name' => 'Tabuleiro Calçada portuguesa', 'price' => 220],
        'board:marmore' => ['name' => 'Tabuleiro Mármore de Estremoz', 'price' => 250],

        'pieces:classicas' => ['name' => 'Peças Clássicas', 'price' => 0],
        'pieces:cortica' => ['name' => 'Peças Cortiça', 'price' => 40],
        'pieces:caricas' => ['name' => 'Peças Caricas', 'price' => 50],
        'pieces:petiscos' => ['name' => 'Peças Petiscos', 'price' => 60],
        'pieces:escudos' => ['name' => 'Peças Escudos', 'price' => 100],
        'pieces:bolas' => ['name' => 'Peças Bolas', 'price' => 120],
        'pieces:faianca' => ['name' => 'Peças Faiança', 'price' => 180],
        'pieces:barcelos' => ['name' => 'Peças Barcelos', 'price' => 200],

        'song:casa-portuguesa' => ['name' => 'Música Uma Casa Portuguesa', 'price' => 40],
        'song:maria-lisboa' => ['name' => 'Música Maria Lisboa', 'price' => 40],
        'song:verdes-anos' => ['name' => 'Música Verdes Anos', 'price' => 40],
        'song:lisboa-menina' => ['name' => 'Música Lisboa Menina e Moça', 'price' => 40],
        'song:cancao-do-mar' => ['name' => 'Música Canção do Mar', 'price' => 40],
        'song:gaivota' => ['name' => 'Música Gaivota', 'price' => 40],
        'song:estranha-forma' => ['name' => 'Música Estranha Forma de Vida', 'price' => 40],
        'song:povo-que-lavas' => ['name' => 'Música Povo que Lavas no Rio', 'price' => 40],
    ],

    // Pacotes: desconto em % sobre o que falta ao jogador, arredondado às 5 Coroas.
    // 'items' => '*' quer dizer todos os artigos pagos.
    'bundles' => [
        'cortica' => ['name' => 'Pacote Cortiça', 'items' => ['board:cortica', 'pieces:cortica'], 'discount' => 15],
        'tasca' => ['name' => 'Pacote Tasca', 'items' => ['board:tasca', 'pieces:petiscos'], 'discount' => 15],
        'jardim' => ['name' => 'Pacote Jardim', 'items' => ['board:jardim', 'pieces:caricas'], 'discount' => 15],
        'futebol' => ['name' => 'Pacote Futebol', 'items' => ['board:relvado', 'pieces:bolas'], 'discount' => 15],
        'calcada' => ['name' => 'Pacote Calçada', 'items' => ['board:calcada', 'pieces:escudos'], 'discount' => 15],
        'azulejo' => ['name' => 'Pacote Azulejo', 'items' => ['board:azulejo', 'pieces:faianca'], 'discount' => 15],
        'marmore' => ['name' => 'Pacote Mármore', 'items' => ['board:marmore', 'pieces:barcelos'], 'discount' => 15],
        'fado' => [
            'name' => 'Pacote Fado',
            'items' => [
                'song:casa-portuguesa', 'song:maria-lisboa', 'song:verdes-anos', 'song:lisboa-menina',
                'song:cancao-do-mar', 'song:gaivota', 'song:estranha-forma', 'song:povo-que-lavas',
            ],
            'discount' => 15,
        ],
        'tudo' => ['name' => 'Coleção completa', 'items' => '*', 'discount' => 25],
    ],
];
