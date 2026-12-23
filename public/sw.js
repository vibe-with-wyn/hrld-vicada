const BUILD_ID = '__HRLD_BUILD_ID__';
const SHELL_CACHE = `hrld-shell-${BUILD_ID}`;
const MEDIA_CACHE = `hrld-media-${BUILD_ID}`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, MEDIA_CACHE]);

const CORE_PRECACHE = [
  '/hrld-statue-bust.bin?v=5',
  '/hrld-statue-detail.webp?v=5',
  '/hrld-type-left.webp?v=7',
  '/hrld-type-right.webp?v=7',
  '/favicon-eye.svg?v=2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(MEDIA_CACHE)
      .then((cache) =>
        Promise.allSettled(
          CORE_PRECACHE.map((url) =>
            fetch(url, { cache: 'no-cache' }).then((res) => {
              if (res && res.ok && res.status === 200) {
                return cache.put(url, res);
              }
            })
          )
        )
      )
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !ACTIVE_CACHES.has(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((clients) => {
        clients.forEach((client) =>
          client.postMessage({ type: 'HRLD_SW_UPDATED', buildId: BUILD_ID })
        );
      })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isMediaPath(pathname) {
  return (
    pathname.startsWith('/Albums/') ||
    pathname.startsWith('/Artist/') ||
    pathname.startsWith('/EP/') ||
    pathname.startsWith('/Single/') ||
    pathname.startsWith('/mv-clips/') ||
    pathname.startsWith('/Typography Art/') ||
    pathname.startsWith('/Typography%20Art/') ||
    pathname.startsWith('/uploads/') ||
    pathname.startsWith('/sfx/') ||
    /\.(mp3|mp4|webm|webp|png|jpg|jpeg|svg|bin|woff2|wav|ogg|m4a|aac)$/i.test(pathname)
  );
}

async function handleRangeFromCache(request, cache) {
  const cached = await cache.match(request.url, { ignoreVary: true });
  if (!cached || cached.status !== 200) {
    return fetch(
      request.url.startsWith(self.location.origin)
        ? new Request(request, { cache: 'no-cache' })
        : request
    );
  }

  const buf = await cached.arrayBuffer();
  const total = buf.byteLength;
  const rangeHeader = request.headers.get('range') || '';
  const match = /bytes=(\d*)-(\d*)/i.exec(rangeHeader);
  if (!match) {
    return new Response(buf, {
      status: 200,
      headers: cached.headers,
    });
  }

  const start = match[1] ? parseInt(match[1], 10) : 0;
  const end = match[2] ? Math.min(total - 1, parseInt(match[2], 10)) : total - 1;

  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
    return new Response(null, {
      status: 416,
      statusText: 'Range Not Satisfiable',
      headers: { 'Content-Range': `bytes */${total}` },
    });
  }

  const sliced = buf.slice(start, end + 1);
  const headers = new Headers(cached.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
  headers.set('Content-Length', String(sliced.byteLength));
  headers.set('Accept-Ranges', 'bytes');

  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers,
  });
}

async function cacheFirst(request, cacheName) {
  const reqUrl = new URL(request.url);
  if (reqUrl.searchParams.has('cb')) {
    return fetch(new Request(request.url, { cache: 'no-cache' }));
  }

  const cache = await caches.open(cacheName);

  if (request.headers.has('range')) {
    return handleRangeFromCache(request, cache);
  }

  const forceRevalidate = request.cache === 'no-cache' || request.cache === 'reload';
  if (!forceRevalidate) {
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) {
      return cached;
    }
  }

  const res = await fetch(
    request.url.startsWith(self.location.origin)
      ? new Request(request.url, { cache: 'no-cache' })
      : request
  );
  if (res && res.ok && res.status === 200 && res.type !== 'opaque') {
    cache.put(request, res.clone()).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Cache Google Fonts stylesheets & static font files cleanly
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && res.ok) {
              cache.put(request, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => hit);
        return hit || networkPromise;
      })
    );
    return;
  }

  // Cache Vercel Blob public media (tracks, covers, portraits, MVs, stickers)
  if (url.hostname.endsWith('.public.blob.vercel-storage.com')) {
    event.respondWith(cacheFirst(request, MEDIA_CACHE));
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Never intercept portal API endpoints
  if (url.pathname.startsWith('/api/')) return;

  // Always network-first for HTML page navigations & sw.js itself (bypass HTTP cache)
  if (request.mode === 'navigate' || url.pathname === '/index.html' || url.pathname === '/sw.js') {
    event.respondWith(
      fetch(url.pathname === '/sw.js' ? new Request(request.url, { cache: 'no-store' }) : request, {
        cache: 'no-store',
      }).catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Immutable hashed JS/CSS chunks
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }

  // Portfolio images, clips, audio, 3D mesh & typography assets
  if (isMediaPath(url.pathname)) {
    event.respondWith(cacheFirst(request, MEDIA_CACHE));
  }
});
