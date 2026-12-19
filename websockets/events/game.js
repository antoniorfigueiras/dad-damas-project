// =============================================================================
// Eventos de jogo: lobby, criar / entrar / assistir, lances, relógio, empate,
// desistência, desconexões e bot.
//
// O servidor é autoritativo: os clientes apenas enviam intenções, cada lance é
// validado pelo motor de regras FPD e o relógio corre aqui.
// =============================================================================
import { getUser, getUsers, isOnline, isTester } from '../state/connection.js';
import { userRoom } from './connection.js';
import { createGame, getGame, allGames, gamesOfPlayer, scheduleCleanup, removeGame } from '../state/games.js';
import { initialState, play, applyMove, legalMoves, resign, timeout, forfeit, agreeDraw, canOfferDraw, opponent } from '../game/engine.js';
import { chooseMove } from '../game/bot.js';
import { pickOpening, applyOpening } from '../game/openings.js';
import { gameEnded, gameStarted, rankedCheck, tournamentMatch } from '../game/persist.js';

const LOBBY_ROOM = 'lobby';
const DISCONNECT_GRACE_MS = 60 * 1000;
const BOT_DELAY_MS = 600;
const DEFAULT_TIME = { base: 5 * 60 * 1000, increment: 3 * 1000 };
// Os bots do café, do nível 1 ao 4
const BOT_NAMES = ['Zé Aprendiz', 'D. Rosa', 'Sr. Fonseca', 'Mestre Albano'];
const MODES = ['casual', 'ranked', 'bot'];
const CHAT_MAX_LENGTH = 200;
const CHAT_INTERVAL_MS = 700; // no máximo uma mensagem a cada 0,7 s por ligação
const CHAT_KEEP = 50;

const ENGINE_ERRORS_PT = {
  'Game is already over': 'O jogo já terminou.',
  'Illegal move': 'Jogada ilegal.',
};

export const gameRoom = (id) => `game:${id}`;

function identity(socket) {
  const user = getUser(socket.id);
  if (user) return { key: `u:${user.id}`, id: user.id, name: user.name, guest: false, photo: user.photo_avatar_filename };
  const g = socket.data.guest;
  if (g) return { key: `g:${g.id}`, id: null, name: g.name, guest: true };
  return null;
}

const colorOf = (game, key) =>
  game.players.w?.key === key ? 'w' : game.players.b?.key === key ? 'b' : null;

function publicPlayer(p) {
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    guest: !!p.guest,
    bot: !!p.bot,
    botLevel: p.botLevel ?? null,
    // Foto de perfil (nome do ficheiro na API), para aparecer ao lado do tabuleiro
    photo_avatar_filename: p.photo ?? null,
    rating: p.rating ?? null,
    tester: !!p.id && isTester(p.id),
    connected: p.bot || p.sockets.size > 0,
    // Saiu a meio do jogo: hora (do servidor) em que perde por abandono
    leaveAt: p.leaveAt ?? null,
  };
}

function summary(game) {
  return {
    id: game.id,
    mode: game.mode,
    status: game.status,
    isPublic: game.isPublic,
    timeControl: game.timeControl,
    players: { w: publicPlayer(game.players.w), b: publicPlayer(game.players.b) },
    spectators: game.spectators.size,
    stakes: game.stakes ?? null,
    tournament: game.tournament ?? null,
    opening: game.opening ?? null,
    invited: game.invited ? { name: game.invited.name } : null,
    createdAt: game.createdAt,
  };
}

function view(game) {
  const s = game.state;
  return {
    ...summary(game),
    board: s.board,
    turn: s.turn,
    moveNumber: s.moveNumber,
    history: s.history,
    lastMove: s.lastMove ?? null,
    result: s.result,
    legalMoves: game.status === 'playing'
      ? legalMoves(s).map(({ from, to, path, captured, notation }) => ({ from, to, path, captured, notation }))
      : [],
    clocks: currentClocks(game),
    serverTime: Date.now(),
    startedAt: game.startedAt ?? null,
    drawOffer: game.drawOffer,
    canOfferDraw: game.status === 'playing' && canOfferDraw(s),
    ratingChange: game.ratingChange ?? null,
    replayId: game.saved ? game.apiGameId : null,
  };
}

let io = null;

function broadcastLobby() {
  const list = allGames()
    .filter((g) => g.status !== 'ended' && g.mode !== 'bot' && (g.isPublic || g.status === 'waiting'))
    // Um jogo de torneio à espera está reservado aos dois jogadores do encontro
    .filter((g) => !(g.tournament && g.status === 'waiting'))
    // Um convite (desforra ou desafio) só é para o convidado
    .filter((g) => !(g.invited && g.status === 'waiting'))
    .map(summary);
  io.to(LOBBY_ROOM).emit('game:lobby', list);
}

function broadcastState(game) {
  io.to(gameRoom(game.id)).emit('game:state', view(game));
}

function currentClocks(game) {
  if (!game.clocks) return null;
  const clocks = { ...game.clocks };
  if (game.status === 'playing') clocks[game.state.turn] -= Date.now() - game.turnStartedAt;
  return { w: Math.max(0, clocks.w), b: Math.max(0, clocks.b) };
}

function startTurnTimer(game) {
  clearTimeout(game.flagTimer);
  if (!game.clocks || game.status !== 'playing') return;
  const side = game.state.turn;
  game.flagTimer = setTimeout(() => {
    const left = currentClocks(game)[side];
    if (left <= 0) finish(game, timeout(game.state, side));
    else startTurnTimer(game);
  }, game.clocks[side] + 50);
}

function chargeClock(game, mover) {
  if (!game.clocks) return true;
  const used = Date.now() - game.turnStartedAt;
  game.clocks[mover] -= used;
  if (game.clocks[mover] <= 0) return false;
  game.clocks[mover] += game.timeControl.increment;
  return true;
}

function startGame(game) {
  game.status = 'playing';
  game.startedAt = Date.now();
  game.turnStartedAt = Date.now();
  startTurnTimer(game);
  // Quem saiu enquanto a API registava o jogo tem 60 s para voltar
  for (const c of ['w', 'b']) {
    const p = game.players[c];
    if (p && !p.bot && p.sockets.size === 0) startLeaveTimer(game, c);
  }
  broadcastState(game);
  broadcastLobby();
  maybeBotMove(game);
}

function finish(game, endedState) {
  if (game.status === 'ended') return;
  clearTimeout(game.flagTimer);
  for (const c of ['w', 'b']) clearTimeout(game.players[c]?.leaveTimer);
  if (game.clocks && game.status === 'playing') game.clocks = currentClocks(game);
  game.state = endedState;
  game.status = 'ended';
  game.endedAt = Date.now();
  game.drawOffer = null;
  broadcastState(game);
  io.to(gameRoom(game.id)).emit('game:ended', { gameId: game.id, result: endedState.result });
  broadcastLobby();
  scheduleCleanup(game.id);
  gameEnded(game).then((r) => {
    if (!r.ok) return console.error(`[jogo ${game.id}] não foi possível guardar o resultado`, r.status);
    if (!r.data) return;
    // Já gravado com os lances: o jogo pode ser revisto no histórico
    game.saved = true;
    if (game.mode !== 'casual') {
      // player1 = brancas, player2 = pretas
      game.ratingChange = { w: r.data.player1_rating_change, b: r.data.player2_rating_change };
    }
    broadcastState(game);
  });
}

function cancelWaitingGame(game, reason = null) {
  io.to(gameRoom(game.id)).emit('game:cancelled', { gameId: game.id, reason });
  io.in(gameRoom(game.id)).socketsLeave(gameRoom(game.id));
  closeInvite(game);
  removeGame(game.id);
  broadcastLobby();
}

// Convites: o convidado é avisado em todos os separadores (conta: a sala do utilizador;
// convidado sem conta: as ligações que tinha no jogo anterior)
function sendInvite(game, from, kind) {
  io.to(game.invited.notify).emit('game:invite', {
    gameId: game.id,
    kind, // 'rematch' | 'challenge'
    from: from.name,
    mode: game.mode,
    timeControl: game.timeControl,
    opening: game.opening ?? null,
  });
}

// O convite deixou de estar pendente (aceite, recusado ou cancelado): fecha o aviso
function closeInvite(game) {
  if (game.invited) io.to(game.invited.notify).emit('game:invite-closed', { gameId: game.id });
}

function afterMove(game, mover, newState) {
  if (!chargeClock(game, mover)) return finish(game, timeout(game.state, mover));
  game.state = newState;
  game.drawOffer = null; // efetuar um lance rejeita proposta de empate pendente (Art. 9.2b)
  if (newState.status === 'ended') return finish(game, newState);
  game.turnStartedAt = Date.now();
  startTurnTimer(game);
  broadcastState(game);
  maybeBotMove(game);
}

function maybeBotMove(game) {
  if (game.mode !== 'bot' || game.status !== 'playing') return;
  const side = game.state.turn;
  if (!game.players[side]?.bot) return;
  setTimeout(() => {
    if (game.status !== 'playing' || game.state.turn !== side) return;
    const move = chooseMove(game.state, game.botLevel);
    if (move) afterMove(game, side, applyMove(game.state, move));
  }, BOT_DELAY_MS);
}

function attachSocket(game, color, socket) {
  const player = game.players[color];
  player.sockets.add(socket.id);
  socket.join(gameRoom(game.id));
  if (player.leaveTimer) {
    clearTimeout(player.leaveTimer);
    player.leaveTimer = null;
    player.leaveAt = null;
    io.to(gameRoom(game.id)).emit('game:player-back', { gameId: game.id, color });
    broadcastState(game);
  }
}

function detachSocket(game, color, socketId) {
  const player = game.players[color];
  if (!player || player.bot) return;
  player.sockets.delete(socketId);
  if (player.sockets.size > 0) return;

  if (game.status === 'waiting') {
    // No torneio o lugar fica reservado enquanto o adversário estiver à espera
    if (game.tournament && game.players[opponent(color)].sockets.size > 0) return;
    closeInvite(game);
    removeGame(game.id);
    broadcastLobby();
    return;
  }
  if (game.status === 'playing') startLeaveTimer(game, color);
}

function startLeaveTimer(game, color) {
  const player = game.players[color];
  clearTimeout(player.leaveTimer);
  player.leaveAt = Date.now() + DISCONNECT_GRACE_MS;
  io.to(gameRoom(game.id)).emit('game:player-away', { gameId: game.id, color, graceMs: DISCONNECT_GRACE_MS });
  player.leaveTimer = setTimeout(() => {
    if (game.status === 'playing' && player.sockets.size === 0) finish(game, forfeit(game.state, color));
  }, DISCONNECT_GRACE_MS);
  broadcastState(game);
}

// Jogos que impedem a pessoa de entrar noutro. Um encontro de torneio à espera
// em que ela não está na página do jogo não conta (só tem o lugar reservado).
const busyGames = (key) =>
  gamesOfPlayer(key).filter(
    (g) => !(g.tournament && g.status === 'waiting' && g.players[colorOf(g, key)].sockets.size === 0),
  );

function rejoinGames(socket) {
  const me = identity(socket);
  if (!me) return;
  for (const game of gamesOfPlayer(me.key)) {
    // Num jogo de torneio à espera, o jogador entra pela página do jogo (o relógio começa quando os dois lá estão)
    if (game.tournament && game.status === 'waiting') continue;
    const color = colorOf(game, me.key);
    attachSocket(game, color, socket);
    socket.emit('game:state', view(game));
  }
}

const reply = (ack, data) => typeof ack === 'function' && ack(data);
const fail = (ack, error) => reply(ack, { ok: false, error });

function newPlayer(me, rating = null) {
  return { key: me.key, id: me.id, name: me.name, guest: me.guest, photo: me.photo ?? null, rating, sockets: new Set(), leaveTimer: null };
}

// Encontros de torneio cujo jogo está a ser criado (evita dois jogos se os dois jogadores entrarem ao mesmo tempo)
const openingMatches = new Map();

async function createTournamentGame(matchId, me) {
  const res = await tournamentMatch(matchId);
  if (!res.ok) return res;
  const m = res.match;
  if (m.status === 'Playing') return { ok: false, error: 'Este jogo do torneio já está a decorrer.' };
  if (m.status !== 'Ready') return { ok: false, error: 'Este jogo do torneio ainda não pode ser jogado.' };
  if (m.white.id !== me.id && m.black.id !== me.id) return { ok: false, error: 'Não és jogador deste encontro.' };

  // Os dois lugares ficam reservados; as cores são as do quadro (player1 = brancas)
  const reserved = (p) => newPlayer({ key: `u:${p.id}`, id: p.id, name: p.name, guest: false, photo: p.photo_avatar_filename }, p.rating);
  const game = createGame({
    mode: 'tournament',
    isPublic: true,
    timeControl: m.time_control,
    clocks: { w: m.time_control.base, b: m.time_control.base },
    players: { w: reserved(m.white), b: reserved(m.black) },
    spectators: new Set(),
    state: initialState(),
    status: 'waiting',
    drawOffer: null,
    stakes: null,
    apiGameId: null,
    botLevel: null,
    tournament: { id: m.tournament.id, name: m.tournament.name, round: m.round, rounds: m.tournament.rounds, matchId: m.id },
  });
  return { ok: true, game };
}

function openTournamentGame(matchId, me) {
  const existing = allGames().find((g) => g.tournament?.matchId === matchId && g.status !== 'ended');
  if (existing) return Promise.resolve({ ok: true, game: existing });
  if (!openingMatches.has(matchId)) {
    openingMatches.set(matchId, createTournamentGame(matchId, me).finally(() => openingMatches.delete(matchId)));
  }
  return openingMatches.get(matchId);
}

// O jogo de torneio começa quando os dois jogadores estão na página do jogo
async function maybeStartTournament(game) {
  if (!game.tournament || game.status !== 'waiting') return;
  if (game.players.w.sockets.size === 0 || game.players.b.sockets.size === 0) return;

  game.status = 'starting';
  const started = await gameStarted(game);
  if (!started.ok) {
    io.to(gameRoom(game.id)).emit('game:error', { gameId: game.id, error: started.error });
    cancelWaitingGame(game);
    return;
  }
  game.apiGameId = started.apiGameId;
  startGame(game);
}

function parseTimeControl(tc) {
  if (tc === null) return null;
  const base = Number(tc?.base ?? DEFAULT_TIME.base);
  const increment = Number(tc?.increment ?? DEFAULT_TIME.increment);
  if (!Number.isFinite(base) || base < 30 * 1000 || base > 60 * 60 * 1000) return DEFAULT_TIME;
  if (!Number.isFinite(increment) || increment < 0 || increment > 60 * 1000) return DEFAULT_TIME;
  return { base, increment };
}

// Cria um jogo (criar no lobby, desforra ou desafio). Contra o bot começa logo; os outros ficam à espera
// do adversário (num convite, só o convidado pode entrar).
async function setupGame(socket, me, opts) {
  const mode = MODES.includes(opts.mode) ? opts.mode : 'casual';
  if (mode === 'ranked' && me.guest) return { ok: false, error: 'Jogos competitivos são apenas para utilizadores registados.' };
  const active = busyGames(me.key)[0];
  if (active) return { ok: false, error: 'Já estás num jogo em curso.', gameId: active.id };

  let ranked = null;
  if (mode === 'ranked') {
    ranked = await rankedCheck(me.id);
    if (!socket.connected) return { ok: false, error: 'Ligação perdida.' }; // fechou o separador enquanto esperava pela API
    if (!ranked.ok) return { ok: false, error: ranked.error };
    const activeAfter = busyGames(me.key)[0];
    if (activeAfter) return { ok: false, error: 'Já estás num jogo em curso.', gameId: activeAfter.id };
  }

  const color = opts.color === 'w' || opts.color === 'b' ? opts.color : Math.random() < 0.5 ? 'w' : 'b';
  // Jogos competitivos têm sempre relógio, para um jogador não poder prender o adversário
  let timeControl = mode === 'bot' ? null : parseTimeControl(opts.timeControl);
  if (mode === 'ranked' && !timeControl) timeControl = DEFAULT_TIME;
  const players = { w: null, b: null };
  players[color] = newPlayer(me, ranked?.rating);
  // Abertura sorteada (FPD, Apêndice A): só nos jogos casuais e contra o bot
  const opening = mode !== 'ranked' ? pickOpening(opts.opening, opts.openingNumber) : null;

  const game = createGame({
    mode,
    isPublic: mode === 'ranked' ? true : opts.isPublic !== false,
    timeControl,
    clocks: timeControl ? { w: timeControl.base, b: timeControl.base } : null,
    players,
    spectators: new Set(),
    state: opening ? applyOpening(initialState(), opening.moves) : initialState(),
    opening: opening ? { type: opening.type, number: opening.number } : null,
    invited: opts.invited,
    status: 'waiting',
    drawOffer: null,
    stakes: ranked?.stakes ?? null,
    apiGameId: null,
    botLevel: mode === 'bot' ? Math.min(4, Math.max(1, parseInt(opts.botLevel, 10) || 2)) : null,
  });
  attachSocket(game, color, socket);

  if (mode === 'bot') {
    game.players[opponent(color)] = { key: 'bot', id: null, name: BOT_NAMES[game.botLevel - 1], bot: true, botLevel: game.botLevel, sockets: new Set() };
    startGame(game);
  } else {
    broadcastLobby();
    socket.emit('game:state', view(game));
  }
  return { ok: true, game, color };
}

export const handleGameEvents = (ioServer, socket) => {
  io = ioServer;

  // A logged in user that reconnects goes back to the games in progress
  rejoinGames(socket);

  socket.on('game:guest', (guest, ack) => {
    const id = typeof guest?.guestId === 'string' ? guest.guestId.slice(0, 40) : null;
    if (!id) return fail(ack, 'O identificador de convidado é obrigatório.');
    const name = typeof guest.name === 'string' && guest.name.trim()
      ? guest.name.trim().slice(0, 20)
      : `Convidado-${id.slice(0, 4)}`;
    socket.data.guest = { id, name };
    rejoinGames(socket);
    reply(ack, { ok: true, name });
  });

  socket.on('game:lobby', (_, ack) => {
    socket.join(LOBBY_ROOM);
    broadcastLobby();
    const me = identity(socket);
    const active = me ? busyGames(me.key)[0] : null;
    reply(ack, { ok: true, myGame: active ? summary(active) : null });
  });

  socket.on('game:lobby-leave', () => socket.leave(LOBBY_ROOM));

  socket.on('game:create', async (opts = {}, ack) => {
    const me = identity(socket);
    if (!me) return fail(ack, 'Inicia sessão ou escolhe um nome de convidado primeiro.');
    const res = await setupGame(socket, me, { ...opts, openingNumber: null, invited: null });
    if (!res.ok) return reply(ack, { ok: false, error: res.error, gameId: res.gameId });
    reply(ack, { ok: true, gameId: res.game.id, color: res.color });
  });

  // Desforra: jogo novo com o mesmo adversário, as cores trocadas e a mesma abertura
  socket.on('game:rematch', async ({ gameId } = {}, ack) => {
    const me = identity(socket);
    const old = getGame(gameId);
    const color = old && me && colorOf(old, me.key);
    if (!color) return fail(ack, 'Não jogaste esta partida.');
    if (old.status !== 'ended') return fail(ack, 'O jogo ainda não terminou.');
    if (old.tournament) return fail(ack, 'Nos torneios não há desforra.');

    // Os dois carregaram em "Desforra": o segundo entra no jogo que o primeiro criou
    const pending = old.rematchId && getGame(old.rematchId);
    if (pending && pending.status !== 'ended') return reply(ack, { ok: true, gameId: pending.id });

    const rival = old.players[opponent(color)];
    if (!rival.bot && busyGames(rival.key).length > 0) return fail(ack, `${rival.name} já está num jogo.`);
    const invited = rival.bot
      ? null
      : { key: rival.key, id: rival.id, name: rival.name, notify: rival.id ? [userRoom(rival.id)] : [...rival.sockets] };

    const res = await setupGame(socket, me, {
      mode: old.mode,
      color: opponent(color),
      timeControl: old.timeControl,
      isPublic: old.isPublic,
      botLevel: old.botLevel,
      opening: old.opening?.type,
      openingNumber: old.opening?.number,
      invited,
    });
    if (!res.ok) return fail(ack, res.error);
    old.rematchId = res.game.id;
    if (invited) sendInvite(res.game, me, 'rematch');
    reply(ack, { ok: true, gameId: res.game.id, color: res.color });
  });

  // Desafio a um jogador online (a partir do chat)
  socket.on('game:challenge', async ({ userId, mode, timeControl, color, opening } = {}, ack) => {
    const me = identity(socket);
    if (!me || me.guest) return fail(ack, 'Inicia sessão para desafiar outro jogador.');
    const id = Number(userId);
    if (!Number.isInteger(id) || id === me.id) return fail(ack, 'Jogador inválido.');
    const rival = getUsers().find((u) => u.id === id);
    if (!rival || !isOnline(id)) return fail(ack, 'Esse jogador já não está online.');
    if (busyGames(`u:${id}`).length > 0) return fail(ack, `${rival.name} já está num jogo.`);

    const res = await setupGame(socket, me, {
      mode: mode === 'ranked' ? 'ranked' : 'casual',
      color,
      timeControl,
      isPublic: true,
      opening,
      openingNumber: null,
      invited: { key: `u:${id}`, id, name: rival.name, notify: [userRoom(id)] },
    });
    if (!res.ok) return fail(ack, res.error);
    sendInvite(res.game, me, 'challenge');
    reply(ack, { ok: true, gameId: res.game.id, color: res.color });
  });

  // O convidado recusa a desforra ou o desafio
  socket.on('game:decline', ({ gameId } = {}, ack) => {
    const me = identity(socket);
    const game = getGame(gameId);
    if (!game || !me || game.status !== 'waiting' || game.invited?.key !== me.key) {
      return fail(ack, 'O convite já não está disponível.');
    }
    cancelWaitingGame(game, 'declined');
    reply(ack, { ok: true });
  });

  socket.on('game:join', async ({ gameId } = {}, ack) => {
    const me = identity(socket);
    if (!me) return fail(ack, 'Inicia sessão ou escolhe um nome de convidado primeiro.');
    const game = getGame(gameId);
    if (!game) return fail(ack, 'Jogo não encontrado.');

    // Quem já tem lugar volta a entrar, mesmo que a API ainda esteja a registar o jogo
    const already = colorOf(game, me.key);
    if (already) {
      attachSocket(game, already, socket);
      socket.emit('game:state', view(game));
      reply(ack, { ok: true, gameId, color: already });
      return maybeStartTournament(game);
    }
    if (game.tournament) return fail(ack, 'Só os jogadores deste encontro do torneio podem jogar.');
    if (game.status !== 'waiting') return fail(ack, 'Este jogo já começou.');
    if (game.invited && game.invited.key !== me.key) return fail(ack, 'Este jogo é um convite para outro jogador.');
    if (game.mode === 'ranked' && me.guest) return fail(ack, 'Jogos competitivos são apenas para utilizadores registados.');
    if (busyGames(me.key).length > 0) return fail(ack, 'Já estás num jogo em curso.');

    let rating = null;
    if (game.mode === 'ranked') {
      const ranked = await rankedCheck(me.id);
      if (!socket.connected) return;
      if (!ranked.ok) return fail(ack, ranked.error);
      rating = ranked.rating;
      // Outro jogador pode ter entrado enquanto esperávamos pela API
      if (game.status !== 'waiting' || busyGames(me.key).length > 0) return fail(ack, 'Este jogo já começou.');
    }

    const color = game.players.w ? 'b' : 'w';
    game.players[color] = newPlayer(me, rating);
    game.status = 'starting'; // ninguém mais entra enquanto a API regista o jogo (e cobra as inscrições)

    const started = await gameStarted(game);
    if (!started.ok) {
      game.players[color] = null;
      // Foi o criador que ficou sem saldo: o jogo deixa de fazer sentido
      if (started.userId && started.userId !== me.id) cancelWaitingGame(game);
      else {
        game.status = 'waiting';
        // O criador pode ter saído entretanto
        if (game.players[opponent(color)].sockets.size === 0) removeGame(game.id);
        broadcastLobby();
      }
      return fail(ack, started.error);
    }

    game.apiGameId = started.apiGameId;
    if (socket.connected) attachSocket(game, color, socket);
    reply(ack, { ok: true, gameId, color });
    closeInvite(game);
    startGame(game);
  });

  // Jogar um encontro de um torneio (aberto a partir da página do torneio)
  socket.on('game:tournament', async ({ matchId } = {}, ack) => {
    const me = identity(socket);
    if (!me || me.guest) return fail(ack, 'Inicia sessão para jogar no torneio.');
    const id = Number(matchId);
    if (!Number.isInteger(id) || id <= 0) return fail(ack, 'Jogo do torneio não encontrado.');
    if (busyGames(me.key).some((g) => g.tournament?.matchId !== id)) return fail(ack, 'Já estás num jogo em curso.');

    const res = await openTournamentGame(id, me);
    if (!socket.connected) return;
    if (!res.ok) return fail(ack, res.error);
    const color = colorOf(res.game, me.key);
    if (!color) return fail(ack, 'Não és jogador deste encontro.');

    attachSocket(res.game, color, socket);
    reply(ack, { ok: true, gameId: res.game.id, color });
    maybeStartTournament(res.game);
  });

  // O jogador saiu da página de um encontro de torneio que ainda não começou: larga o lugar
  socket.on('game:leave', ({ gameId } = {}) => {
    const me = identity(socket);
    const game = getGame(gameId);
    const color = game && me && colorOf(game, me.key);
    if (!color || !game.tournament || game.status !== 'waiting') return;
    socket.leave(gameRoom(game.id));
    detachSocket(game, color, socket.id);
  });

  socket.on('game:cancel', ({ gameId } = {}, ack) => {
    const me = identity(socket);
    const game = getGame(gameId);
    if (!game || !me || !colorOf(game, me.key)) return fail(ack, 'Jogo não encontrado.');
    if (game.status !== 'waiting') return fail(ack, 'O jogo já começou.');
    cancelWaitingGame(game);
    reply(ack, { ok: true });
  });

  socket.on('game:spectate', ({ gameId } = {}, ack) => {
    const game = getGame(gameId);
    if (!game) return fail(ack, 'Jogo não encontrado.');
    if (!game.isPublic) return fail(ack, 'Este jogo é privado.');
    game.spectators.add(socket.id);
    socket.join(gameRoom(game.id));
    socket.emit('game:state', view(game));
    broadcastLobby();
    reply(ack, { ok: true });
  });

  socket.on('game:spectate-leave', ({ gameId } = {}) => {
    const game = getGame(gameId);
    if (!game || !game.spectators.delete(socket.id)) return;
    socket.leave(gameRoom(game.id));
    broadcastLobby();
  });

  socket.on('game:get', ({ gameId } = {}, ack) => {
    const game = getGame(gameId);
    if (!game) return fail(ack, 'Jogo não encontrado.');
    const me = identity(socket);
    if (!game.isPublic && !(me && colorOf(game, me.key))) return fail(ack, 'Este jogo é privado.');
    // O chat vai à parte (não é reenviado a cada lance): quem entra a meio vê as mensagens anteriores
    reply(ack, { ok: true, game: view(game), chat: game.chat ?? [] });
  });

  // Chat do jogo: jogadores e espectadores com nome (conta ou convidado)
  socket.on('game:chat', ({ gameId, text } = {}, ack) => {
    const me = identity(socket);
    const game = getGame(gameId);
    if (!game) return fail(ack, 'Jogo não encontrado.');
    if (game.mode === 'bot') return fail(ack, 'Os jogos contra o bot não têm chat.');
    if (!me) return fail(ack, 'Inicia sessão ou escolhe um nome de convidado para escrever no chat.');
    const color = colorOf(game, me.key);
    if (!color && !game.spectators.has(socket.id)) return fail(ack, 'Não estás neste jogo.');

    const message = typeof text === 'string' ? text.trim() : '';
    if (!message) return fail(ack, 'A mensagem está vazia.');
    if (message.length > CHAT_MAX_LENGTH) return fail(ack, `A mensagem tem no máximo ${CHAT_MAX_LENGTH} caracteres.`);
    const now = Date.now();
    if (now - (socket.data.lastChatAt ?? 0) < CHAT_INTERVAL_MS) return fail(ack, 'Estás a escrever depressa demais.');
    socket.data.lastChatAt = now;

    game.chat ??= [];
    const entry = {
      id: (game.chatCount = (game.chatCount ?? 0) + 1),
      name: me.name,
      role: color ?? 'spectator',
      text: message,
      sentAt: new Date(now).toISOString(),
    };
    game.chat.push(entry);
    if (game.chat.length > CHAT_KEEP) game.chat.shift();

    io.to(gameRoom(game.id)).emit('game:chat', { gameId: game.id, message: entry });
    reply(ack, { ok: true });
  });

  socket.on('game:move', ({ gameId, from, path } = {}, ack) => {
    const me = identity(socket);
    const game = getGame(gameId);
    if (!game) return fail(ack, 'Jogo não encontrado.');
    if (game.status !== 'playing') return fail(ack, 'O jogo não está a decorrer.');
    const color = me && colorOf(game, me.key);
    if (!color) return fail(ack, 'Não estás a jogar esta partida.');
    if (game.state.turn !== color) return fail(ack, 'Não é a tua vez de jogar.');

    const result = play(game.state, Number(from), Array.isArray(path) ? path.map(Number) : [Number(path)]);
    if (!result.ok) return fail(ack, ENGINE_ERRORS_PT[result.error] ?? result.error);

    reply(ack, { ok: true, notation: result.move.notation });
    afterMove(game, color, result.state);
  });

  socket.on('game:resign', ({ gameId } = {}, ack) => {
    const me = identity(socket);
    const game = getGame(gameId);
    const color = game && me && colorOf(game, me.key);
    if (!color) return fail(ack, 'Não estás a jogar esta partida.');
    if (game.status !== 'playing') return fail(ack, 'O jogo não está a decorrer.');
    finish(game, resign(game.state, color));
    reply(ack, { ok: true });
  });

  socket.on('game:draw-offer', ({ gameId } = {}, ack) => {
    const me = identity(socket);
    const game = getGame(gameId);
    const color = game && me && colorOf(game, me.key);
    if (!color) return fail(ack, 'Não estás a jogar esta partida.');
    if (game.status !== 'playing') return fail(ack, 'O jogo não está a decorrer.');
    if (!canOfferDraw(game.state)) return fail(ack, 'Só podes propor empate com 8 ou menos peças e uma dama de cada lado.');
    if (game.drawOffer) return fail(ack, 'Já existe uma proposta de empate pendente.');

    if (game.players[opponent(color)].bot) {
      const n = game.state.board.filter((p) => p && p.toLowerCase() === opponent(color)).length;
      const mine = game.state.board.filter((p) => p && p.toLowerCase() === color).length;
      if (n <= mine) {
        finish(game, agreeDraw(game.state));
        return reply(ack, { ok: true, accepted: true });
      }
      return reply(ack, { ok: true, accepted: false });
    }
    game.drawOffer = color;
    broadcastState(game);
    reply(ack, { ok: true });
  });

  socket.on('game:draw-answer', ({ gameId, accept } = {}, ack) => {
    const me = identity(socket);
    const game = getGame(gameId);
    const color = game && me && colorOf(game, me.key);
    if (!color) return fail(ack, 'Não estás a jogar esta partida.');
    if (!game.drawOffer || game.drawOffer === color) return fail(ack, 'Não tens nenhuma proposta de empate para responder.');
    if (accept) finish(game, agreeDraw(game.state));
    else {
      game.drawOffer = null;
      broadcastState(game);
    }
    reply(ack, { ok: true });
  });

  // Só para as contas de teste: acaba o jogo já, com o resultado escolhido
  socket.on('game:test-finish', ({ gameId, result } = {}, ack) => {
    const me = identity(socket);
    const game = getGame(gameId);
    const color = game && me && colorOf(game, me.key);
    if (!color) return fail(ack, 'Não estás a jogar esta partida.');
    if (!isTester(me.id)) return fail(ack, 'Só as contas de teste podem fazer isto.');
    if (game.status !== 'playing') return fail(ack, 'O jogo não está a decorrer.');
    const other = game.players[opponent(color)];
    if (!other.bot && !(other.id && isTester(other.id))) {
      return fail(ack, 'Só funciona contra outra conta de teste ou contra o bot.');
    }
    if (result === 'win') finish(game, resign(game.state, opponent(color)));
    else if (result === 'loss') finish(game, resign(game.state, color));
    else if (result === 'draw') finish(game, agreeDraw(game.state));
    else return fail(ack, 'Resultado inválido.');
    reply(ack, { ok: true });
  });

  const leaveEverything = () => {
    for (const game of allGames()) {
      if (game.spectators.delete(socket.id)) broadcastLobby();
      for (const c of ['w', 'b']) {
        if (game.players[c]?.sockets?.has(socket.id)) detachSocket(game, c, socket.id);
      }
    }
  };
  socket.on('disconnect', leaveEverything);
};
