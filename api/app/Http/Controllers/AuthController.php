<?php

namespace App\Http\Controllers;

use App\Exceptions\MaintenanceException;
use App\Models\User;
use App\Services\Settings;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        // Ponto 18: o administrador pode fechar o registo de contas novas
        if (! app(Settings::class)->get('registration_open')) {
            throw new MaintenanceException('O registo de novas contas está fechado de momento.');
        }

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'nickname' => 'required|string|max:20|unique:users,nickname',
            'password' => 'required|string|min:6|confirmed',
        ], [
            'email.unique' => 'Já existe uma conta com este email.',
            'email.email' => 'O email não é válido.',
            'nickname.unique' => 'Este nickname já está a ser usado.',
            'nickname.max' => 'O nickname tem no máximo 20 caracteres.',
            'password.min' => 'A password tem de ter pelo menos 6 caracteres.',
            'password.confirmed' => 'As passwords não coincidem.',
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'nickname' => $data['nickname'],
            'password' => $data['password'],
            'type' => 'P',
        ]);

        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'user' => $user,
            'token' => $token,
        ], 201);
    }

    public function login(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        if (! Auth::attempt($request->only('email', 'password'))) {
            throw ValidationException::withMessages([
                'email' => ['As credenciais fornecidas estão incorretas.'],
            ]);
        }

        /** @var User $user */
        $user = Auth::user();

        if ($user->blocked) {
            Auth::logout();
            return response()->json([
                'message' => 'A conta encontra-se bloqueada.',
            ], 403);
        }

        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'user' => $user,
            'token' => $token,
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Sessão terminada com sucesso.',
        ]);
    }
}