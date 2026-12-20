// Dex-Binder App: offline support.
// The whole app is one file (index.html), so keeping it here lets the app open without internet.
// Labels, collection and binders are in localStorage, which this file never touches.
//
// - The app itself: from the cache first. The page checks for a newer version when online (see update.js)
//   and asks to reload, so an update never interrupts you.
// - Card pictures and fonts: kept after the first time they load, then used from the cache.
// - Card search and set lists (TCGdex, PokeAPI): internet first; the last answer is kept for offline use.
// - Everything else (Scan tools, PriceCharting) always goes to the internet.

const SHELL = "dex-shell-v2"; // update.js uses this name too. v2: the red binder icons
const PICTURES = "dex-pictures-v1";
const DATA = "dex-data-v1";
const FONTS = "dex-fonts-v1";
const KEEP = [SHELL, PICTURES, DATA, FONTS];
const FILES = ["index.html", "manifest.webmanifest", "app-icon-192.png", "app-icon-512.png", "app-icon-maskable-512.png", "app-apple-touch-icon.png", "app-favicon-32.png"];
const at = (file) => new URL(file, self.registration.scope).href;
const PAGE = at("index.html");

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(at(f), { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith("dex-") && !KEEP.includes(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const host = url.hostname;

  if (req.mode === "navigate" && req.url.startsWith(self.registration.scope) && /\/(index\.html)?$/.test(url.pathname)) {
    event.respondWith(openPage(req));
  } else if (FILES.filter((f) => f !== "index.html").map(at).includes(url.origin + url.pathname)) {
    // icons and manifest: the internet first (so a changed icon or manifest arrives), the saved copy offline.
    // index.html fetched by the page itself (the update check) always goes to the internet
    event.respondWith(networkFirst(req, SHELL, 20));
  } else if (host === "assets.tcgdex.net") {
    event.respondWith(cacheFirst(req, PICTURES, 600, true));
  } else if (host === "fonts.googleapis.com" || host === "fonts.gstatic.com") {
    event.respondWith(cacheFirst(req, FONTS, 40, true));
  } else if (host === "api.tcgdex.net" || host === "pokeapi.co") {
    event.respondWith(networkFirst(req, DATA, 500));
  }
});

async function openPage(req) {
  const kept = await caches.match(PAGE);
  if (kept) return kept;
  try {
    const res = await fetch(req);
    if (res.ok && !res.redirected) keep(SHELL, PAGE, res.clone());
    return res;
  } catch {
    return new Response(
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dex-Binder App</title>' +
        '<body style="font-family:sans-serif;padding:24px;max-width:480px;margin:auto"><h1 style="font-size:20px">You\'re offline</h1>' +
        "<p>Open Dex-Binder App once with internet, so it can be saved on this device for offline use.</p></body>",
      { headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }
}

// cors: ask for a readable copy (card pictures and fonts allow it), so the cache keeps the real size
// instead of the large placeholder size browsers count for unreadable copies
async function cacheFirst(req, name, max, cors) {
  const cache = await caches.open(name);
  const kept = await cache.match(req.url);
  if (kept) return kept;
  let res;
  try {
    res = await fetch(cors ? new Request(req.url, { mode: "cors", credentials: "omit" }) : req);
  } catch {
    return fetch(req); // the site refused a readable copy, or there is no internet
  }
  if (res.ok) keep(name, req.url, res.clone(), max);
  return res;
}

async function networkFirst(req, name, max) {
  const cache = await caches.open(name);
  try {
    const res = await fetch(req);
    if (res.ok) keep(name, req, res.clone(), max);
    return res;
  } catch (err) {
    const kept = await cache.match(req);
    if (kept) return kept;
    throw err;
  }
}

// Keeps a copy for offline use. Never waited for: if the device is full, the page still gets its picture or data.
function keep(name, key, res, max) {
  caches
    .open(name)
    .then((cache) => cache.put(key, res).then(() => max && trim(cache, max)))
    .catch(() => {});
}

// The oldest entries go first once a cache holds more than max
async function trim(cache, max) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(key);
}
