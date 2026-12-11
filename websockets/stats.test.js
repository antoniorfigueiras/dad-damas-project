// Testes das métricas "agora" do servidor WS (ponto 19)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveStats } from './stats.js';

test('conta jogos a decorrer por modo, à espera e espectadores', () => {
  const games = [
    { mode: 'casual', status: 'playing', spectators: new Set(['a', 'b']) },
    { mode: 'ranked', status: 'starting', spectators: new Set() },
    { mode: 'bot', status: 'playing', spectators: new Set() },
    { mode: 'casual', status: 'waiting', spectators: new Set() },
    { mode: 'ranked', status: 'ended', spectators: new Set(['c']) },
  ];
  const s = liveStats({ games, users: [{ id: 1 }, { id: 2 }], sockets: 5 });

  assert.equal(s.games_playing, 3);
  assert.deepEqual(s.games_by_mode, { casual: 1, ranked: 1, tournament: 0, bot: 1 });
  assert.equal(s.games_waiting, 1);
  assert.equal(s.spectators, 2); // os do jogo terminado não contam
  assert.equal(s.users_online, 2);
  assert.equal(s.sockets, 5);
});
