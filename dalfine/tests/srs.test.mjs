import {test} from 'node:test';
import assert from 'node:assert/strict';
import {record, addDays} from '../js/srs.js';

test('erro volta amanhã e zera sequência', () => assert.deepEqual(
  record({streak: 2, due: '2026-12-21', seen: 4, right: 3, mastered: false}, false, '2026-12-21'),
  {streak: 0, due: '2026-12-22', seen: 5, right: 3, mastered: false}));

test('acertos espaçam 1, 3, 7, 14', () => {
  let p; const dues = [];
  for (let i = 0; i < 5; i++) { p = record(p, true, p?.due ?? '2026-12-21'); dues.push(p.due); }
  assert.deepEqual(dues, ['2026-12-22', '2026-12-25', '2027-01-01', '2027-01-15', '2027-01-29']);
});

test('três acertos seguidos = dominada', () => {
  let p;
  for (let i = 0; i < 2; i++) p = record(p, true, p?.due ?? '2026-12-21');
  assert.equal(p.mastered, false);
  p = record(p, true, p.due);
  assert.equal(p.mastered, true);
});

test('erro tira de dominada', () => assert.equal(
  record({streak: 3, due: 'x', seen: 3, right: 3, mastered: true}, false, '2026-12-21').mastered, false));

test('primeira resposta conta vista e acerto', () => assert.deepEqual(
  record(undefined, true, '2026-12-21'),
  {streak: 1, due: '2026-12-22', seen: 1, right: 1, mastered: false}));

test('addDays vira o ano', () => assert.equal(addDays('2026-12-31', 1), '2027-01-01'));
test('addDays passa por fevereiro', () => assert.equal(addDays('2027-02-27', 3), '2027-03-02'));

test('acerto antes do vencimento não avança o intervalo', () => assert.deepEqual(
  record({streak: 1, due: '2026-12-22', seen: 1, right: 1, mastered: false}, true, '2026-12-21'),
  {streak: 1, due: '2026-12-22', seen: 2, right: 2, mastered: false}));
test('erro antes do vencimento ainda zera', () => assert.equal(
  record({streak: 2, due: '2026-12-30', seen: 2, right: 2, mastered: false}, false, '2026-12-21').streak, 0));

import {markKnown} from '../js/srs.js';
test('« Je connais » tira a palavra do treino por 180 dias', () => assert.deepEqual(
  markKnown(undefined, '2026-12-21'),
  {streak: 3, due: '2027-06-19', seen: 1, right: 1, mastered: true, known: true}));
test('« Je connais » mantém o histórico anterior', () => assert.equal(
  markKnown({streak: 0, due: '2026-12-22', seen: 4, right: 1, mastered: false}, '2026-12-21').seen, 5));

import {scheduleTwin} from '../js/srs.js';

test('erro com gêmea: a original volta em 7 dias', () => assert.equal(
  record({streak: 2, due: '2026-12-21', seen: 4, right: 3, mastered: false}, false, '2026-12-21', 7).due, '2026-12-28'));

test('gêmea nunca vista entra amanhã sem contar como vista', () => assert.deepEqual(
  scheduleTwin(undefined, '2026-12-21', 'q1'),
  {streak: 0, due: '2026-12-22', seen: 0, right: 0, mastered: false, twinOf: 'q1'}));

test('gêmea já vista só é antecipada para amanhã', () => assert.deepEqual(
  scheduleTwin({streak: 2, due: '2027-01-10', seen: 2, right: 2, mastered: false}, '2026-12-21', 'q1'),
  {streak: 2, due: '2026-12-22', seen: 2, right: 2, mastered: false, twinOf: 'q1'}));
