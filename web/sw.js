// Keeps a copy of the page on the phone so it opens with no signal. Map services are never stored here.
const CACHE = 'sukoon-/*VERSION*/', FILES = ['./', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sukoon-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  if (e.request.mode !== 'navigate') return e.respondWith(saved().then(r => r || fetch(e.request)));
  // The newest page when there is signal; the saved one when there is none or it is too slow.
  e.respondWith(Promise.race([fetch(e.request).then(r => r.ok ? r : Promise.reject()), new Promise((_, no) => setTimeout(no, 4000))]).catch(() => saved().then(r => r || caches.match('./')).then(r => r || fetch(e.request))));
});
