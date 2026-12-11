<?php

namespace App\Http\Controllers;

use App\Services\Settings;

class SettingsController extends Controller
{
    // Regras de negócio públicas (moeda, taxas, inscrições) e estado do sistema (ponto 18)
    public function show(Settings $settings)
    {
        return response()->json($settings->public());
    }
}
