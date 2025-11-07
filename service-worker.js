const APP_CACHE = 'gdm-app-cache-v1';
const AUDIO_CACHE = 'gdm-audio-cache-v1';
const APP_FILES = [
  '/', '/index.html', '/manifest.json',
  '/Logo.png',
  '/icons/icon-192.png', '/icons/icon-512.png',
  // inclua também scripts/css externos se quiser cacheá-los aqui
];

self.addEventListener('install', (evt) => {
  evt.waitUntil(
    caches.open(APP_CACHE).then(cache => {
      return cache.addAll(APP_FILES.map(u => new Request(u, {cache: 'reload'})));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evt) => {
  evt.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== APP_CACHE && k !== AUDIO_CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (evt) => {
  const url = new URL(evt.request.url);

  // Strategy:
  // - If request is for audio path /music/, try cache first (audio cache), fallback to network.
  // - If request is for app shell, use cache-first.
  if(url.pathname.startsWith('/music/')) {
    evt.respondWith(
      caches.open(AUDIO_CACHE).then(async cache => {
        const cached = await cache.match(evt.request);
        if(cached) return cached;
        try {
          const resp = await fetch(evt.request);
          if(resp && resp.ok) {
            cache.put(evt.request, resp.clone()).catch(()=>{});
          }
          return resp;
        } catch (err) {
          // fallback: respond 503
          return new Response('Audio unavailable', { status: 503 });
        }
      })
    );
    return;
  }

  // app shell: cache-first then network
  evt.respondWith(
    caches.match(evt.request).then(resp => resp || fetch(evt.request).catch(()=> caches.match('/')))
  );
});
