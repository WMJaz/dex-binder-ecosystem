// Offline support, page side: registers sw.js, and checks for a newer version of the app when online.
// Each build has its own number in <meta name="dex-build">. A different number online means a new version:
// it is put in the offline copy (so the next open uses it), and the app offers to reload.

const SHELL = "dex-shell-v2"; // the same name as in sw.js

export function registerOffline() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || !window.isSecureContext) return;
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

// digits only, so these lines (which are inside the page too) never match themselves
const buildOf = (html) => (html.match(/<meta name="dex-build" content="(\d+)"/) || [])[1];
const versionOf = (html) => (html.match(/<meta name="dex-version" content="(\d+\.\d+\.\d+)"/) || [])[1];

// A newer version online: puts it in the offline copy and returns its version ("1.0.2", or true for an older build
// without one); false when there is none.
export async function checkForUpdate() {
  const mine = document.querySelector('meta[name="dex-build"]')?.content;
  if (!mine || !navigator.onLine || !("caches" in window)) return false;
  try {
    const res = await fetch("index.html", { cache: "no-store" });
    if (!res.ok) return false;
    const html = await res.clone().text();
    const fresh = buildOf(html);
    if (!fresh || fresh === mine) return false;
    await (await caches.open(SHELL)).put(new URL("index.html", location.href).href, res);
    return versionOf(html) || true;
  } catch {
    return false;
  }
}
