// API do Dalfine (Cloudflare Pages Functions + D1): contas com e-mail e senha, progresso por pessoa.
const ITER = 100000;            // teto do PBKDF2 nos Workers (env.PBKDF2_ITER pode baixar)
const MAX_FAILS = 10;           // por conta + IP, a cada 15 minutos
const MAX_IP_LOGINS = 30;       // por IP, a cada 15 minutos
const MAX_IP_SIGNUPS = 10;      // por IP, a cada hora
const WINDOW = 15 * 60e3;
const SESSION_IDLE = 90 * 864e5;
const MAX_ITEMS = 3000;
const MAX_ITEM = 2000;
const MAX_BODY = 1_000_000;
const ID = /^[a-z0-9][a-z0-9._-]{0,79}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function pbkdf2(password, saltHex, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(saltHex.match(/../g), h => parseInt(h, 16));
  return hex(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt, iterations}, key, 256));
}
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
// Hash guardado como "iterações$hex", para poder mudar o custo sem invalidar contas antigas.
const iterOf = env => Math.min(ITER, Math.max(10000, Number(env?.PBKDF2_ITER) || ITER));
async function hashPassword(password, salt, iterations) { return `${iterations}$${await pbkdf2(password, salt, iterations)}`; }
async function checkPassword(password, salt, stored) {
  const [it, h] = stored.includes('$') ? stored.split('$') : [String(ITER), stored];
  return sameText(await pbkdf2(password, salt, Number(it)), h);
}
// Contador atômico: conta a tentativa ANTES de checar a senha, então rajadas paralelas também contam.
async function hit(db, key, limit, windowMs, now) {
  const row = await db.prepare(`INSERT INTO attempts (key, n, reset) VALUES (?1, 1, ?2 + ?3)
      ON CONFLICT(key) DO UPDATE SET
        n = CASE WHEN reset <= ?2 THEN 1 ELSE n + 1 END,
        reset = CASE WHEN reset <= ?2 THEN ?2 + ?3 ELSE reset END
      RETURNING n`).bind(key, now, windowMs).first();
  return row.n <= limit;
}
const ipOf = request => request.headers.get('cf-connecting-ip') || 'local';

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'},
});
const fail = (status, error) => json(status, {error});

async function readJson(request) {
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try { return JSON.parse(text || '{}'); } catch { return null; }
}
function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  return {email, password};
}

async function newSession(db, userId, now) {
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  await db.prepare('INSERT INTO sessions (token_hash, user_id, created, last) VALUES (?1, ?2, ?3, ?3)')
    .bind(await sha256(token), userId, now).run();
  return token;
}
async function sessionUser(request, db, now) {
  const m = /^Bearer (\S{20,200})$/.exec(request.headers.get('authorization') ?? '');
  if (!m) return null;
  const th = await sha256(m[1]);
  const row = await db.prepare('SELECT u.id, u.email, s.last FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?1 AND s.last > ?2')
    .bind(th, now - SESSION_IDLE).first();
  if (!row) return null;
  if (now - row.last > 3600e3) await db.prepare('UPDATE sessions SET last = ?2 WHERE token_hash = ?1').bind(th, now).run();
  return {id: row.id, email: row.email, th};
}

async function signup(request, db, now, env) {
  const {email, password} = credentials(await readJson(request));
  if (email.length > 254 || !EMAIL.test(email)) return fail(400, 'bad_email');
  if (password.length < 8 || password.length > 200) return fail(400, 'weak_password');
  if (!await hit(db, 'signup:' + ipOf(request), MAX_IP_SIGNUPS, 3600e3, now)) return fail(429, 'locked');
  if (await db.prepare('SELECT 1 FROM users WHERE email = ?1').bind(email).first()) return fail(409, 'exists');
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await hashPassword(password, salt, iterOf(env));
  const r = await db.prepare('INSERT INTO users (email, salt, hash, created) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(email) DO NOTHING')
    .bind(email, salt, hash, now).run();
  if (!r.meta.changes) return fail(409, 'exists');
  const user = await db.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first();
  return json(200, {email, token: await newSession(db, user.id, now)});
}

async function login(request, db, now) {
  const {email, password} = credentials(await readJson(request));
  const ip = ipOf(request);
  const acct = `login:${email}|${ip}`;
  if (!await hit(db, 'ip:' + ip, MAX_IP_LOGINS, WINDOW, now) || !await hit(db, acct, MAX_FAILS, WINDOW, now)) return fail(429, 'locked');
  const user = email ? await db.prepare('SELECT id, salt, hash FROM users WHERE email = ?1').bind(email).first() : null;
  if (!user || !await checkPassword(password, user.salt, user.hash)) return fail(401, 'wrong');
  await db.prepare('DELETE FROM attempts WHERE key = ?1 OR reset <= ?2').bind(acct, now).run();
  await db.prepare('DELETE FROM sessions WHERE user_id = ?1 AND last <= ?2').bind(user.id, now - SESSION_IDLE).run();
  return json(200, {email, token: await newSession(db, user.id, now)});
}

async function putProgress(request, db, user, now) {
  const body = await readJson(request);
  const items = body?.items;
  if (!items || typeof items !== 'object' || Array.isArray(items)) return fail(400, 'bad_items');
  const entries = Object.entries(items);
  if (entries.length > MAX_ITEMS) return fail(400, 'too_many');
  const good = {}, rejected = [];
  for (const [id, v] of entries) {
    if (!ID.test(id) || !v || typeof v !== 'object' || Array.isArray(v) || JSON.stringify(v).length > MAX_ITEM) rejected.push(id);
    else good[id] = v;
  }
  const n = Object.keys(good).length;
  if (n) {
    // Uma instrução só (limite de consultas do plano grátis). Questão só é gravada se não tiver
    // menos respostas que a do servidor; configuração (sem "seen") sempre é gravada.
    await db.prepare(`INSERT INTO progress (user_id, qid, data, updated)
        SELECT ?1, key, value, ?2 FROM json_each(?3) WHERE true
        ON CONFLICT(user_id, qid) DO UPDATE SET data = excluded.data, updated = excluded.updated
        WHERE coalesce(json_extract(excluded.data, '$.seen'), -1) >= coalesce(json_extract(progress.data, '$.seen'), -1)`)
      .bind(user.id, now, JSON.stringify(good)).run();
  }
  return json(200, {saved: n, rejected});
}

async function getProgress(db, user) {
  const {results} = await db.prepare('SELECT qid, data FROM progress WHERE user_id = ?1').bind(user.id).all();
  const items = {};
  for (const r of results) { try { items[r.qid] = JSON.parse(r.data); } catch { /* linha corrompida: ignora */ } }
  return json(200, {items});
}

export async function handle(request, env, now = Date.now()) {
  const db = env.DB;
  const path = new URL(request.url).pathname.replace(/\/+$/, '');
  const route = `${request.method} ${path}`;
  try {
    if (route === 'POST /api/signup') return await signup(request, db, now, env);
    if (route === 'POST /api/login') return await login(request, db, now);
    if (!['GET /api/me', 'POST /api/logout', 'GET /api/progress', 'PUT /api/progress'].includes(route)) return fail(404, 'not_found');
    const user = await sessionUser(request, db, now);
    if (!user) return fail(401, 'unauthorized');
    if (route === 'GET /api/me') return json(200, {email: user.email});
    if (route === 'POST /api/logout') {
      await db.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(user.th).run();
      return json(200, {ok: true});
    }
    if (route === 'GET /api/progress') return await getProgress(db, user);
    return await putProgress(request, db, user, now);
  } catch (e) {
    return fail(500, 'server');
  }
}
