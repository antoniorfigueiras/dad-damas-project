// =============================================================================
// Pedidos HTTP internos ao servidor WebSocket (sentido API → WS).
//
// Até aqui só o servidor WS chamava a API. Para expulsar um utilizador bloqueado
// na hora, a API precisa de avisar o WS, porque é o WS que tem as ligações abertas.
// Protegido pelo mesmo segredo de serviço (WS_API_TOKEN), que nunca vai para o browser.
//
//   POST /internal/users/{id}/disconnect   { reason: 'blocked' | 'deleted' }   (ponto 17)
//   POST /internal/settings                definições públicas novas → todos  (ponto 18)
//   GET  /internal/stats                   métricas "agora" para o painel     (ponto 19)
// =============================================================================
import { timingSafeEqual } from "node:crypto";
import { userRoom } from "./events/connection.js";
import { currentStats } from "./stats.js";

const SERVICE_TOKEN = process.env.WS_API_TOKEN;
const DISCONNECT_PATH = /^\/internal\/users\/(\d+)\/disconnect$/;
const SETTINGS_PATH = "/internal/settings";
const STATS_PATH = "/internal/stats";

// Compara o token em tempo constante (não dá pistas por quanto tempo demora a falhar)
function isServiceToken(header) {
  if (!SERVICE_TOKEN || typeof header !== "string" || !header.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice(7));
  const expected = Buffer.from(SERVICE_TOKEN);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

// Lê o corpo JSON do pedido (pequeno; ignora se vier mal formado)
function readJson(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 10_000) req.destroy(); // proteção: corpos enormes não são aceites
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

// Cria o "handler" HTTP; o Socket.IO trata sozinho dos pedidos em /socket.io/,
// todos os outros pedidos chegam aqui.
export function createInternalHandler(getIo) {
  return async (req, res) => {
    const url = req.url ? req.url.split("?")[0] : "";
    const path = req.method === "POST" ? url : null;
    const match = path?.match(DISCONNECT_PATH);
    const isStats = req.method === "GET" && url === STATS_PATH;
    if (!match && path !== SETTINGS_PATH && !isStats) return sendJson(res, 404, { ok: false, error: "Not found" });
    if (!isServiceToken(req.headers.authorization)) return sendJson(res, 401, { ok: false, error: "Não autorizado." });

    // Ponto 19: a API pede as métricas "agora" (jogos a decorrer, ligados…), que só existem aqui
    if (isStats) return sendJson(res, 200, { ok: true, ...currentStats(getIo()) });

    // Ponto 18: o administrador mudou as definições (aviso global, manutenção…) → avisa todos os ligados
    if (path === SETTINGS_PATH) {
      const settings = await readJson(req);
      getIo().emit("settings:updated", settings);
      console.log("[interno] definições atualizadas enviadas a todos os clientes");
      return sendJson(res, 200, { ok: true });
    }

    const userId = Number(match[1]);
    const { reason } = await readJson(req);
    const io = getIo();

    // Todos os sockets (todas as abas) do utilizador estão na sala user:<id>
    const sockets = await io.in(userRoom(userId)).fetchSockets();

    // 1) Avisa o browser (para terminar a sessão e mostrar a mensagem)
    io.to(userRoom(userId)).emit("account-blocked", { reason: reason === "deleted" ? "deleted" : "blocked" });

    // 2) Desliga-os. Se estava a jogar, a regra de desconexão já existente dá 60 s e depois derrota por abandono
    io.in(userRoom(userId)).disconnectSockets(true);

    console.log(`[interno] utilizador ${userId} desligado (${reason ?? "blocked"}): ${sockets.length} socket(s)`);
    return sendJson(res, 200, { ok: true, disconnected: sockets.length });
  };
}
