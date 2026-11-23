// Omnave offline shell worker. Registered as /sw.js?v=<build version> so each build has its own complete cache.
const VERSION = new URL(self.location.href).searchParams.get('v') || '';
const PREFIX = 'omnave-shell-';
const CACHE = PREFIX + VERSION;
const FALLBACK = '/~offline';

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
});

// Install fails (old worker and old cache stay) unless every asset is stored.
async function precache() {
  const response = await fetch('/offline-assets.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('offline manifest unavailable');
  const manifest = await response.json();
  if (!VERSION || manifest.version !== VERSION) throw new Error('offline manifest version mismatch');
  try {
    const cache = await caches.open(CACHE);
    await cache.addAll([manifest.shellUrl, ...manifest.assets]);
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function isLocalDeskNavigation(url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path !== '/desk' && !path.startsWith('/desk/')) return false;
  const storage = url.searchParams.getAll('storage');
  return !(storage.length === 1 && storage[0] === 'hosted');
}

async function fromCache(path) {
  const cache = await caches.open(CACHE);
  return cache.match(path);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // includes Supabase and other third parties
  if (url.pathname.startsWith('/api/') || url.pathname === '/offline-assets.json') return;
  if (url.searchParams.has('_rsc') || request.headers.get('RSC')) return; // never replay server-rendered private data

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      const shell = isLocalDeskNavigation(url) ? await fromCache('/offline/desk') : undefined;
      return shell || (await fromCache(FALLBACK)) || Response.error();
    }));
    return;
  }

  if (['style', 'script', 'image', 'font'].includes(request.destination)) {
    event.respondWith(
      fromCache(url.pathname + url.search).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok && url.pathname.startsWith('/_next/static/')) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })),
    );
  }
});
