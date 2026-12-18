<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use Illuminate\Http\Request;

// Registo de ações dos administradores (só leitura: um registo de auditoria nunca se altera)
class AdminLogController extends Controller
{
    public function index(Request $request)
    {
        $request->validate([
            'action' => 'nullable|string|max:40',
            'target_user_id' => 'nullable|integer',
        ]);

        $query = AdminLog::with(['admin:id,name,nickname', 'target:id,name,nickname,email'])->latest('id');

        if ($request->filled('action')) {
            $query->where('action', $request->action);
        }
        if ($request->filled('target_user_id')) {
            $query->where('target_user_id', $request->target_user_id);
        }

        return response()->json($query->paginate(20));
    }
}
