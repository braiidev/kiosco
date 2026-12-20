// Service worker del kiosco: shell precacheado + runtime acotado.
// Al cambiar archivos del shell, subir VERSION para invalidar el cache.
const VERSION = "v2";
const SHELL = `kiosco-shell-${VERSION}`;
const RUNTIME = `kiosco-runtime-${VERSION}`;
const RUNTIME_MAX = 80;
const INDEX = new URL("index.html", self.registration.scope).href;

const SHELL_FILES = [
  "./index.html",
  "./config.js",
  "./css/styles.css",
  "./js/app.js",
  "./js/lib/backdrop.js",
  "./js/lib/format.js",
  "./js/lib/history.js",
  "./js/lib/iconcache.js",
  "./js/lib/icons.js",
  "./js/lib/markdown.js",
  "./js/lib/nav.js",
  "./js/lib/notes.js",
  "./js/lib/pager.js",
  "./js/lib/search.js",
  "./js/lib/settings.js",
  "./js/lib/shortcuts.js",
  "./js/lib/spatial.js",
  "./js/lib/store.js",
  "./js/lib/todo.js",
  "./js/lib/weather.js",
  "./favicon.svg",
  "./manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(SHELL_FILES);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL, RUNTIME]);
    for (const key of await caches.keys()) {
      if (!keep.has(key)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(SHELL);
    return (await cache.match(request, { ignoreSearch: true }))
      ?? (await cache.match(INDEX))
      ?? Response.error();
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(SHELL);
  const cached = await cache.match(request);
  if (cached) {
    fetch(request)
      .then((res) => (res.ok ? cache.put(request, res.clone()) : null))
      .catch(() => {});
    return cached;
  }
  try {
    const res = await fetch(request);
    if (res.ok) await cache.put(request, res.clone());
    return res;
  } catch {
    return Response.error();
  }
}

async function trim(cache) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - RUNTIME_MAX))) {
    await cache.delete(key);
  }
}

async function cappedCacheFirst(request) {
  const cache = await caches.open(RUNTIME);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const res = await fetch(request);
    if (res.ok || res.type === "opaque") {
      await cache.put(request, res.clone());
      await trim(cache);
    }
    return res;
  } catch {
    return Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }
  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
  if (url.hostname === "api.iconify.design") {
    event.respondWith(cappedCacheFirst(request));
  }
});
