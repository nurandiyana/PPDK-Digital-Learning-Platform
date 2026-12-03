// Service worker: keeps a copy of the app's files so the child interface still opens with no connection.
const CACHE = 'ppdk-shell-v1';

// Files to save at install time. Add the other members' pages and scripts here as they appear.
const PRECACHE = [
  '/',
  '/test-cache.html',
  '/src/offline/localStore.js',
  '/src/offline/syncQueue.js',
  '/src/offline/network.js',
  '/src/offline/syncManager.js',
  '/src/offline/registerSW.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // add files one by one, so one missing file does not break the whole install
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Only handle our own pages and files. Never cache API calls.
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/') : Response.error())))
  );
});