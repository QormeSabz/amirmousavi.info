// Keeps the site usable offline and opens saved pages without waiting for the network.
const NAME = 'site-13560de091';
const PAGES = ["/","/research","/publications","/teaching","/service","/education","/awards","/news","/gallery","/about","/offline","/assets/app.3a86656a.js","/assets/plex-sans.b8fb3171.woff2","/assets/literata.208c3964.woff2"];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(PAGES.map((p) => new Request(p, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k != NAME) await caches.delete(k);
  await self.registration.navigationPreload?.enable();
  await self.clients.claim();
})()));

const save = async (request, response) => {
  if (response.ok && response.type == 'basic') (await caches.open(NAME)).put(request, response.clone());
  return response;
};
// A page seen before opens at once from the cache; the copy from the server replaces it for the next visit.
async function page(e) {
  const fresh = (async () => save(e.request, (await e.preloadResponse) || (await fetch(e.request))))();
  e.waitUntil(fresh.catch(() => {}));
  return (await caches.match(e.request, { ignoreSearch: true })) || fresh.catch(() => caches.match('/offline'));
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method != 'GET' || url.origin != location.origin || url.pathname.endsWith('.pdf')) return;
  if (e.request.mode == 'navigate') return e.respondWith(page(e));
  if (url.pathname.startsWith('/assets/')) e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((f) => save(e.request, f))));
});
