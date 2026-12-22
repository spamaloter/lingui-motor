import {test, beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../js/store.js';

const mem = {};
globalThis.localStorage = {getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }};

function fakeClaude(remote, {failSet} = {}) {
  const writes = [];
  const col = {
    get: async () => ({docs: Object.entries(remote).map(([id, d]) => ({id, exists: true, data: () => d}))}),
    doc: id => ({set: async p => { if (failSet) throw {code: failSet}; writes.push([id, p]); }}),
  };
  const db = {collection: () => col};
  const user = {id: async () => 'u1'};
  globalThis.claude = {use: async n => (n === 'db' ? db : n === 'user' ? user : null)};
  return writes;
}
const P = seen => ({streak: 0, due: '2026-12-21', seen, right: 0, mastered: false});

beforeEach(() => { for (const k of Object.keys(mem)) delete mem[k]; });

test('all() sobe para o banco o que só o aparelho tem de mais novo', async () => {
  mem['fr-gram-progress-v1'] = JSON.stringify({a: P(5), b: P(1)});
  const writes = fakeClaude({a: P(2), b: P(3)});
  const s = await openStore();
  const all = await s.all();
  assert.equal(all.a.seen, 5);
  assert.equal(all.b.seen, 3);
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(writes.map(w => w[0]), ['a']);
});

test('erro de rede ao gravar avisa', async () => {
  fakeClaude({}, {failSet: 'unavailable'});
  let warned = 0;
  const s = await openStore(() => warned++);
  await s.all();
  await s.put('x', P(1));
  assert.equal(warned, 1);
});

test('sem claude, fica local', async () => {
  delete globalThis.claude;
  const s = await openStore();
  assert.equal(s.kind, 'local');
  await s.put('x', P(1));
  assert.equal(JSON.parse(mem['fr-gram-progress-v1']).x.seen, 1);
});
