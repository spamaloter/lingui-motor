import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tally, lessonSteps} from '../js/progresso.js';
import {addDays, record, recordCulture, markKnown, scheduleTwin} from '../js/srs.js';
import {recordTesto} from '../js/testi.js';

const T = '2026-12-22';
const study = [{id: 'g1'}, {id: 'g2'}, {id: 'g3'}, {id: 'v1'}, {id: 'v2'}];
const other = [{id: 'c1'}, {id: 't1'}];

test('depois da primeira lição o placar não é zero: acertos contam e as acertadas estão a caminho', () => {
  const p = {g1: record(undefined, true, T), g2: record(undefined, false, T), v1: record(undefined, true, T),
    c1: recordCulture(undefined, true, T), t1: recordTesto(undefined, false, T)};
  assert.deepEqual(tally(study, other, p), {answers: 5, right: 3, learned: 0, moving: 2, again: 1});
});

test('imparata só com três acertos em dias diferentes; «La conosco già» conta na hora', () => {
  let g = record(undefined, true, addDays(T, -21));
  g = record(g, true, addDays(T, -14));
  assert.equal(tally(study, [], {g1: g}).learned, 0);
  g = record(g, true, T);
  assert.deepEqual(tally(study, [], {g1: g, v1: markKnown(undefined, T)}), {answers: 4, right: 4, learned: 2, moving: 0, again: 0});
});

test('gêmea agendada e nunca vista não entra; ids fora do banco também não', () => {
  assert.deepEqual(tally(study, other, {g1: scheduleTwin(undefined, T, 'g2'), velha: record(undefined, true, T), 'cfg-level': {level: 'B1'}}),
    {answers: 0, right: 0, learned: 0, moving: 0, again: 0});
});

test('passos da lição: conta quem avançou e quem foi aprendida agora', () => {
  const quase = {streak: 2, due: T, seen: 2, right: 2, mastered: false};
  const p = {g1: record(undefined, true, T), g2: record(quase, true, T), g3: record(undefined, false, T), c1: recordCulture(undefined, true, T)};
  const results = [{id: 'g1', before: null}, {id: 'g2', before: quase}, {id: 'g3', before: null}, {id: 'c1', before: null}, undefined];
  assert.deepEqual(lessonSteps(results, p), {steps: 1, learned: 1});
});

test('acerto antes do vencimento não é passo', () => {
  const before = record(undefined, true, T);
  assert.deepEqual(lessonSteps([{id: 'g1', before}], {g1: record(before, true, T)}), {steps: 0, learned: 0});
});
