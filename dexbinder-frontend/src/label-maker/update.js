// Offline support, page side: registers sw.js, and checks for a newer version of the app when online.
// Each build has its own number in <meta name="dex-build">. A different number online means a new version:
// it is put in the offline copy (so the next open uses it), and the app offers to reload.

const SHELL = "dex-shell-v1"; // the same name as in sw.js

export function registerOffline() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || !window.isSecureContext) return;
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

// digits only, so this line (which is inside the page too) never matches itself
const buildOf = (html) => (html.match(/<meta name="dex-build" content="(\d+)"/) || [])[1];

export async function checkForUpdate() {
  const mine = document.querySelector('meta[name="dex-build"]')?.content;
  if (!mine || !navigator.onLine || !("caches" in window)) return false;
  try {
    const res = await fetch("index.html", { cache: "no-store" });
    if (!res.ok) return false;
    const fresh = buildOf(await res.clone().text());
    if (!fresh || fresh === mine) return false;
    await (await caches.open(SHELL)).put(new URL("index.html", location.href).href, res);
    return true;
  } catch {
    return false;
  }
}
