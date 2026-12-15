// ============================================================
// CONFIGURATION
// ============================================================

const CONFIG = {
  version: '1.0.0',
  maxCacheSize: 100 * 1024,
  precacheUrls: [],
  cacheStrategies: {
    images: { mode: 'cache-first', maxAge: 30 * 86400000 },
    scripts: { mode: 'network-first', maxAge: 7 * 86400000 },
    styles: { mode: 'network-first', maxAge: 7 * 86400000 },
    api: { mode: 'network-first', maxAge: 300000 },
    html: { mode: 'network-first', maxAge: 86400000 } // x
  }
};

const CACHE_NAMES = {
  static: `static-v${CONFIG.version}`,
  dynamic: `dynamic-v${CONFIG.version}`
};

// ============================================================
// LIFECYCLE EVENTS
// ============================================================

self.addEventListener('install', e => {
  console.log('[SW] Installing version', CONFIG.version);
  e.waitUntil(
    caches.open(CACHE_NAMES.static)
      .then(cache => cache.addAll(CONFIG.precacheUrls))
      .then(() => self.skipWaiting())
      .catch(err => console.error('[SW] Precache failed:', err))
  );
});

self.addEventListener('activate', e => {
  console.log('[SW] Activating version', CONFIG.version);
  e.waitUntil(Promise.all([cleanupOldCaches(), self.clients.claim()]));
});

async function cleanupOldCaches() {
  const keys = await caches.keys();
  const oldCaches = keys.filter(k => 
    (k.startsWith('static-') || k.startsWith('dynamic-')) &&
    k !== CACHE_NAMES.static && k !== CACHE_NAMES.dynamic
  );
  return Promise.all(oldCaches.map(k => {
    console.log('[SW] Deleting old cache:', k);
    return caches.delete(k);
  }));
}

// ============================================================
// FETCH HANDLING
// ============================================================

self.addEventListener('fetch', e => {
  const { method, url, headers } = e.request;
  if (method !== 'GET' || new URL(url).origin !== location.origin) return;
  if (headers.has('range') || headers.get('accept') === 'text/event-stream') return; // partial or endless: left to the browser
  const assetType = getAssetType(url);
  const strategy = CONFIG.cacheStrategies[assetType]?.mode || 'network-first';
  e.respondWith(handleFetch(e, strategy, assetType));
});

function getAssetType(url) {
  const path = new URL(url).pathname.toLowerCase();
  if (/\.(jpg|jpeg|png|gif|webp|svg|ico)$/.test(path)) return 'images';
  if (/\.(js|mjs)$/.test(path)) return 'scripts';
  if (/\.css$/.test(path)) return 'styles';
  return path.startsWith('/api/') ? 'api' : 'html';
}

async function handleFetch(e, strategy, assetType) {
  if (strategy === 'cache-first') return cacheFirst(e, assetType);
  return strategy === 'network-first' ? networkFirst(e) : fetchWithFallback(e.request);
}

// ============================================================
// CACHE STRATEGIES
// ============================================================

async function cacheFirst(e, assetType) {
  const req = e.request;
  // 1. Try cache (if not expired)
  const cached = await caches.match(req);
  if (cached && !isCacheExpired(cached, assetType)) return cached;
  
  // todo x: never runs: a preload exists only for navigations, and those are html = network first
  // 2. Try preload
  const preloaded = await e.preloadResponse;
  if (preloaded) {
    e.waitUntil(saveToCache(req, preloaded.clone()));
    return preloaded;
  }
  
  // 3. Fetch from network
  try {
    const res = await fetch(req);
    if (res?.ok) e.waitUntil(saveToCache(req, res.clone())); // in the background: the page gets its answer at once
    return res;
  } catch (err) {
    return cached || getOfflineFallback(req);
  }
}

async function networkFirst(e) {
  const req = e.request;
  try {
    // 1. Try preload (rejects when offline), 2. Fetch from network
    const res = await e.preloadResponse || await fetch(req);
    if (res?.ok) e.waitUntil(saveToCache(req, res.clone())); // in the background: the page gets its answer at once
    return res;
  } catch (err) {
    // 3. Fallback to cache
    const cached = await caches.match(req);
    return cached || getOfflineFallback(req);
  }
}

// todo x: never chosen: every strategy is cache-first or network-first
async function fetchWithFallback(req) {
  try {
    return await fetch(req);
  } catch (err) {
    return getOfflineFallback(req);
  }
}

// ============================================================
// CACHE HELPERS
// ============================================================

async function saveToCache(req, res) {
  if (!isValidResponse(res)) return;
  if (await isResponseTooLarge(res)) return;
  const cache = await caches.open(CACHE_NAMES.dynamic);
  const headers = new Headers(res.headers);
  headers.set('sw-cached-at', new Date().toUTCString()); // read by isCacheExpired()
  await cache.put(req, new Response(res.body, { status: res.status, statusText: res.statusText, headers }));
}

function isValidResponse(res) {
  return res?.status === 200 && res.type === 'basic' && !/no-store/i.test(res.headers.get('cache-control'));
}

async function isResponseTooLarge(res) {
  const blob = await res.clone().blob();
  const tooLarge = blob.size > CONFIG.maxCacheSize;
  if (tooLarge) console.log('[SW] Skipped (too large):', blob.size, 'bytes');
  return tooLarge;
}

function isCacheExpired(res, assetType) {
  const cacheTime = res.headers.get('sw-cached-at');
  if (!cacheTime) return false;
  const maxAge = CONFIG.cacheStrategies[assetType]?.maxAge || 86400000;
  return Date.now() - new Date(cacheTime).getTime() > maxAge;
}

async function getOfflineFallback(req) {
  const isHtml = req.destination === 'document' || req.headers.get('accept')?.includes('text/html');
  if (isHtml) {
    return (await caches.match('/offline.html')) || // a promise is always truthy: await it first
      new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
  }
  return new Response('Resource unavailable', { status: 503, statusText: 'Service Unavailable' });
}

// ============================================================
// MESSAGE HANDLING
// ============================================================

self.addEventListener('message', e => {
  if (e.data?.type === 'SKIP_WAITING') e.waitUntil(self.skipWaiting());
  if (e.data?.type === 'CLEAR_CACHE') e.waitUntil(clearAllCaches());
});

async function clearAllCaches() {
  const keys = await caches.keys();
  return Promise.all(keys.map(k => caches.delete(k)));
}

// ============================================================
// PUSH NOTIFICATIONS
// ============================================================

self.addEventListener('push', e => {
  let data;
  try { data = e.data?.json() || {}; } catch { data = { body: e.data?.text() }; }
  e.waitUntil(
    self.registration.showNotification(data.title || 'Notification', {
      body: data.body || 'New notification',
      icon: data.icon || '/icon-192.png',
      badge: '/badge-72.png',
      vibrate: [200, 100, 200],
      data: { url: data.url }
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.notification.data?.url) e.waitUntil(clients.openWindow(e.notification.data.url));
});

// ============================================================
// BACKGROUND SYNC
// ============================================================

self.addEventListener('sync', e => {
  if (e.tag === 'sync-data') e.waitUntil(syncData());
});

async function syncData() {
  console.log('[SW] Syncing data...');
  // implement your sync logic
}
