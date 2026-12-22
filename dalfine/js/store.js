// Progresso: banco da página (privado por pessoa) com cópia no navegador.
// Sem banco (offline, fora do claude.ai, mais de 10 s sem resposta) → só navegador.
// onWarn() é chamado quando algo não pôde ser gravado no banco.
const KEY = 'fr-gram-progress-v1';
const TERMINAL = ['invalid_argument', 'revoked', 'not_granted', 'quota_exceeded', 'capability_disabled', 'capability_removed'];

export function loadLocal() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
function saveLocal(map) {
  try { localStorage.setItem(KEY, JSON.stringify(map)); } catch { /* sem armazenamento */ }
}
const timeout = (ms, v) => new Promise(r => setTimeout(() => r(v), ms));

// Site: opts.remote = {list(), saveMany(items)}; respostas vão em lote e o que não subiu fica
// guardado em 'dalfine-dirty' até a próxima chance (outra resposta, rede de volta, nova abertura).
const DIRTY = 'dalfine-dirty';
const loadDirty = () => { try { return new Set(JSON.parse(localStorage.getItem(DIRTY) || '[]')); } catch { return new Set(); } };
const saveDirty = set => { try { localStorage.setItem(DIRTY, JSON.stringify([...set])); } catch { /* sem armazenamento */ } };
const CHUNK = 2500;

function openRemoteStore(onWarn, remote, {delay = 1500, onAuthLost = () => {}} = {}) {
  let local = loadLocal();
  const dirty = loadDirty();
  let timer = null, waiters = [], flying = Promise.resolve(), closed = false;
  // Um store fechado (logout, troca de conta) não grava mais nada nem avisa ninguém.
  const keep = () => { if (!closed) { saveLocal(local); saveDirty(dirty); } };
  const failed = e => { if (closed) return; if (e?.code === 'unauthorized') onAuthLost(); onWarn(); };
  const seenOf = p => (typeof p?.seen === 'number' ? p.seen : 0);

  function flush() {
    clearTimeout(timer); timer = null;
    const done = waiters; waiters = [];
    flying = flying.then(async () => {
      const ids = [...dirty];
      for (let i = 0; i < ids.length && !closed; i += CHUNK) {
        const items = Object.fromEntries(ids.slice(i, i + CHUNK).filter(id => local[id] !== undefined).map(id => [id, local[id]]));
        if (!Object.keys(items).length) continue;
        let rejected = [];
        try {
          rejected = (await remote.saveMany(items))?.rejected ?? [];
        } catch (e) {
          if (e?.status !== 400) throw e;
          rejected = Object.keys(items);   // lote recusado de vez: não insistir para sempre
        }
        for (const id of Object.keys(items)) if (local[id] === items[id]) dirty.delete(id);
        for (const id of rejected) dirty.delete(id);
        keep();
      }
    }).catch(failed);
    flying.then(() => done.forEach(r => r()));
    return flying;
  }
  const store = {
    kind: 'cloud',
    async all() {
      try {
        const got = await remote.list();
        const merged = {...got};
        for (const [id, p] of Object.entries(local)) {
          if (!(id in got) || seenOf(p) > seenOf(got[id]) || (dirty.has(id) && seenOf(p) === seenOf(got[id]))) { merged[id] = p; dirty.add(id); }
          else dirty.delete(id);
        }
        local = merged;
        keep();
        if (dirty.size) flush();
      } catch (e) { failed(e); }
      return local;
    },
    put(id, p) {
      local = {...local, [id]: p};
      dirty.add(id);
      keep();
      return new Promise(r => {
        waiters.push(r);
        clearTimeout(timer);
        timer = setTimeout(flush, delay);
      });
    },
    putMany(items) {
      local = {...local, ...items};
      for (const id of Object.keys(items)) dirty.add(id);
      keep();
      return flush();
    },
    flush,
    pending: () => dirty.size,
    close() { closed = true; clearTimeout(timer); timer = null; waiters.forEach(r => r()); waiters = []; },
  };
  return store;
}

export async function openStore(onWarn = () => {}, opts = {}) {
  if (opts.remote) return openRemoteStore(onWarn, opts.remote, opts);
  if (opts.localOnly) return openLocalStore();
  let local = loadLocal();
  const ready = (async () => {
    const c = globalThis.claude;
    if (!c?.use) return null;
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
    if (!db || !user) return null;
    const uid = await user.id();
    return uid ? db.collection('data/users/' + uid) : null;
  })().catch(() => null);
  let col = await Promise.race([ready, timeout(10000, null)]);
  const queues = {};

  const store = {
    kind: col ? 'db' : 'local',
    async all() {
      if (!col) return local;
      try {
        const snap = await Promise.race([col.get(), timeout(10000, null)]);
        if (!snap) throw new Error('timeout');
        const remote = {};
        for (const d of snap.docs) if (d.exists) remote[d.id] = {...d.data()};
        const ahead = Object.keys(local).filter(id => (local[id].seen ?? 0) > (remote[id]?.seen ?? 0));
        const merged = {...local, ...remote};
        for (const id of ahead) merged[id] = local[id];
        local = merged;
        saveLocal(local);
        for (const id of ahead) store.put(id, local[id]);
      } catch (e) { stop(); }
      return local;
    },
    put(id, p) {
      local = {...local, [id]: p};
      saveLocal(local);
      if (!col) return Promise.resolve();
      const c = col;
      queues[id] = (queues[id] || Promise.resolve())
        .then(() => c.doc(id).set(p))
        .catch(e => { if (TERMINAL.includes(e?.code)) stop(); else onWarn(); });
      return queues[id];
    },
  };
  function stop() {
    if (!col) return;
    col = null;
    store.kind = 'local';
    onWarn();
  }
  return store;
}

// Site sem conta: só o aparelho.
function openLocalStore() {
  let local = loadLocal();
  return {
    kind: 'local',
    async all() { return local; },
    put(id, p) { local = {...local, [id]: p}; saveLocal(local); return Promise.resolve(); },
    putMany(items) { local = {...local, ...items}; saveLocal(local); return Promise.resolve(); },
    flush: () => Promise.resolve(),
    pending: () => 0,
    close() {},
  };
}
