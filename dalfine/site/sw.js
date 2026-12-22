// Dalfine offline: guarda o app e as questões; a API (/api) vai sempre à rede.
const VERSION = '__VERSION__';
const FILES = __FILES__;
const SHELL = 'dalfine-' + VERSION;
const FONTS = 'dalfine-fonts';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('dalfine-') && k !== SHELL && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.startsWith('/api/')) return;
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const hit = await cache.match(req.mode === 'navigate' ? './' : req, {ignoreSearch: true});
      if (hit) return hit;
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
