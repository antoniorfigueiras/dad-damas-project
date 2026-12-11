// =============================================================================
// Ponto 19 — métricas "agora" (só existem na memória deste servidor).
// A API pede-as em GET /internal/stats (ver internal.js) e mostra-as no painel do admin.
// =============================================================================
import { allGames } from './state/games.js';
import { getUsers } from './state/connection.js';

const MODES = ['casual', 'ranked', 'tournament', 'bot'];

// Função pura (recebe os dados), para se poder testar sem Socket.IO
export function liveStats({ games, users, sockets }) {
  const playing = games.filter((g) => g.status === 'playing' || g.status === 'starting');
  const byMode = Object.fromEntries(MODES.map((m) => [m, 0]));
  for (const g of playing) byMode[g.mode] = (byMode[g.mode] ?? 0) + 1;

  return {
    sockets, // ligações abertas (abas), com ou sem sessão
    users_online: users.length, // utilizadores com sessão (cada um conta uma vez)
    games_playing: playing.length,
    games_by_mode: byMode,
    games_waiting: games.filter((g) => g.status === 'waiting').length, // à espera de adversário no lobby
    spectators: playing.reduce((sum, g) => sum + (g.spectators?.size ?? 0), 0),
    at: new Date().toISOString(),
  };
}

// Lê o estado real do servidor
export const currentStats = (io) =>
  liveStats({ games: allGames(), users: getUsers(), sockets: io.engine?.clientsCount ?? 0 });
