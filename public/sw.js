// Keeps the game's files so it opens fast and without internet.
//   the page            always from the internet when there is some, else the kept one
//   /assets/ (hashed)   never change: kept ones are used at once
//   models, pictures    the kept one at once, a fresh copy is fetched behind it for next time
const CACHE = 'blob-volley-1';
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('blob-volley-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

async function keep(req, res) {
  if (res.ok || res.type === 'opaque') await (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const { request: req } = e;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  if (req.method !== 'GET' || (!own && !FONTS.includes(url.hostname))) return; // online matches pass untouched
  if (req.mode === 'navigate') {
    const page = new URL('./', location).href; // one kept page, whatever is behind the "?"
    e.respondWith(fetch(req).then((res) => keep(page, res)).catch(async () => (await caches.match(page)) ?? Response.error()));
    return;
  }
  e.respondWith((async () => {
    const kept = await caches.match(req);
    if (kept && url.pathname.includes('/assets/')) return kept;
    const fresh = fetch(req).then((res) => keep(req, res));
    if (!kept) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return kept;
  })());
});
