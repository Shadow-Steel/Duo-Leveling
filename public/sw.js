// Keeps a copy of the app on the phone so it opens without a signal.
// Pages: try the network first (so updates arrive), fall back to the saved copy.
// Bundles, fonts and images: their names change with every build, so the saved copy is used first.
const CACHE = 'duo-leveling-v1';
const SHELL = './';
const FIGURE = './three-r128.min.js'; // the 3D figure in the technique guides
const SLOW_MS = 4000;

const bundlesIn = (html) =>
  [...html.matchAll(/(?:src|href)="([^"]*\/_expo\/[^"]+)"/g)].map((m) => new URL(m[1], self.registration.scope).href);

// Save the page only once everything it needs is saved too, so the copy always works.
async function saveShell(response) {
  const cache = await caches.open(CACHE);
  const bundles = bundlesIn(await response.clone().text());
  await Promise.all(bundles.map(async (url) => (await cache.match(url)) || cache.add(url)));
  await cache.put(SHELL, response);
  for (const req of await cache.keys())
    if (req.url.includes('/_expo/static/js/') && !bundles.includes(req.url)) await cache.delete(req);
}

// Without it the guides show still pictures, so the app doesn't wait for it to be saved.
const saveFigure = async () => {
  const cache = await caches.open(CACHE);
  if (!(await cache.match(FIGURE))) await cache.add(FIGURE);
};

self.addEventListener('install', (e) => {
  e.waitUntil(
    fetch(SHELL, { cache: 'no-cache' })
      .then((r) => (r.ok ? saveShell(r) : Promise.reject(new Error(`Status ${r.status}`))))
      .then(() => self.skipWaiting()),
  );
  e.waitUntil(saveFigure().catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('duo-leveling-') && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

async function page(e) {
  const saved = await caches.match(SHELL);
  const network = fetch(e.request).then((r) => {
    if (r.ok) e.waitUntil(saveShell(r.clone()).catch(() => {}));
    return r;
  });
  if (!saved) return network;
  const slow = new Promise((resolve) => setTimeout(() => resolve(saved), SLOW_MS));
  return Promise.race([network.then((r) => (r.ok ? r : saved)).catch(() => saved), slow]);
}

async function asset(e) {
  const saved = await caches.match(e.request);
  if (saved) return saved;
  const r = await fetch(e.request);
  if (r.ok) {
    const copy = r.clone();
    e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
  }
  return r;
}

self.addEventListener('fetch', (e) => {
  // Only this app's own files. Syncing with the relay must never be cached.
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  if (e.request.mode === 'navigate') e.respondWith(page(e));
  else if (/\/(_expo|assets)\/|\/three-/.test(e.request.url)) e.respondWith(asset(e));
});

// Alerts and reminders from the party relay. iPhones stop delivering them if one isn't shown.
self.addEventListener('push', (e) => {
  let news = {};
  try {
    news = e.data.json();
  } catch {}
  e.waitUntil(
    self.registration.showNotification(news.title || 'Duo Leveling', {
      body: news.body || '',
      tag: news.tag,
      icon: 'pwa-192.png',
      badge: 'pwa-192.png',
      data: { app: !!news.app },
    }),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  if (e.notification.data?.app) return; // for the Android app, which a browser can't open by itself
  e.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((open) => (open[0] ? open[0].focus() : self.clients.openWindow(self.registration.scope))),
  );
});
