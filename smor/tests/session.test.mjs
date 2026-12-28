import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allowedLevels, buildMix, MIX, pickTwin} from '../js/session.js';
const T = '2026-12-28';
const seeded = s => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
const mk = (track, n) => Array.from({length: n}, (_, i) => ({id: `${track}${i}`, track, topic: 'ab'[i % 2], point: 'ab'[i % 2], level: 'A2'}));
const banks = Object.fromEntries(Object.keys(MIX).map(k => [k, mk(k, 40)]));
const count = out => Object.fromEntries(Object.keys(MIX).map(k => [k, out.filter(q => q.track === k).length]));
test('treino do dia segue a mistura, sem repetir', () => {
  const out = buildMix(banks, {}, T, seeded(1));
  assert.deepEqual(count(out), MIX);
  assert.equal(new Set(out.map(q => q.id)).size, 15);
});
test('sem voz (sons vazios): os outros completam 15', () => {
  const out = buildMix({...banks, lyde: []}, {}, T, seeded(2));
  assert.equal(new Set(out.map(q => q.id)).size, 15);
  assert.equal(count(out).lyde, 0);
});
test('bancos pequenos ou vazios não quebram', () => { assert.deepEqual(buildMix({}, {}, T), []); assert.equal(buildMix({ord: mk('ord', 2)}, {}, T).length, 2); });
test('revisão ocupa no máximo metade enquanto há novas', () => {
  const p = Object.fromEntries(banks.saet.slice(0, 20).map(q => [q.id, {streak: 1, due: T, seen: 1, right: 1}]));
  assert.equal(buildMix(banks, p, T, seeded(3)).filter(q => p[q.id]).length, Math.ceil(MIX.saet / 2));
});
test('nível seguinte abre com 70% visto', () => {
  const qs = [...mk('a', 10), {id: 'z', level: 'B1'}];
  assert.ok(!allowedLevels(qs, {}, 'A2').has('B1'));
  assert.ok(allowedLevels(qs, Object.fromEntries(qs.slice(0, 7).map(q => [q.id, {seen: 1}])), 'A2').has('B1'));
});
test('gêmea: outra questão do mesmo som', () => { const t = pickTwin(banks.lyde, {}, banks.lyde[0], T, seeded(4)); assert.equal(t.point, 'a'); assert.notEqual(t.id, 'lyde0'); });
