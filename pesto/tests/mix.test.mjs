import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCulture, buildMix, topicStats} from '../js/session.js';
import {recordCulture} from '../js/srs.js';

const TODAY = '2026-12-21';
function seeded(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}
const ids = qs => qs.map(q => q.id);
const gram = Array.from({length: 40}, (_, i) => ({id: `g${i}`, topic: ['a', 'b'][i % 2], level: 'B1', type: 'lacuna'}));
const voc = Array.from({length: 40}, (_, i) => ({id: `v${i}`, topic: 't', track: 'vocab', type: 'sens', band: 'frequent', freq: 40 - i}));
const cult = Array.from({length: 10}, (_, i) => ({id: `c${i}`, family: ['x', 'y'][i % 2], track: 'culture', type: 'culture'}));

test('cultura: nunca vistas primeiro, sem repetir', () => {
  const progress = {c0: recordCulture(undefined, true, '2026-12-20'), c1: recordCulture(undefined, false, '2026-12-20')};
  const out = ids(buildCulture(cult, progress, 8, seeded(4)));
  assert.equal(out.length, 8);
  assert.equal(new Set(out).size, 8);
  assert.ok(!out.includes('c0') && !out.includes('c1'));
});

test('cultura: quando tudo foi visto, voltam as vistas há mais tempo', () => {
  const progress = Object.fromEntries(cult.map((q, i) => [q.id, recordCulture(undefined, true, `2026-12-${String(10 + i).padStart(2, '0')}`)]));
  const out = ids(buildCulture(cult, progress, 3, seeded(5)));
  assert.deepEqual(out.sort(), ['c0', 'c1', 'c2']);
});

test('cultura: registro conta vista e acerto, sem domínio nem vencimento', () => {
  const a = recordCulture(undefined, true, TODAY);
  const b = recordCulture(a, false, '2026-12-22');
  assert.deepEqual(b, {seen: 2, right: 1, last: '2026-12-22', culture: true});
  assert.equal(b.mastered, undefined);
});

import {mixSummary} from '../js/session.js';

test('resumo do treino: conta o que de fato veio; sem texto, não anuncia texto', () => {
  const g = n => Array.from({length: n}, (_, i) => ({id: `g${i}`}));
  const items = [...g(8), {id: 'v1', track: 'vocab'}, {id: 'v2', track: 'vocab'}, {id: 'c1', track: 'cultura'}];
  assert.equal(mixSummary(items, {}).text, '8 grammatica · 2 parole · 1 cultura');
});

test('resumo do treino: o texto conta uma vez; já vistas contam como «da ripassare»', () => {
  const items = [{id: 't-a-1', track: 'testi', textId: 't-a'}, {id: 't-a-2', track: 'testi', textId: 't-a'}, {id: 'g1'}, {id: 'v1', track: 'vocab'}];
  const s = mixSummary(items, {'t-a-2': {seen: 1}, g1: {seen: 2}});
  assert.equal(s.text, '1 testo · 1 grammatica · 1 parola');
  assert.equal(s.review, 2);
});

test('progresso de ids que saíram do banco não quebra nem conta', () => {
  const old = {'g-velha': {seen: 3, right: 3, mastered: true, due: '2026-01-01', box: 4}, 'tx-9': {seen: 1, last: '2026-12-01', done: false, due: '2026-12-02'}};
  const prog = {...old, g0: {seen: 1, right: 1, due: '2026-12-01', box: 1}};
  const items = buildMix({testi: [], grammatica: gram, vocab: voc, cultura: []}, prog, TODAY, seeded(3));
  assert.equal(items.length, 15);
  assert.ok(items.every(q => !(q.id in old)));
  const st = Object.values(topicStats(gram, prog));
  assert.equal(st.reduce((a, t) => a + t.mastered, 0), 0);
  assert.equal(st.reduce((a, t) => a + t.seen, 0), 1);
});

test('treino do dia: no máximo metade de revisão em gramática e vocabulário', () => {
  const past = Object.fromEntries([...gram.slice(0, 20), ...voc.slice(0, 20)].map(q => [q.id, {streak: 1, due: TODAY, seen: 1, right: 1, mastered: false}]));
  const out = buildMix({grammatica: gram, vocab: voc, cultura: cult}, past, TODAY, seeded(6));
  const count = k => out.filter(q => q.id[0] === k && past[q.id]).length;
  assert.equal(out.length, 15);
  assert.equal(count('v'), 3);
  assert.equal(count('g'), 4);
});
