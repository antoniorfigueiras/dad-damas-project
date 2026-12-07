import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, legalMoves } from './engine.js';
import { OPENINGS, openingMoves, randomOpening, pickOpening, applyOpening } from './openings.js';

test('numero de aberturas igual ao da FPD', () => {
  assert.equal(OPENINGS['2-move'].length, 43);
  assert.equal(OPENINGS['3-move'].length, 301);
});

test('todas as aberturas sao jogaveis a partir da posicao inicial', () => {
  for (const [type, list] of Object.entries(OPENINGS)) {
    list.forEach((moves, i) => {
      const state = applyOpening(initialState(), moves);
      assert.equal(state.history.length, moves.length, `${type} n.º ${i + 1}`);
      assert.equal(state.status, 'playing', `${type} n.º ${i + 1}`);
      assert.ok(legalMoves(state).length > 0, `${type} n.º ${i + 1}`);
    });
  }
});

test('aberturas numeradas como na tabela', () => {
  assert.deepEqual(openingMoves('2-move', 1), ['9-13', '21-17']);
  assert.deepEqual(openingMoves('2-move', 43), ['12-16', '24-20']);
  assert.deepEqual(openingMoves('3-move', 1), ['9-13', '21-17', '5-9']);
  assert.deepEqual(openingMoves('3-move', 106), ['10-14', '23-19', '14x23', '27x20', '9-13']);
  assert.deepEqual(openingMoves('3-move', 247), ['12-15', '23-20', '11-14', '20-11', '6-15']);
  assert.deepEqual(openingMoves('3-move', 301), ['12-16', '24-20', '8-12']);
  assert.equal(openingMoves('3-move', 302), null);
  assert.equal(openingMoves('free', 1), null);
});

test('captura mal escrita na tabela vira a captura obrigatoria', () => {
  const state = applyOpening(initialState(), openingMoves('3-move', 141));
  assert.equal(state.history[2], '14x21');
});

test('sorteio devolve uma abertura valida', () => {
  for (let i = 0; i < 20; i++) {
    const op = randomOpening('2-move');
    assert.ok(op.number >= 1 && op.number <= 43);
    assert.deepEqual(op.moves, openingMoves('2-move', op.number));
  }
  assert.equal(randomOpening('free'), null);
});

test('abertura com numero escolhido', () => {
  assert.equal(pickOpening('3-move', 247).number, 247);
  assert.deepEqual(pickOpening('3-move', 247).moves, openingMoves('3-move', 247));
  const outOfRange = pickOpening('2-move', 99);
  assert.ok(outOfRange.number >= 1 && outOfRange.number <= 43);
});
