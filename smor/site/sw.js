// Smør offline: guarda o app e as questões; a API (/api) vai sempre à rede.
const VERSION = '__VERSION__';
const FILES = __FILES__;
const SHELL = 'smor-' + VERSION;
const FONTS = 'smor-fonts';
const TALE = 'smor-tale';   // voz do app: guardada quando toca, fica entre versões

// O Safari pede o áudio em pedaços (Range) e recusa a resposta inteira.
async function part(res, range) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!m) return res;
  const buf = await res.arrayBuffer(), from = +m[1], to = Math.min(m[2] ? +m[2] : Infinity, buf.byteLength - 1);
  if (from > to) return new Response(null, {status: 416, headers: {'content-range': `bytes */${buf.byteLength}`}});
  return new Response(buf.slice(from, to + 1), {status: 206, headers: {
    'content-type': res.headers.get('content-type') || 'audio/mp4', 'accept-ranges': 'bytes', 'content-length': String(to - from + 1), 'content-range': `bytes ${from}-${to}/${buf.byteLength}`}});
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('smor-') && k !== SHELL && k !== FONTS && k !== TALE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.startsWith('/api/')) return;
    if (url.pathname.includes('/data/tale/')) {
      e.respondWith((async () => {
        const cache = await caches.open(TALE);
        let hit = await cache.match(url.pathname);
        if (!hit) { hit = await fetch(url.pathname); if (!hit.ok) return hit; await cache.put(url.pathname, hit.clone()); }
        return req.headers.has('range') ? part(hit, req.headers.get('range')) : hit;
      })().catch(() => Response.error()));
      return;
    }
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const hit = await cache.match(req.mode === 'navigate' ? './' : req, {ignoreSearch: true});
      if (hit) return req.headers.has('range') ? part(hit, req.headers.get('range')) : hit;
      try { return await fetch(req); } catch { return (await cache.match('./')) ?? Response.error(); }
    })());
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const cache = await caches.open(FONTS);
      const hit = await cache.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') cache.put(req, r.clone()); return r; }).catch(() => hit);
      return hit ?? net;
    })());
  }
});
