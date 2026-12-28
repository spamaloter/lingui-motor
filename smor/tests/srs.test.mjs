import {test} from 'node:test';
import assert from 'node:assert/strict';
import {record, addDays} from '../js/srs.js';

test('erro volta em 3 dias e zera sequência', () => assert.deepEqual(
  record({streak: 2, due: '2026-12-21', seen: 4, right: 3, mastered: false}, false, '2026-12-21'),
  {streak: 0, due: '2026-12-24', seen: 5, right: 3, mastered: false, last: '2026-12-21'}));

test('acertos espaçam 7, 14, 30, 60', () => {
  let p; const dues = [];
  for (let i = 0; i < 5; i++) { p = record(p, true, p?.due ?? '2026-12-21'); dues.push(p.due); }
  assert.deepEqual(dues, ['2026-12-28', '2027-01-11', '2027-02-10', '2027-04-11', '2027-06-10']);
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
  {streak: 1, due: '2026-12-28', seen: 1, right: 1, mastered: false, last: '2026-12-21'}));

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

test('gêmea nunca vista entra em 3 dias sem contar como vista', () => assert.deepEqual(
  scheduleTwin(undefined, '2026-12-21', 'q1'),
  {streak: 0, due: '2026-12-24', seen: 0, right: 0, mastered: false, twinOf: 'q1'}));

test('gêmea já vista só é antecipada para daqui a 3 dias', () => assert.deepEqual(
  scheduleTwin({streak: 2, due: '2027-01-10', seen: 2, right: 2, mastered: false}, '2026-12-21', 'q1'),
  {streak: 2, due: '2026-12-24', seen: 2, right: 2, mastered: false, twinOf: 'q1'}));

import {respace} from '../js/srs.js';

// Respostas dadas quando o intervalo era 1, 3, 7, 14 (sem o campo last): recontadas pelo intervalo novo.
const isVocab = id => id.startsWith('v');
test('progresso antigo: certa vai para 7 dias depois da resposta; errada, para 3', () => {
  const out = respace({
    v1: {streak: 1, due: '2026-12-22', seen: 1, right: 1, mastered: false},
    v2: {streak: 2, due: '2026-12-25', seen: 2, right: 2, mastered: false},
    v3: {streak: 0, due: '2026-12-22', seen: 1, right: 0, mastered: false},
    g1: {streak: 1, due: '2026-12-22', seen: 1, right: 1, mastered: false},
  }, isVocab);
  assert.deepEqual(Object.fromEntries(Object.entries(out).map(([k, p]) => [k, [p.last, p.due]])), {
    v1: ['2026-12-21', '2026-12-28'], v2: ['2026-12-22', '2027-01-05'], v3: ['2026-12-21', '2026-12-24'], g1: ['2026-12-21', '2026-12-28'],
  });
});
test('progresso antigo: recontar duas vezes dá o mesmo', () => {
  const once = respace({v1: {streak: 1, due: '2026-12-22', seen: 1, right: 1, mastered: false}}, isVocab);
  assert.deepEqual(respace(once, isVocab), once);
});
test('progresso antigo: não mexe em cultura, palavra conhecida, gêmea, gramática errada nem configuração', () => {
  const same = {
    c1: {seen: 1, right: 1, last: '2026-12-21', culture: true},
    v1: {streak: 3, due: '2027-06-19', seen: 1, right: 1, mastered: true, known: true},
    g1: {streak: 0, due: '2026-12-22', seen: 0, right: 0, mastered: false, twinOf: 'g2'},
    g2: {streak: 0, due: '2026-12-28', seen: 1, right: 0, mastered: false},
    level: {value: 'B2'},
  };
  assert.deepEqual(respace(same, isVocab), same);
});
test('acerto com ajuda conta, mas não avança e volta em 3 dias', () => {
  const p = record({streak: 1, due: '2026-01-10', seen: 1, right: 1, mastered: false}, true, '2026-01-10', 3, true);
  assert.deepEqual([p.streak, p.due, p.seen, p.right], [1, '2026-01-13', 2, 2]);
});
