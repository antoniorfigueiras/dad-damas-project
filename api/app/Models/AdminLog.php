<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// Uma linha por ação de um administrador (rasto de auditoria)
#[Fillable(['admin_user_id', 'action', 'target_user_id', 'reason', 'data'])]
class AdminLog extends Model
{
    protected function casts(): array
    {
        return ['data' => 'array'];
    }

    // Grava uma ação; usado por todos os controllers de administração
    public static function record(User $admin, string $action, ?User $target = null, ?string $reason = null, array $data = []): self
    {
        return self::create([
            'admin_user_id' => $admin->id,
            'action' => $action,
            'target_user_id' => $target?->id,
            'reason' => $reason,
            'data' => $data ?: null,
        ]);
    }

    // withTrashed: o registo continua a mostrar quem era, mesmo depois de a conta ser apagada
    public function admin(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admin_user_id')->withTrashed();
    }

    public function target(): BelongsTo
    {
        return $this->belongsTo(User::class, 'target_user_id')->withTrashed();
    }
}
