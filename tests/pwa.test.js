const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const origin = "https://cabinet.example";
const routes = ["/", "/loans", "/loans/new", "/keys", "/backup", "/about"];
const source = fs.readFileSync(path.join(__dirname, "..", "public", "sw.js"), "utf8");

function assetPath(route) {
  const name = route === "/" ? "home" : route.slice(1).replaceAll("/", "-");
  return "/_next/static/chunks/" + name + ".js";
}

function shellMarkup(route, asset = assetPath(route)) {
  return "<!doctype html><main>" + route + '</main><script src="' + asset + '"></script>';
}

function htmlResponse(markup) {
  return new Response(markup, { headers: { "content-type": "text/html; charset=utf-8" } });
}

function createWorker() {
  const handlers = new Map();
  const cachesByName = new Map();
  const networkResponses = new Map();
  const networkCalls = [];
  const assetBatches = [];
  let online = true;
  let claimed = 0;

  function requestUrl(request) {
    return new URL(request.url ?? request, origin);
  }

  async function fetch(request) {
    const url = requestUrl(request);
    networkCalls.push(url.href);
    if (!online) throw new Error("offline");

    const response = networkResponses.get(url.pathname + url.search);
    if (response) return response.clone();
    if (routes.includes(url.pathname)) return htmlResponse(shellMarkup(url.pathname));

    return new Response("asset " + url.pathname + url.search);
  }

  function openCache(name) {
    if (cachesByName.has(name)) return cachesByName.get(name);

    const contents = new Map();
    const cache = {
      match: async (request) => contents.get(requestUrl(request).href)?.clone(),
      put: async (request, response) => contents.set(requestUrl(request).href, response.clone()),
      addAll: async (requests) => {
        const urls = Array.from(requests, (request) => requestUrl(request).href);
        const responses = await Promise.all(urls.map((url) => fetch(url)));
        if (responses.some((response) => !response.ok)) throw new Error("missing asset");

        assetBatches.push(urls);
        for (const [index, url] of urls.entries()) {
          await cache.put(url, responses[index]);
        }
      },
    };
    cachesByName.set(name, cache);
    return cache;
  }

  vm.runInNewContext(source, {
    self: {
      location: { origin },
      addEventListener: (name, handler) => handlers.set(name, handler),
      clients: { claim: async () => claimed++ },
    },
    caches: {
      open: async (name) => openCache(name),
      keys: async () => [...cachesByName.keys()],
      delete: async (name) => cachesByName.delete(name),
    },
    fetch,
    Response,
    URL,
  });

  async function dispatch(name, request) {
    let response;
    const lifetime = [];
    handlers.get(name)({
      request,
      respondWith: (result) => {
        response = result;
      },
      waitUntil: (work) => lifetime.push(work),
    });
    await Promise.all(lifetime);
    return response;
  }

  return {
    install: () => dispatch("install"),
    activate: () => dispatch("activate"),
    request: (url, mode = "navigate", method = "GET") =>
      dispatch("fetch", { url: new URL(url, origin).href, method, mode }),
    goOffline: () => {
      online = false;
    },
    networkCalls,
    networkResponses,
    assetBatches,
    cachesByName,
    openCache,
    claims: () => claimed,
  };
}

for (const route of routes) {
  test("Service Worker precaches HTML and scripts for " + route, async () => {
    const worker = createWorker();
    await worker.install();
    worker.goOffline();

    const document = await worker.request(route);
    assert.equal(document.status, 200);
    assert.equal(await document.text(), shellMarkup(route));

    const script = await worker.request(assetPath(route), "same-origin");
    assert.equal(await script.text(), "asset " + assetPath(route));
    assert.equal(worker.networkCalls.filter((url) => url.endsWith(assetPath(route))).length, 1);
  });
}

test("Service Worker precaches first-party CSS, preload links and manifest", async () => {
  const worker = createWorker();
  const extractedAssets = [
    "/_next/static/chunks/base.css",
    "/_next/static/chunks/nested.js?deployment=abc&runtime=1",
  ];
  worker.networkResponses.set(
    "/keys",
    htmlResponse(
      "<link href='/_next/static/chunks/base.css' rel='stylesheet'>" +
        '<link rel="modulepreload" href="/_next/static/chunks/nested.js?deployment=abc&amp;runtime=1">' +
        '<script src="https://elsewhere.example/_next/static/chunks/external.js"></script>',
    ),
  );
  await worker.install();

  const batch = worker.assetBatches.flat();
  for (const file of [
    ...extractedAssets,
    "/manifest.webmanifest",
    "/cabinet-icon-192.png",
    "/cabinet-icon-512.png",
  ]) {
    assert.ok(batch.includes(origin + file), file);
  }
  assert.ok(!batch.some((url) => url.includes("elsewhere.example")));
});

test("Service Worker fetches a shared script only once during install", async () => {
  const worker = createWorker();
  for (const route of routes) {
    worker.networkResponses.set(route, htmlResponse(shellMarkup(route, assetPath("/"))));
  }
  await worker.install();
  assert.equal(worker.networkCalls.filter((url) => url.endsWith(assetPath("/"))).length, 1);
});

for (const [requestPath, shell] of [
  ["/loans?status=overdue", "/loans"],
  ["/loans/new?key=k-01", "/loans/new"],
  ["/loans/unknown/detail", "/loans"],
  ["/loans/new/draft/", "/loans/new"],
  ["/keys/cards/later", "/keys"],
]) {
  test("Service Worker serves the offline page family for " + requestPath, async () => {
    const worker = createWorker();
    await worker.install();
    worker.goOffline();

    const document = await worker.request(requestPath);
    assert.equal(await document.text(), shellMarkup(shell));
  });
}

test("Service Worker shows an offline error for unknown families", async () => {
  const worker = createWorker();
  await worker.install();
  worker.goOffline();
  assert.equal((await worker.request("/loanstall")).status, 503);
});

test("Service Worker keeps prior caches if install cannot acquire a required chunk", async () => {
  const worker = createWorker();
  const previous = worker.openCache("kcl-app-shell-v0");
  worker.networkResponses.set(assetPath("/keys"), new Response("unavailable", { status: 503 }));
  await assert.rejects(worker.install(), /missing asset/);
  assert.equal(worker.cachesByName.get("kcl-app-shell-v0"), previous);
});

test("Service Worker refuses a non-HTML shell during install", async () => {
  const worker = createWorker();
  worker.networkResponses.set("/backup", new Response("not HTML"));
  await assert.rejects(worker.install(), /Invalid app shell: \/backup/);
});

test("Service Worker activation prunes only its own earlier caches and claims clients", async () => {
  const worker = createWorker();
  worker.openCache("kcl-app-shell-v0");
  worker.openCache("unrelated-offline-cache");
  await worker.install();
  await worker.activate();
  assert.ok(!worker.cachesByName.has("kcl-app-shell-v0"));
  assert.ok(worker.cachesByName.has("unrelated-offline-cache"));
  assert.equal(worker.claims(), 1);
});

test("Service Worker stores dependencies before refreshing a navigation shell", async () => {
  const worker = createWorker();
  await worker.install();
  const updated = shellMarkup("/loans", "/_next/static/chunks/loans-refresh-v2.js");
  worker.networkResponses.set("/loans", htmlResponse(updated));
  assert.equal(await (await worker.request("/loans")).text(), updated);

  worker.goOffline();
  assert.equal(await (await worker.request("/loans")).text(), updated);
  assert.equal(
    (await worker.request("/_next/static/chunks/loans-refresh-v2.js", "same-origin")).status,
    200,
  );
});

test("Service Worker retains the existing shell if a refresh chunk cannot be loaded", async () => {
  const worker = createWorker();
  await worker.install();
  const newScript = "/_next/static/chunks/loans-refresh-v2.js";
  worker.networkResponses.set("/loans", htmlResponse(shellMarkup("/loans", newScript)));
  worker.networkResponses.set(newScript, new Response("unavailable", { status: 503 }));
  await worker.request("/loans");

  worker.goOffline();
  assert.equal(await (await worker.request("/loans")).text(), shellMarkup("/loans"));
});

test("Service Worker keeps query responses out of canonical shell refreshes", async () => {
  const worker = createWorker();
  await worker.install();
  worker.networkResponses.set("/loans/new?key=k-01", htmlResponse("query-specific HTML"));
  assert.equal(await (await worker.request("/loans/new?key=k-01")).text(), "query-specific HTML");

  worker.goOffline();
  assert.equal(await (await worker.request("/loans/new")).text(), shellMarkup("/loans/new"));
});

test("Service Worker leaves other origins, non-GET and non-asset fetches alone", async () => {
  const worker = createWorker();
  assert.equal(await worker.request("https://elsewhere.example/keys"), undefined);
  assert.equal(await worker.request("/keys", "navigate", "POST"), undefined);
  assert.equal(await worker.request("/loans?_rsc=42", "same-origin"), undefined);
  assert.deepEqual(worker.networkCalls, []);
});
