import { useSyncExternalStore } from "react";

// Settings › Price pages (V 1.13.0): show PriceCharting's and Collectr's own page inside the app (on, the default), or
// the prices you typed yourself with a link to the site (off). Each site has its own switch, kept in this browser
// ("dexPricePages": { pc: false }, only what is off). On always shows the site's page, even while the site refuses to
// be shown inside other apps (as PriceCharting does now): the app can't tell, so the switch is yours to flip.
const KEY = "dexPricePages";
const subs = new Set();
const read = () => {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
    return { pc: x.pc !== false, cl: x.cl !== false };
  } catch {
    return { pc: true, cl: true };
  }
};
let pages = read();
export function setPricePage(site, on) {
  pages = { ...pages, [site]: Boolean(on) };
  try {
    const off = Object.fromEntries(Object.entries(pages).filter(([, v]) => !v));
    if (Object.keys(off).length) localStorage.setItem(KEY, JSON.stringify(off));
    else localStorage.removeItem(KEY);
  } catch {
    /* kept until the page closes */
  }
  subs.forEach((f) => f());
}
const subscribe = (f) => (subs.add(f), () => subs.delete(f));
export const usePricePages = () => useSyncExternalStore(subscribe, () => pages); // { pc, cl }
