// Aberturas sorteadas (Regras da FPD, Apêndice A): os primeiros lances do jogo são sorteados de uma lista.
// As listas estão agrupadas pelos primeiros lances, pela mesma ordem das tabelas da FPD,
// por isso a posição de cada abertura na lista é o seu número oficial (1 a 43 e 1 a 301).
import { applyMove, findMove, legalMoves } from './engine.js';

const group = (prefix, endings) => endings.map((end) => `${prefix} ${end}`.split(' '));

// A.2 — aberturas a 2 lances
const TWO_MOVES = [
  ...group('9-13', ['21-17', '21-18', '22-19', '23-19', '23-20', '24-20']),
  ...group('10-13', ['21-17', '21-18', '22-19', '23-19', '23-20', '24-20']),
  ...group('10-14', ['21-17', '21-18', '22-18', '22-19', '23-19', '23-20', '24-20']),
  ...group('11-14', ['21-17', '21-18', '22-18', '22-19', '23-19', '23-20', '24-20']),
  ...group('11-15', ['21-17', '21-18', '22-18', '23-19', '23-20']),
  ...group('12-15', ['21-17', '21-18', '22-18', '23-19', '23-20']),
  ...group('12-16', ['21-17', '21-18', '22-18', '22-19', '23-19', '23-20', '24-20']),
];

const SEVEN = ['9-13', '5-10', '6-10', '11-14', '11-15', '12-15', '12-16'];
const ELEVEN = ['9-13', '10-13', '10-14', '6-11', '7-11', '12-15', '12-16'];
const TWELVE = ['9-13', '10-13', '10-14', '11-14', '11-15', '7-12', '8-12'];
const THIRTEEN = ['13-17', '13-18', '5-10', '6-10', '11-14', '11-15', '12-15', '12-16'];

// A.3 — aberturas a 3 lances
const THREE_MOVES = [
  ...group('9-13 21-17', ['5-9', '10-14', '11-14', '12-16']),
  ...group('9-13 21-18', ['13-17', '5-9']),
  ...group('9-13 22-19', ['13-17', '13-18', '5-9', '10-14', '11-14', '12-15', '12-16']),
  ...group('9-13 23-19', ['13-17', '5-9', '13-18', '11-15', '12-15', '12-16']),
  ...group('9-13 23-20', ['13-17', '13-18', '5-9']),
  ...group('9-13 24-20', ['13-17', '13-18', '5-9', '12-15', '12-16']),
  ...group('10-13 21-17', ['13-18', '5-10', '6-10', '11-14', '11-15', '12-15', '12-16']),
  ...group('10-13 21-18', ['13-17', '5-10', '6-10', '11-14', '11-15', '12-15', '12-16']),
  ...group('10-13 22-19', ['13-17', '13-18', '11-14', '5-10', '6-10', '11-15', '12-15', '12-16']),
  ...group('10-13 23-19', THIRTEEN),
  ...group('10-13 23-20', THIRTEEN),
  ...group('10-13 24-20', THIRTEEN),
  ...group('10-14 21-17', ['9-13', '5-10', '6-10', '14-18', '11-15', '12-15', '12-16']),
  ...group('10-14 21-18 14x21 25x18', SEVEN.slice(1)),
  ...group('10-14 21-18 14x21 26x17', SEVEN),
  ...group('10-14 22-18', ['5-10', '6-10', '11-15', '12-15', '12-16']),
  ...group('10-14 22-19', ['9-13', '5-10', '6-10', '14-18', '11-15', '12-15', '12-16']),
  ...group('10-14 23-19 14x23 27x20', SEVEN),
  ...group('10-14 23-19 14x23 28x19', SEVEN),
  ...group('10-14 23-20', ['5-10', '6-10', '14-18', '14-19', '11-15', '12-15', '12-16']),
  ...group('10-14 24-20', ['5-10', '6-10', '14-18', '11-15', '12-15', '12-16']),
  ...group('11-14 21-17', ['9-13', '10-13', '14-18', '14-19', '6-11', '7-11', '12-15', '12-16']),
  // A tabela da FPD escreve "14x18" nestas, mas a captura obrigatória é 14x21 (ver applyOpening)
  ...group('11-14 21-18 14x18 26x17', ELEVEN),
  ...group('11-14 21-18 14x18 25x18', ELEVEN.slice(1)),
  ...group('11-14 22-18', ['10-13', '14-19', '6-11', '7-11', '12-15', '12-16']),
  ...group('11-14 22-19', ['9-13', '10-13', '6-11', '7-11', '12-15', '12-16']),
  ...group('11-14 23-19 14x23 27x20', ELEVEN),
  ...group('11-14 23-19 14x23 28x19', ELEVEN),
  ...group('11-14 23-20', ['10-13', '14-18', '14-19', '6-11', '7-11', '12-15', '12-16']),
  ...group('11-14 24-20', ['10-13', '14-19', '6-11', '7-11', '12-15', '12-16']),
  ...group('11-15 21-17', ['10-13', '10-14', '6-11', '7-11', '15-19', '12-16']),
  ...group('11-15 21-18', ['10-13', '10-14', '6-11', '7-11', '15-19', '12-16']),
  ...group('11-15 22-18', ['10-13', '10-14', '6-11', '7-11', '15-19', '12-16']),
  ...group('11-15 23-19', ['9-13', '10-13', '10-14', '6-11', '7-11', '12-16']),
  ...group('11-15 23-20', ['10-13', '10-14', '6-11', '7-11', '12-16', '15-19']),
  ...group('12-15 21-17', ['10-13', '10-14', '11-14', '7-12', '8-12']),
  ...group('12-15 21-18', ['10-13', '10-14', '11-14', '7-12', '8-12']),
  ...group('12-15 22-18', ['10-13', '10-14', '15-19', '7-12', '8-12', '11-14']),
  ...group('12-15 23-19', ['9-13', '10-13', '10-14', '11-14', '7-12', '8-12']),
  ...group('12-15 23-20', ['10-13', '10-14', '11-14 20-11 6-15', '7-12', '8-12']),
  ...group('12-16 21-17', TWELVE),
  ...group('12-16 21-18', TWELVE.slice(1)),
  ...group('12-16 22-18', TWELVE.slice(1)),
  ...group('12-16 22-19', TWELVE),
  ...group('12-16 23-19', TWELVE.slice(0, 6)),
  ...group('12-16 23-20 16x23 27x20', TWELVE),
  ...group('12-16 23-20 16x23 28x19', TWELVE.slice(0, 6)),
  ...group('12-16 24-20', TWELVE),
];

export const OPENINGS = { '2-move': TWO_MOVES, '3-move': THREE_MOVES };

export function openingMoves(type, number) {
  return OPENINGS[type]?.[number - 1] ?? null;
}

// Abertura com um número já escolhido (ex.: a revanche repete a abertura) ou sorteada
export function pickOpening(type, number = null) {
  const list = OPENINGS[type];
  if (!list) return null;
  const n = Number.isInteger(number) && number >= 1 && number <= list.length
    ? number
    : 1 + Math.floor(Math.random() * list.length);
  return { type, number: n, moves: list[n - 1] };
}

export const randomOpening = (type) => pickOpening(type);

// Joga os lances da abertura com o motor de regras (a notação final é a do motor).
// Cada lance é encontrado pela casa de partida e de chegada; se a tabela tiver a casa de chegada
// mal escrita (ex.: "14x18"), vale o único lance legal dessa peça, que é a captura obrigatória.
export function applyOpening(state, moves) {
  let current = state;
  for (const notation of moves) {
    const [from, to] = [notation.split(/[-x]/)[0], notation.split(/[-x]/).at(-1)].map(Number);
    let move = findMove(current, from, [to]);
    if (!move) {
      const options = legalMoves(current).filter((m) => m.from === from);
      if (options.length === 1) move = options[0];
    }
    if (!move) throw new Error(`Lance da abertura inválido: ${notation}`);
    current = applyMove(current, move);
  }
  return current;
}
