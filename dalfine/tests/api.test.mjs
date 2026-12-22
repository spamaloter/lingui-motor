import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../server/api.js';
import {fakeD1} from './d1fake.mjs';

const T0 = Date.UTC(2026, 11, 21);
function client(env = {DB: fakeD1()}) {
  return async (method, path, body, token, now = T0) => {
    const headers = {'content-type': 'application/json'};
    if (token) headers.authorization = 'Bearer ' + token;
    const req = new Request('https://dalfine.test' + path, {method, headers, body: body === undefined ? undefined : JSON.stringify(body)});
    const res = await handle(req, env, now);
    return {status: res.status, body: await res.json()};
  };
}
const P = seen => ({streak: 1, due: '2026-12-22', seen, right: 1, mastered: false});

test('signup cria conta, devolve token e /me responde', async () => {
  const api = client();
  const r = await api('POST', '/api/signup', {email: ' Ana@Ex.com ', password: 'baguette42'});
  assert.equal(r.status, 200);
  assert.equal(r.body.email, 'ana@ex.com');
  assert.ok(r.body.token.length >= 40);
  const me = await api('GET', '/api/me', undefined, r.body.token);
  assert.deepEqual(me.body, {email: 'ana@ex.com'});
});

test('signup recusa e-mail repetido, e-mail inválido e senha curta', async () => {
  const api = client();
  await api('POST', '/api/signup', {email: 'ana@ex.com', password: 'baguette42'});
  assert.equal((await api('POST', '/api/signup', {email: 'ANA@ex.com', password: 'autrechose1'})).body.error, 'exists');
  assert.equal((await api('POST', '/api/signup', {email: 'pas-un-mail', password: 'baguette42'})).body.error, 'bad_email');
  assert.equal((await api('POST', '/api/signup', {email: 'bo@ex.com', password: 'court'})).body.error, 'weak_password');
});

test('login: senha errada recusa; 10 erros bloqueiam 15 minutos', async () => {
  const api = client();
  await api('POST', '/api/signup', {email: 'ana@ex.com', password: 'baguette42'});
  const bad = await api('POST', '/api/login', {email: 'ana@ex.com', password: 'mauvais!!'});
  assert.equal(bad.status, 401);
  assert.equal(bad.body.error, 'wrong');
  for (let i = 0; i < 9; i++) await api('POST', '/api/login', {email: 'ana@ex.com', password: 'mauvais!!'});
  const locked = await api('POST', '/api/login', {email: 'ana@ex.com', password: 'baguette42'});
  assert.equal(locked.status, 429);
  const later = await api('POST', '/api/login', {email: 'ana@ex.com', password: 'baguette42'}, undefined, T0 + 16 * 60e3);
  assert.equal(later.status, 200);
  assert.ok(later.body.token);
});

test('login de e-mail inexistente dá o mesmo erro da senha errada', async () => {
  const r = await client()('POST', '/api/login', {email: 'nadie@ex.com', password: 'baguette42'});
  assert.equal(r.status, 401);
  assert.equal(r.body.error, 'wrong');
});

test('progresso: grava em lote, lê de volta e fica separado por pessoa', async () => {
  const api = client();
  const a = (await api('POST', '/api/signup', {email: 'ana@ex.com', password: 'baguette42'})).body.token;
  const b = (await api('POST', '/api/signup', {email: 'bia@ex.com', password: 'croissant7'})).body.token;
  assert.equal((await api('PUT', '/api/progress', {items: {'g1-x-01': P(1), 'cfg-level': {level: 'C1'}}}, a)).status, 200);
  await api('PUT', '/api/progress', {items: {'g1-x-01': P(3)}}, a);
  const got = await api('GET', '/api/progress', undefined, a);
  assert.deepEqual(got.body.items, {'g1-x-01': P(3), 'cfg-level': {level: 'C1'}});
  assert.deepEqual((await api('GET', '/api/progress', undefined, b)).body.items, {});
});

test('progresso exige token válido; logout invalida o token', async () => {
  const api = client();
  assert.equal((await api('GET', '/api/progress')).status, 401);
  assert.equal((await api('GET', '/api/progress', undefined, 'faux')).status, 401);
  const t = (await api('POST', '/api/signup', {email: 'ana@ex.com', password: 'baguette42'})).body.token;
  await api('POST', '/api/logout', {}, t);
  assert.equal((await api('GET', '/api/me', undefined, t)).status, 401);
});

test('progresso recusa id estranho, item grande e lote grande demais', async () => {
  const api = client();
  const t = (await api('POST', '/api/signup', {email: 'ana@ex.com', password: 'baguette42'})).body.token;
  assert.deepEqual((await api('PUT', '/api/progress', {items: {'<script>': P(1)}}, t)).body.rejected, ['<script>']);
  assert.deepEqual((await api('PUT', '/api/progress', {items: {a: {x: 'y'.repeat(3000)}}}, t)).body.rejected, ['a']);
  const many = Object.fromEntries(Array.from({length: 3001}, (_, i) => ['q' + i, P(1)]));
  assert.equal((await api('PUT', '/api/progress', {items: many}, t)).status, 400);
  assert.equal((await api('PUT', '/api/progress', {items: 'nope'}, t)).status, 400);
});

test('rota desconhecida dá 404', async () => {
  assert.equal((await client()('GET', '/api/rien')).status, 404);
});

test('revisão: 40 senhas erradas em paralelo ainda bloqueiam a conta', async () => {
  const api = client();
  await api('POST', '/api/signup', {email: 'ana@ex.com', password: 'baguette42'});
  await Promise.all(Array.from({length: 40}, () => api('POST', '/api/login', {email: 'ana@ex.com', password: 'mauvais!!'})));
  assert.equal((await api('POST', '/api/login', {email: 'ana@ex.com', password: 'baguette42'})).status, 429);
});

test('revisão: o mesmo IP não passa de 30 tentativas de login em 15 minutos', async () => {
  const api = client();
  for (let i = 0; i < 30; i++) await api('POST', '/api/login', {email: `x${i}@ex.com`, password: 'baguette42'});
  assert.equal((await api('POST', '/api/login', {email: 'y@ex.com', password: 'baguette42'})).status, 429);
});

test('revisão: o PUT pula itens inválidos e diz quais recusou', async () => {
  const api = client();
  const t = (await api('POST', '/api/signup', {email: 'ana@ex.com', password: 'baguette42'})).body.token;
  const r = await api('PUT', '/api/progress', {items: {'Hello World': P(1), ok: P(1), big: {x: 'y'.repeat(3000)}}}, t);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.rejected.sort(), ['Hello World', 'big']);
  assert.deepEqual(Object.keys((await api('GET', '/api/progress', undefined, t)).body.items), ['ok']);
});

test('revisão: aparelho atrasado não apaga progresso mais avançado', async () => {
  const api = client();
  const t = (await api('POST', '/api/signup', {email: 'ana@ex.com', password: 'baguette42'})).body.token;
  await api('PUT', '/api/progress', {items: {x: P(5), 'cfg-level': {level: 'B2'}}}, t);
  await api('PUT', '/api/progress', {items: {x: P(3), 'cfg-level': {level: 'C1'}}}, t);
  const got = (await api('GET', '/api/progress', undefined, t)).body.items;
  assert.equal(got.x.seen, 5);
  assert.equal(got['cfg-level'].level, 'C1');
});

test('revisão: sessão parada há mais de 90 dias expira', async () => {
  const api = client();
  const t = (await api('POST', '/api/signup', {email: 'ana@ex.com', password: 'baguette42'})).body.token;
  assert.equal((await api('GET', '/api/me', undefined, t, T0 + 89 * 864e5)).status, 200);
  assert.equal((await api('GET', '/api/me', undefined, t, T0 + 89 * 864e5 + 91 * 864e5)).status, 401);
});
