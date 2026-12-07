// Gera os jogos usados pelo seeder da API (api/database/seeders/data/games.json).
// Os jogos são jogados pelo bot contra ele próprio, com o motor de regras do servidor,
// por isso os lances são válidos e o replay do histórico funciona.
//   node scripts/gerar-jogos-seed.js [número de jogos]
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { agreeDraw, applyMove, canOfferDraw, initialState, pieceCount, resign, timeout } from '../game/engine.js';
import { chooseMove } from '../game/bot.js';
import { END_REASON_MAP } from '../game/persist.js';

const TOTAL = Number(process.argv[2] ?? 180);
const OUT = fileURLToPath(new URL('../../api/database/seeders/data/games.json', import.meta.url));

// Sorteio com semente fixa: volta a gerar sempre os mesmos jogos
let seed = 37;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const level = () => 1 + Math.floor(Math.random() * 3);

function playGame() {
  const levels = { w: level(), b: level() };
  let state = initialState();

  while (state.status !== 'ended') {
    const n = pieceCount(state);
    const behind = n.w.total - n.b.total >= 3 ? 'b' : n.b.total - n.w.total >= 3 ? 'w' : null;

    // Como numa partida a sério: quem está muito atrás às vezes desiste ou fica sem tempo, e há empates por acordo
    if (behind && Math.random() < 0.08) state = Math.random() < 0.75 ? resign(state, behind) : timeout(state, behind);
    else if (canOfferDraw(state) && Math.random() < 0.1) state = agreeDraw(state);
    else if (state.history.length >= 160) state = agreeDraw(state);
    else state = applyMove(state, chooseMove(state, levels[state.turn]));
  }

  const n = pieceCount(state);
  return {
    winner: state.result.winner,
    end_reason: END_REASON_MAP[state.result.reason] ?? state.result.reason,
    player1_captures: 12 - n.b.total,
    player2_captures: 12 - n.w.total,
    moves: state.history,
  };
}

const games = Array.from({ length: TOTAL }, playGame);
writeFileSync(OUT, JSON.stringify(games) + '\n');

const count = (fn) => games.filter(fn).length;
console.log(`${games.length} jogos gravados em ${OUT}`);
console.log(`brancas ${count((g) => g.winner === 'w')}, pretas ${count((g) => g.winner === 'b')}, empates ${count((g) => !g.winner)}`);
console.log(Object.entries(Object.groupBy(games, (g) => g.end_reason)).map(([k, v]) => `${k}: ${v.length}`).join(', '));
