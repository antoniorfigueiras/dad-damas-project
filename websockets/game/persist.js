// Registo dos jogos na API Laravel. O servidor WebSocket nunca escreve diretamente na BD.
// Só são gravados jogos entre dois utilizadores registados (não convidados nem bot):
//   - quando começa:  POST /api/ws/games            (nos competitivos a API cobra as inscrições)
//   - torneios:       GET  /api/ws/tournament-matches/{id} (jogadores e ritmo de um encontro)
//   - quando termina: POST /api/ws/games/{id}/end   (prémio e rating nos competitivos)
//   - ao arrancar:    POST /api/ws/games/interrupt  (jogos perdidos num reinício; inscrições devolvidas)
import { apiRequest, hasServiceToken } from '../api.js';

export const END_REASON_MAP = {
  no_pieces: 'CaptureAll',
  blocked: 'Blocked',
  resign: 'Resignation',
  timeout: 'Timeout',
  forfeit: 'Forfeit',
  agreement: 'DrawAgreement',
  repetition: 'ThreefoldRepetition',
  twenty_moves: 'TwentyMoveRule',
  forcada: 'Forcada12Moves',
  insufficient: 'InsufficientMaterial',
};

const RANKED_UNAVAILABLE = 'Os jogos competitivos não estão disponíveis de momento. Tenta mais tarde.';
const API_MODES = { casual: 'Casual', ranked: 'Ranked', tournament: 'Tournament' };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function rhythmOf(timeControl) {
  if (!timeControl) return 'Classic';
  const effectiveMs = timeControl.base + 30 * (timeControl.increment ?? 0);
  if (effectiveMs < 7.5 * 60 * 1000) return 'Blitz';
  if (effectiveMs < 15 * 60 * 1000) return 'Rapid';
  return 'Classic';
}

function countPieces(board, color) {
  let count = 0;
  for (let sq = 1; sq <= 32; sq++) {
    if (board[sq] && board[sq].toLowerCase() === color) count++;
  }
  return count;
}

const registeredUserId = (p) => (p && !p.guest && !p.bot ? p.id : null);

const isRegisteredGame = (game) =>
  game.mode !== 'bot' && registeredUserId(game.players.w) && registeredUserId(game.players.b);

// Antes de criar/entrar num jogo competitivo: rating do jogador e se tem saldo para a inscrição
export async function rankedCheck(userId) {
  if (!hasServiceToken()) return { ok: false, error: RANKED_UNAVAILABLE };

  const [user, settings] = await Promise.all([apiRequest(`/ws/users/${userId}`), apiRequest('/settings')]);
  if (!user.ok || !settings.ok) return { ok: false, error: RANKED_UNAVAILABLE };

  const { ranked_entry_fee: entryFee, ranked_prize: prize, currency } = settings.data;
  if (user.data.coins_balance < entryFee) {
    return { ok: false, error: `Precisas de ${entryFee} ${currency} para jogar um jogo competitivo.` };
  }
  return { ok: true, rating: user.data.rating, stakes: { entryFee, prize, currency } };
}

// Encontro de torneio: { ok, match } com white/black ({ id, name, rating }), time_control em ms e o torneio
export async function tournamentMatch(matchId) {
  if (!hasServiceToken()) return { ok: false, error: RANKED_UNAVAILABLE };
  const res = await apiRequest(`/ws/tournament-matches/${Number(matchId)}`);
  if (res.status === 404) return { ok: false, error: 'Jogo do torneio não encontrado.' };
  if (!res.ok) return { ok: false, error: RANKED_UNAVAILABLE };
  return { ok: true, match: res.data };
}

// Devolve { ok, apiGameId } ou { ok: false, error, userId } (userId = jogador sem saldo)
export async function gameStarted(game) {
  if (!isRegisteredGame(game)) return { ok: true, apiGameId: null };
  // Competitivos e torneios só começam se ficarem gravados (há Coroas e rating em jogo)
  const ranked = game.mode !== 'casual';
  if (!hasServiceToken()) return ranked ? { ok: false, error: RANKED_UNAVAILABLE } : { ok: true, apiGameId: null };

  const res = await apiRequest('/ws/games', {
    method: 'POST',
    body: {
      mode: API_MODES[game.mode],
      tournament_match_id: game.tournament?.matchId ?? null,
      type: rhythmOf(game.timeControl),
      opening_type: game.opening?.type ?? 'Free',
      player1_user_id: registeredUserId(game.players.w),
      player2_user_id: registeredUserId(game.players.b),
      began_at: new Date().toISOString(),
      custom: { ws_game_id: game.id, time_control: game.timeControl, opening_number: game.opening?.number ?? null },
    },
  });

  if (res.ok) return { ok: true, apiGameId: res.data.id };
  if (res.status === 422 && res.data?.user_id) {
    return { ok: false, error: res.data.message, userId: res.data.user_id };
  }
  // Ponto 18: a plataforma está em manutenção (a API explica porquê)
  if (res.status === 503 && res.data?.maintenance) return { ok: false, error: res.data.message };
  if (game.mode === 'tournament' && res.data?.message) return { ok: false, error: res.data.message };
  if (ranked) return { ok: false, error: RANKED_UNAVAILABLE };

  // Um jogo casual continua mesmo que não fique gravado
  console.error(`[jogo ${game.id}] não foi possível registar o jogo na API`, res.status);
  return { ok: true, apiGameId: null };
}

// Devolve { ok, data } com o jogo gravado (inclui a variação de rating)
export async function gameEnded(game) {
  if (!game.apiGameId) return { ok: true, data: null };

  const { state } = game;
  const winner = state.result.winner;
  const loser = winner ? (winner === 'w' ? 'b' : 'w') : null;
  const body = {
    is_draw: winner === null,
    winner_user_id: winner ? registeredUserId(game.players[winner]) : null,
    loser_user_id: loser ? registeredUserId(game.players[loser]) : null,
    end_reason: END_REASON_MAP[state.result.reason] ?? state.result.reason,
    ended_at: new Date(game.endedAt).toISOString(),
    total_time: Number(((game.endedAt - game.startedAt) / 1000).toFixed(2)),
    player1_captures: 12 - countPieces(state.board, 'b'),
    player2_captures: 12 - countPieces(state.board, 'w'),
    total_moves: state.history.length,
    moves_notation: state.history,
  };

  // O resultado decide prémios: tenta de novo se a API estiver momentaneamente em baixo
  for (let attempt = 1; attempt <= 10; attempt++) {
    const res = await apiRequest(`/ws/games/${game.apiGameId}/end`, { method: 'POST', body });
    if (res.ok) return { ok: true, data: res.data };
    if (res.status >= 400 && res.status < 500) return { ok: false, status: res.status, data: res.data };
    await sleep(Math.min(attempt * 2000, 10000)); // pouco mais de um minuto no total (ex.: a API a reiniciar num deploy)
  }
  return { ok: false };
}

// No arranque: os jogos em memória perderam-se, por isso os que ficaram "Playing" na BD são interrompidos
export async function interruptOrphanGames(startedBefore) {
  if (!hasServiceToken()) return;
  // Num deploy a API pode demorar a voltar: tenta durante 10 minutos (os jogos novos não são afetados)
  for (let attempt = 1; attempt <= 60; attempt++) {
    const res = await apiRequest('/ws/games/interrupt', {
      method: 'POST',
      body: { started_before: startedBefore.toISOString() },
    });
    if (res.ok) {
      if (res.data.interrupted) console.log(`${res.data.interrupted} jogo(s) interrompido(s) após reinício`);
      return;
    }
    await sleep(10000);
  }
  console.error('[arranque] não foi possível interromper os jogos anteriores');
}
