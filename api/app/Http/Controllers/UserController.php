<?php

namespace App\Http\Controllers;

use App\Models\Game;
use App\Models\TournamentPlayer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function me(Request $request)
    {
        return response()->json($request->user());
    }

    public function update(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'nickname' => [
                'sometimes',
                'required',
                'string',
                'max:20',
                Rule::unique('users', 'nickname')->ignore($user->id),
            ],
            'email' => [
                'sometimes',
                'required',
                'email',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            // Para mudar a password é preciso a atual
            'current_password' => 'required_with:password|current_password:sanctum',
            'password' => 'sometimes|required|string|min:6|confirmed',
        ], [
            'email.unique' => 'Já existe uma conta com este email.',
            'email.email' => 'O email não é válido.',
            'nickname.unique' => 'Este nickname já está a ser usado.',
            'nickname.max' => 'O nickname tem no máximo 20 caracteres.',
            'current_password.required_with' => 'Indica a password atual.',
            'current_password.current_password' => 'A password atual está errada.',
            'password.min' => 'A password tem de ter pelo menos 6 caracteres.',
            'password.confirmed' => 'As passwords não coincidem.',
        ]);

        unset($data['current_password']);
        $user->update($data);

        return response()->json($user->fresh());
    }

    // Foto de perfil: fica no disco public (storage/app/public/photos), como no Lab06
    public function updatePhoto(Request $request)
    {
        $request->validate([
            'photo' => 'required|image|mimes:jpeg,png,jpg,gif|max:2048',
        ], [
            'photo.image' => 'O ficheiro tem de ser uma imagem.',
            'photo.mimes' => 'A foto tem de ser JPG, PNG ou GIF.',
            'photo.max' => 'A foto tem no máximo 2 MB.',
        ]);

        $user = $request->user();
        $path = $request->file('photo')->store('photos', 'public');

        $this->deletePhotoFile($user->photo_avatar_filename);
        $user->update(['photo_avatar_filename' => basename($path)]);

        return response()->json($user->fresh());
    }

    public function deletePhoto(Request $request)
    {
        $user = $request->user();

        $this->deletePhotoFile($user->photo_avatar_filename);
        $user->update(['photo_avatar_filename' => null]);

        return response()->json($user->fresh());
    }

    public function destroy(Request $request)
    {
        $request->validate([
            'password' => 'required|string',
        ]);

        $user = $request->user();

        if ($user->isAdmin()) {
            return response()->json(['message' => 'Os administradores não podem apagar a própria conta.'], 403);
        }

        if (! Hash::check($request->password, $user->password)) {
            return response()->json(['message' => 'Palavra-passe inválida.'], 422);
        }

        $playing = Game::where('status', 'Playing')
            ->where(fn ($q) => $q->where('player1_user_id', $user->id)->orWhere('player2_user_id', $user->id))
            ->exists();
        if ($playing) {
            return response()->json(['message' => 'Não podes apagar a conta durante um jogo. Acaba-o primeiro.'], 422);
        }

        // Inscrito num torneio por começar, ou ainda em prova num torneio a decorrer
        $inTournament = TournamentPlayer::where('user_id', $user->id)
            ->whereNull('eliminated_round')
            ->whereHas('tournament', fn ($q) => $q->whereIn('status', ['Open', 'Running']))
            ->exists();
        if ($inTournament) {
            return response()->json(['message' => 'Não podes apagar a conta enquanto estás num torneio. Sai do torneio ou espera que acabe.'], 422);
        }

        $this->deletePhotoFile($user->photo_avatar_filename);
        $user->update(['photo_avatar_filename' => null]);
        $user->tokens()->delete();
        $user->delete();

        return response()->json(['message' => 'Conta eliminada com sucesso.']);
    }

    private function deletePhotoFile(?string $filename): void
    {
        if ($filename) {
            Storage::disk('public')->delete('photos/'.$filename);
        }
    }
}
