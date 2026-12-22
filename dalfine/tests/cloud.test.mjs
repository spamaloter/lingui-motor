import {test, beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../js/store.js';
import {adoptOwner, clearProgress, importProgress, session} from '../js/account.js';
import {cloudApi} from '../js/cloud.js';
import {handle} from '../server/api.js';
import {fakeD1} from './d1fake.mjs';

const mem = {};
globalThis.localStorage = {getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; }};
const P = seen => ({streak: 0, due: '2026-12-21', seen, right: 0, mastered: false});
const KEY = 'fr-gram-progress-v1';
beforeEach(() => { for (const k of Object.keys(mem)) delete mem[k]; });

function fakeRemote(data = {}, {failSave, failList} = {}) {
  const saves = [];
  return {
    saves, data,
    async list() { if (failList) throw failList; return {...data}; },
    async saveMany(items) { if (failSave) throw failSave; saves.push(Object.keys(items).sort()); Object.assign(data, items); },
  };
}

test('all() traz o remoto e sobe o que só o aparelho tem ou tem mais novo', async () => {
  mem[KEY] = JSON.stringify({a: P(5), b: P(1), solo: P(1)});
  const r = fakeRemote({a: P(2), b: P(3), c: P(1)});
  const s = await openStore(() => {}, {remote: r, delay: 0});
  const all = await s.all();
  assert.deepEqual([all.a.seen, all.b.seen, all.c.seen, all.solo.seen], [5, 3, 1, 1]);
  await s.flush();
  assert.deepEqual(r.saves, [['a', 'solo']]);
});

test('put agrupa várias respostas num envio só', async () => {
  const r = fakeRemote();
  const s = await openStore(() => {}, {remote: r, delay: 5});
  await s.all();
  s.put('x', P(1));
  await s.put('y', P(1));
  assert.deepEqual(r.saves, [['x', 'y']]);
});

test('sem rede: avisa, guarda a pendência e sobe na próxima abertura', async () => {
  let warned = 0;
  const off = fakeRemote({}, {failSave: {code: 'network'}});
  const s1 = await openStore(() => warned++, {remote: off, delay: 0});
  await s1.all();
  await s1.put('cfg-level', {level: 'C1'});
  assert.equal(warned, 1);
  const on = fakeRemote({'cfg-level': {level: 'B2'}});
  const s2 = await openStore(() => {}, {remote: on, delay: 0});
  const all = await s2.all();
  await s2.flush();
  assert.equal(all['cfg-level'].level, 'C1');
  assert.deepEqual(on.saves, [['cfg-level']]);
  assert.equal(on.data['cfg-level'].level, 'C1');
});

test('token recusado chama onAuthLost', async () => {
  let lost = 0;
  const r = fakeRemote({}, {failList: {code: 'unauthorized'}});
  const s = await openStore(() => {}, {remote: r, delay: 0, onAuthLost: () => lost++});
  await s.all();
  assert.equal(lost, 1);
});

test('adoptOwner apaga o progresso de outra conta, mas soma o anônimo', () => {
  mem[KEY] = JSON.stringify({a: P(1)});
  mem['dalfine-level'] = 'C1';
  adoptOwner('ana@ex.com');
  assert.ok(mem[KEY], 'anônimo fica para ser somado');
  adoptOwner('ana@ex.com');
  assert.ok(mem[KEY]);
  adoptOwner('bia@ex.com');
  assert.equal(mem[KEY], undefined);
  assert.equal(mem['dalfine-level'], undefined);
  assert.equal(mem['dalfine-owner'], 'bia@ex.com');
});

test('clearProgress e session.clear limpam tudo da pessoa', () => {
  session.set({token: 't'.repeat(43), email: 'ana@ex.com'});
  assert.equal(session.get().email, 'ana@ex.com');
  mem[KEY] = '{}'; mem['dalfine-dirty'] = '[]'; mem['dalfine-owner'] = 'ana@ex.com';
  clearProgress(); session.clear();
  assert.deepEqual(Object.keys(mem), []);
});

test('importProgress fica com o mais avançado e recusa texto ruim', () => {
  const {merged, changed} = importProgress(JSON.stringify({a: P(4), b: P(1), 'cfg-level': {level: 'C1'}}), {a: P(2), b: P(3)});
  assert.deepEqual([merged.a.seen, merged.b.seen, merged['cfg-level'].level], [4, 3, 'C1']);
  assert.deepEqual(changed.sort(), ['a', 'cfg-level']);
  assert.throws(() => importProgress('pas du json', {}));
  assert.throws(() => importProgress('[1,2]', {}));
});

test('cloudApi conversa com o servidor de verdade (signup, envio, leitura, erro)', async () => {
  const env = {DB: fakeD1()};
  const f = (url, init) => handle(new Request('https://dalfine.test' + url, init), env);
  const api = cloudApi({fetch: f});
  const {token, email} = await api.signup('ana@ex.com', 'baguette42');
  assert.equal(email, 'ana@ex.com');
  const remote = api.remote(token);
  await remote.saveMany({a: P(2)});
  assert.deepEqual(await remote.list(), {a: P(2)});
  await assert.rejects(api.login('ana@ex.com', 'mauvais!!'), e => e.code === 'wrong');
  await assert.rejects(cloudApi({fetch: async () => { throw new TypeError('offline'); }}).me(token), e => e.code === 'network');
});

test('revisão: item recusado pelo servidor sai das pendências', async () => {
  const r = fakeRemote();
  r.saveMany = async items => { r.saves.push(Object.keys(items).sort()); return {saved: 1, rejected: ['mau id']}; };
  const s = await openStore(() => {}, {remote: r, delay: 0});
  await s.all();
  await s.putMany({'mau id': {level: 'x'}, ok: P(1)});
  assert.equal(s.pending(), 0);
});

test('revisão: pendência com seen menor que o do servidor perde para o servidor', async () => {
  mem[KEY] = JSON.stringify({x: P(3)});
  mem['dalfine-dirty'] = JSON.stringify(['x']);
  const r = fakeRemote({x: P(5)});
  const s = await openStore(() => {}, {remote: r, delay: 0});
  const all = await s.all();
  assert.equal(all.x.seen, 5);
  assert.equal(s.pending(), 0);
});

test('revisão: store fechado não regrava pendências nem chama onAuthLost', async () => {
  let lost = 0;
  const r = fakeRemote({}, {failSave: {code: 'unauthorized'}});
  const s = await openStore(() => {}, {remote: r, delay: 30, onAuthLost: () => lost++});
  await s.all();
  s.put('x', P(1));
  s.close();
  clearProgress();
  await new Promise(res => setTimeout(res, 60));
  assert.equal(mem['dalfine-dirty'], undefined);
  assert.equal(lost, 0);
});

test('revisão: importProgress ignora id fora do padrão e item grande', () => {
  const {changed} = importProgress(JSON.stringify({'Hello World': P(1), big: {x: 'y'.repeat(3000)}, ok: P(1)}), {});
  assert.deepEqual(changed, ['ok']);
});
