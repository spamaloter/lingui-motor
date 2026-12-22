// Conta no aparelho: sessão, dono do progresso local, importação vinda do claude.ai.
export const PROGRESS_KEY = 'fr-gram-progress-v1';
const SESSION = 'dalfine-session';
const OWNER = 'dalfine-owner';
const PERSONAL = [PROGRESS_KEY, 'dalfine-dirty', 'dalfine-level', 'dalfine-track', OWNER];

const ls = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } },
  del: k => { try { localStorage.removeItem(k); } catch { /* sem armazenamento */ } },
};

export const session = {
  get() {
    try {
      const s = JSON.parse(ls.get(SESSION) || 'null');
      return s && typeof s.token === 'string' && typeof s.email === 'string' ? s : null;
    } catch { return null; }
  },
  set(s) { ls.set(SESSION, JSON.stringify({token: s.token, email: s.email})); },
  clear() { ls.del(SESSION); },
};

export function clearProgress() { for (const k of PERSONAL) ls.del(k); }

// Progresso de outra conta não passa para quem entra; progresso anônimo é somado à conta.
export function adoptOwner(email) {
  const owner = ls.get(OWNER);
  if (owner && owner !== email) clearProgress();
  ls.set(OWNER, email);
}

// Mesmas regras do servidor (server/api.js): id e tamanho.
const ID = /^[a-z0-9][a-z0-9._-]{0,79}$/i;
const advance = p => (p && typeof p.seen === 'number' ? p.seen : -1);
export function importProgress(text, local) {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('format');
  const merged = {...local};
  const changed = [];
  for (const [id, p] of Object.entries(data)) {
    if (!ID.test(id) || !p || typeof p !== 'object' || Array.isArray(p) || JSON.stringify(p).length > 2000) continue;
    const isConfig = !('seen' in p);
    if (isConfig ? merged[id] === undefined || id.startsWith('cfg-') : advance(p) > advance(merged[id])) {
      merged[id] = p;
      changed.push(id);
    }
  }
  return {merged, changed};
}
