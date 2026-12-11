// Testes do endpoint interno API → WS (desligar um utilizador bloqueado; enviar definições a todos)
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WS_API_TOKEN = "segredo-teste";
const { createInternalHandler } = await import("./internal.js");

// Socket.IO falso: guarda o que foi pedido
function fakeIo(socketCount) {
  const calls = { emitted: [], disconnected: [] };
  const io = {
    in: (room) => ({
      fetchSockets: async () => Array(socketCount).fill({}),
      disconnectSockets: () => calls.disconnected.push(room),
    }),
    to: (room) => ({ emit: (event, data) => calls.emitted.push({ room, event, data }) }),
    emit: (event, data) => calls.emitted.push({ room: "*", event, data }),
  };
  return { io, calls };
}

// Pedido HTTP falso
function call(handler, { method = "POST", url, token, body = {} }) {
  return new Promise((resolve) => {
    const listeners = {};
    const req = {
      method,
      url,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      on: (event, fn) => (listeners[event] = fn),
      destroy: () => {},
    };
    const res = {
      writeHead(status) { this.status = status; },
      end(data) { resolve({ status: this.status, body: JSON.parse(data) }); },
    };
    handler(req, res);
    listeners.data?.(JSON.stringify(body));
    listeners.end?.();
  });
}

test("sem o token de serviço não desliga ninguém", async () => {
  const { io, calls } = fakeIo(2);
  const res = await call(createInternalHandler(() => io), { url: "/internal/users/7/disconnect", token: "errado" });
  assert.equal(res.status, 401);
  assert.equal(calls.disconnected.length, 0);
});

test("com o token avisa e desliga todos os sockets do utilizador", async () => {
  const { io, calls } = fakeIo(2);
  const res = await call(createInternalHandler(() => io), {
    url: "/internal/users/7/disconnect", token: "segredo-teste", body: { reason: "blocked" },
  });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true, disconnected: 2 });
  assert.deepEqual(calls.disconnected, ["user:7"]);
  assert.equal(calls.emitted[0].event, "account-blocked");
});

test("outros caminhos dão 404", async () => {
  const { io } = fakeIo(0);
  const res = await call(createInternalHandler(() => io), { method: "GET", url: "/qualquer", token: "segredo-teste" });
  assert.equal(res.status, 404);
});

test("as definições novas são enviadas a todos os clientes (ponto 18)", async () => {
  const { io, calls } = fakeIo(0);
  const res = await call(createInternalHandler(() => io), {
    url: "/internal/settings", token: "segredo-teste", body: { maintenance: true, announcement: "Manutenção às 22h" },
  });
  assert.equal(res.status, 200);
  assert.deepEqual(calls.emitted, [
    { room: "*", event: "settings:updated", data: { maintenance: true, announcement: "Manutenção às 22h" } },
  ]);
});

test("enviar definições também exige o token de serviço", async () => {
  const { io, calls } = fakeIo(0);
  const res = await call(createInternalHandler(() => io), { url: "/internal/settings", token: "errado" });
  assert.equal(res.status, 401);
  assert.equal(calls.emitted.length, 0);
});

test("as métricas \"agora\" exigem o token e respondem a GET (ponto 19)", async () => {
  const { io } = fakeIo(0);
  io.engine = { clientsCount: 3 };
  const handler = createInternalHandler(() => io);
  assert.equal((await call(handler, { method: "GET", url: "/internal/stats", token: "errado" })).status, 401);

  const res = await call(handler, { method: "GET", url: "/internal/stats", token: "segredo-teste" });
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.sockets, 3);
  assert.equal(typeof res.body.games_playing, "number");
});
