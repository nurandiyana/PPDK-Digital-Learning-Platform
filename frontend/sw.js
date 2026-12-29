// Service worker: keeps a copy of the app's files so the child interface still opens with no connection.
const CACHE = 'ppdk-shell-v3';

// Files to save at install time. Add the other members' pages and scripts here as they appear.
const PRECACHE = [
  '/src/offline/localStore.js',
  '/src/offline/syncQueue.js',
  '/src/offline/network.js',
  '/src/offline/syncManager.js',
  '/src/offline/registerSW.js',
  '/src/offline/performance.js',
  '/src/interfaces/child/index.html',
  '/src/interfaces/child/child.js',
  '/src/interfaces/child/child.css',
  '/src/interfaces/child/',
  '/src/interfaces/child/activity-theme.css',
  '/src/interfaces/child/art.js',
  '/src/interfaces/child/feedback.js',
  '/src/interfaces/child/rewards-ui.js',
  '/src/interfaces/child/favicon.png?v=2',
  '/src/services/apiClient.js',
  '/src/services/childProfile.js',
  '/src/activities/demo.html',
  '/src/activities/core/activity-base.js',
  '/src/activities/core/rewards.js',
  '/src/activities/core/activity-runner.js',
  '/src/activities/core/activity-loader.js',
  '/src/activities/core/activity-runner.css',
  '/src/shared/assets/logo.png',
  '/src/shared/assets/logo-mark.png',
];

// The list of activity files. Saving it, and every file in it, means a new activity
// works offline without editing this service worker.
const MANIFEST = '/api/learning/activities/manifest';

async function cacheActivities(cache) {
  const res = await fetch(MANIFEST);
  if (!res.ok) return;
  await cache.put(MANIFEST, res.clone());
  const { scripts } = await res.json();
  await Promise.allSettled(scripts.map((url) => cache.add(url)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // add files one by one, so one missing file does not break the whole install
      .then((cache) => Promise.allSettled([...PRECACHE.map((url) => cache.add(url)), cacheActivities(cache)]))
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
  // Only handle our own pages and files. The only API reply cached is the activity list.
  if (req.method !== 'GET' || url.origin !== location.origin || (url.pathname.startsWith('/api/') && url.pathname !== MANIFEST)) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/src/interfaces/child/index.html') : Response.error())))
  );
});