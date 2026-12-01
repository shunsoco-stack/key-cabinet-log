const CACHE_PREFIX = "kcl-app-shell-";
const CACHE_NAME = CACHE_PREFIX + "v1";
const SHELLS = ["/", "/loans", "/loans/new", "/keys", "/backup", "/about"];
const APP_ASSETS = [
  "/manifest.webmanifest",
  "/cabinet-icon.svg",
  "/cabinet-icon-192.png",
  "/cabinet-icon-512.png",
];

function isAppAsset(url) {
  return (
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/_next/static/") || APP_ASSETS.includes(url.pathname))
  );
}

function collectAssets(html, pageUrl) {
  const assets = new Set();

  for (const match of html.matchAll(/<(script|link)\b([^>]+)>/gi)) {
    const [, tag, attributes] = match;
    const value =
      tag.toLowerCase() === "script"
        ? attributes.match(/\ssrc\s*=\s*["']([^"']+)["']/i)
        : attributes.match(/\shref\s*=\s*["']([^"']+)["']/i);
    if (!value) continue;

    const url = new URL(value[1].replaceAll("&amp;", "&"), pageUrl);
    if (isAppAsset(url)) assets.add(url.href);
  }

  return assets;
}

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, "") || "/";
}

function findShell(pathname) {
  let current = pathname;

  while (current !== "/") {
    if (SHELLS.includes(current)) return current;
    current = current.slice(0, current.lastIndexOf("/")) || "/";
  }

  return pathname === "/" ? "/" : undefined;
}

function isHtml(response) {
  return response.ok && response.headers.get("content-type")?.startsWith("text/html");
}

async function cacheAssets(cache, assets) {
  const urls = [...assets];
  const cached = await Promise.all(urls.map((url) => cache.match(url)));
  const missing = urls.filter((_, index) => !cached[index]);

  if (missing.length > 0) await cache.addAll(missing);
}

async function precacheShells() {
  const cache = await caches.open(CACHE_NAME);
  const assets = new Set(APP_ASSETS.map((path) => new URL(path, self.location.origin).href));

  const pages = await Promise.all(
    SHELLS.map(async (path) => {
      const url = new URL(path, self.location.origin);
      const response = await fetch(url, { cache: "reload" });
      if (!isHtml(response)) throw new Error("Invalid app shell: " + path);

      const html = await response.clone().text();
      for (const asset of collectAssets(html, url)) assets.add(asset);
      return [url, response];
    }),
  );

  await cacheAssets(cache, assets);
  await Promise.all(pages.map(([url, response]) => cache.put(url, response)));
}

async function activateShells() {
  const cacheNames = await caches.keys();
  await Promise.all(
    cacheNames
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)),
  );
  await self.clients.claim();
}

async function updateShell(pathname, response) {
  const url = new URL(pathname, self.location.origin);
  const cache = await caches.open(CACHE_NAME);
  const assets = collectAssets(await response.clone().text(), url);

  // 次回のオフライン表示に必要なチャンクを保存してから HTML を差し替える。
  await cacheAssets(cache, assets);
  await cache.put(url, response);
}

async function offlineShell(pathname) {
  const shell = findShell(pathname);

  if (shell) {
    const cache = await caches.open(CACHE_NAME);
    const response = await cache.match(new URL(shell, self.location.origin), { ignoreVary: true });
    if (response) return response;
  }

  return new Response("オフラインです。接続が戻ってから、もう一度開いてください。", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

function handleNavigation(event, url) {
  const pathname = normalizePath(url.pathname);
  const network = fetch(event.request).then(
    (response) => ({
      response,
      snapshot:
        !url.search && SHELLS.includes(pathname) && isHtml(response) ? response.clone() : null,
    }),
    () => ({ response: null, snapshot: null }),
  );

  event.waitUntil(
    network
      .then(({ snapshot }) => (snapshot ? updateShell(pathname, snapshot) : undefined))
      .catch(() => undefined),
  );
  event.respondWith(network.then(({ response }) => response ?? offlineShell(pathname)));
}

async function handleAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  return fetch(request);
}

self.addEventListener("install", (event) => event.waitUntil(precacheShells()));
self.addEventListener("activate", (event) => event.waitUntil(activateShells()));
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    handleNavigation(event, url);
  } else if (isAppAsset(url)) {
    event.respondWith(handleAsset(request));
  }
});
