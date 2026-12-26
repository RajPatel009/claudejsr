/* Keeps the site working on slow or no internet. Newest files first, saved copy if that fails. */
const V = 'jsr-1', FILES = ['./', 'index.html', 'style.css', 'icon.svg', 'manifest.webmanifest', 'fonts/anek-latin.woff2', 'fonts/anek-rupee.woff2', ...['engine', 'config', 'data', 'ui', 'store', 'map', 'bill', 'admin', 'app'].map(f => 'js/' + f + '.js')];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('jsr-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(V), saved = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!saved) return net;
    try { return await Promise.race([net, new Promise((_, no) => setTimeout(no, 3000))]); } catch { return saved; }
  })());
});
