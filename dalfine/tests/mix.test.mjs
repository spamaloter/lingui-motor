import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCulture, buildMix, MIX} from '../js/session.js';
import {recordCulture} from '../js/srs.js';

const TODAY = '2026-12-21';
function seeded(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}
const ids = qs => qs.map(q => q.id);
const gram = Array.from({length: 40}, (_, i) => ({id: `g${i}`, topic: ['a', 'b'][i % 2], level: 'B1', type: 'lacuna'}));
const voc = Array.from({length: 40}, (_, i) => ({id: `v${i}`, topic: 't', track: 'vocab', type: 'sens', band: 'frequent', freq: 40 - i}));
const cult = Array.from({length: 10}, (_, i) => ({id: `c${i}`, family: ['x', 'y'][i % 2], track: 'culture', type: 'culture'}));

test('treino do dia: 7 + 6 + 2, em blocos nessa ordem', () => {
  assert.deepEqual(MIX, {grammaire: 7, vocab: 6, culture: 2});
  const out = buildMix({grammaire: gram, vocab: voc, culture: cult}, {}, TODAY, seeded(1));
  assert.equal(out.length, 15);
  const kinds = out.map(q => q.id[0]).join('');
  assert.equal(kinds, 'ggggggg' + 'vvvvvv' + 'cc');
});

test('treino do dia: banco de cultura vazio passa as vagas para a gramática', () => {
  const out = buildMix({grammaire: gram, vocab: voc, culture: []}, {}, TODAY, seeded(2));
  assert.equal(out.length, 15);
  assert.equal(out.filter(q => q.id[0] === 'g').length, 9);
});

test('treino do dia: revisões vencidas da gramática entram no bloco dela', () => {
  const progress = {g5: {streak: 0, due: '2026-12-01', seen: 1, right: 0, mastered: false}};
  const out = ids(buildMix({grammaire: gram, vocab: voc, culture: cult}, progress, TODAY, seeded(3)));
  assert.ok(out.slice(0, 7).includes('g5'));
});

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

test('treino do dia: no máximo metade de revisão em gramática e vocabulário', () => {
  const past = Object.fromEntries([...gram.slice(0, 20), ...voc.slice(0, 20)].map(q => [q.id, {streak: 1, due: TODAY, seen: 1, right: 1, mastered: false}]));
  const out = buildMix({grammaire: gram, vocab: voc, culture: cult}, past, TODAY, seeded(6));
  const count = k => out.filter(q => q.id[0] === k && past[q.id]).length;
  assert.equal(out.length, 15);
  assert.equal(count('v'), 3);
  assert.equal(count('g'), 4);
});
