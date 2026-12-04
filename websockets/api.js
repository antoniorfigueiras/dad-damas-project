// Pedidos do servidor WebSocket à API Laravel.
//   API_URL       http://laravel-app no cluster (serviço interno), http://localhost:8000 localmente
//   WS_API_TOKEN  segredo partilhado com o Laravel, para os endpoints /api/ws/*

export const API_URL = process.env.API_URL || "http://localhost:8000";
const SERVICE_TOKEN = process.env.WS_API_TOKEN;

export const hasServiceToken = () => Boolean(SERVICE_TOKEN);

// Devolve { ok, status, data } e nunca lança exceção
export async function apiRequest(path, { method = "GET", body, token = SERVICE_TOKEN } = {}) {
  try {
    const res = await fetch(`${API_URL}/api${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    console.error(`[api] ${method} ${path} falhou:`, err.message);
    return { ok: false, status: 0, data: null };
  }
}
