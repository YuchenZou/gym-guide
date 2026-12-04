const CACHE_PREFIX = 'gym-guide-app-';
const CACHE_NAME = CACHE_PREFIX + 'v1';
const APP_URL = new URL('./', self.location.href).href;
const INDEX_URL = new URL('index.html', APP_URL).href;
const ASSETS = [
  APP_URL,
  new URL('manifest.webmanifest', APP_URL).href,
  new URL('icons/app-180.png', APP_URL).href,
  new URL('icons/app-192.png', APP_URL).href,
  new URL('icons/app-512.png', APP_URL).href
];
const assetPaths = new Set(ASSETS.map(url => new URL(url).pathname));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(ASSETS.map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function appNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, {cache: 'no-cache'});
    if (response.ok) {
      try {
        await cache.put(APP_URL, response.clone());
      } catch (error) {
        console.warn('Could not update the offline app cache.', error);
      }
      return response;
    }
    return await cache.match(APP_URL) || response;
  } catch {
    return await cache.match(APP_URL) || new Response('请联网打开一次训练手册。', {
      status: 503,
      headers: {'Content-Type': 'text/plain; charset=utf-8'}
    });
  }
}

async function appAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, {ignoreSearch: true});
  return cached || fetch(request);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Ignore cache-busting parameters when returning the offline page.
  const page = url.origin + url.pathname;
  if (request.mode === 'navigate' && (page === APP_URL || page === INDEX_URL)) {
    event.respondWith(appNavigation(request));
  } else if (assetPaths.has(url.pathname)) {
    event.respondWith(appAsset(request));
  }
});
