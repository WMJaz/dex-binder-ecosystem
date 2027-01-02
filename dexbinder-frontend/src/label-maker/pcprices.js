import { useSyncExternalStore } from "react";

// Your PriceCharting prices (V 1.12.5): PriceCharting's pages no longer open inside other apps, so the PriceCharting tab
// keeps the prices you read there yourself: one US dollar price per grade (Ungraded, PSA 10 … PSA 1), with the day you
// noted it. Kept in this browser per card and version ("dexPcPrices") and in backups (backup.js).
// { "<lang>/<cardId>|<version>": { raw: { usd: 4.86, at: 1767000000000 }, psa10: {…} } }
// A card with no card id (made by hand) is kept by its PriceCharting address instead: "link:<address>".
export const GRADES = [
  ["raw", "Ungraded"],
  ...Array.from({ length: 10 }, (_, i) => [`psa${10 - i}`, `PSA ${10 - i}`]),
];
const GRADE_KEYS = new Set(GRADES.map(([k]) => k));
export const gradeName = (k) => GRADES.find(([g]) => g === k)?.[1] || k;

const KEY = "dexPcPrices";
const subs = new Set();
const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
const goodNote = (n) => isObj(n) && typeof n.usd === "number" && Number.isFinite(n.usd) && n.usd > 0 && n.usd < 1e9 && Number.isFinite(n.at);

// Only well-formed entries are kept (from this browser or from a backup file)
export function cleanPrices(x) {
  const out = {};
  if (!isObj(x)) return out;
  for (const [card, grades] of Object.entries(x)) {
    if (typeof card !== "string" || card.length > 400 || !isObj(grades)) continue;
    const g = {};
    for (const [k, n] of Object.entries(grades)) if (GRADE_KEYS.has(k) && goodNote(n)) g[k] = { usd: Math.round(n.usd * 100) / 100, at: Math.round(n.at) };
    if (Object.keys(g).length) out[card] = g;
  }
  return out;
}

let all = (() => {
  try {
    return cleanPrices(JSON.parse(localStorage.getItem(KEY) || "{}"));
  } catch {
    return {};
  }
})();
const save = (next) => {
  all = next;
  try {
    if (Object.keys(all).length) localStorage.setItem(KEY, JSON.stringify(all));
    else localStorage.removeItem(KEY);
  } catch {
    /* full: kept until the page closes */
  }
  subs.forEach((f) => f());
};
const subscribe = (f) => (subs.add(f), () => subs.delete(f));

// The key of a card and version; null when there is nothing to keep it by. site "cl" (V 1.13.0): the prices you noted from
// Collectr, in the same store under their own key ("cl:<key>"), so backups and Undo cover both.
export function priceKey({ lang, cardId, version, link }, site = "pc") {
  const key = cardId ? `${lang || "en"}/${cardId}|${version || ""}` : link ? `link:${link}` : null;
  return key && site === "cl" ? `cl:${key}` : key;
}
export const usePcPrices = (key) => useSyncExternalStore(subscribe, () => (key && all[key]) || NONE);
const NONE = {};

// Manage prices (V 1.12.6): every grade at once. typed: { grade: dollars } (a grade left out, or 0, has no price). A
// price that didn't change keeps the day it was noted.
export function setPrices(key, typed) {
  if (!key) return;
  const old = all[key] || {};
  const g = {};
  for (const [grade, v] of Object.entries(typed)) {
    if (!GRADE_KEYS.has(grade) || !(v > 0 && v < 1e9)) continue;
    const usd = Math.round(v * 100) / 100;
    g[grade] = old[grade]?.usd === usd ? old[grade] : { usd, at: Date.now() };
  }
  const next = { ...all };
  if (Object.keys(g).length) next[key] = g;
  else delete next[key];
  save(next);
}
// Clear all prices of a card and version; gives back what was there, for Undo (putPrices)
export function clearPrices(key) {
  const gone = key && all[key];
  if (!gone) return null;
  const next = { ...all };
  delete next[key];
  save(next);
  return gone;
}
export function putPrices(key, grades) {
  const g = cleanPrices({ x: grades }).x;
  if (key && g) save({ ...all, [key]: g });
}
export const pricesOf = (key) => (key && all[key]) || null;

// Shared binder links (share.js): a card's prices, short. [[grade, usd, at], …] ↔ { grade: { usd, at } }
export const packPrices = (g) => Object.entries(g || {}).map(([k, n]) => [k, n.usd, n.at]);
export function unpackPrices(list) {
  if (!Array.isArray(list)) return null;
  const g = cleanPrices({ x: Object.fromEntries(list.filter((e) => Array.isArray(e) && e.length === 3).map(([k, usd, at]) => [k, { usd, at }])) }).x;
  return g && Object.keys(g).length ? g : null;
}

// Backups: everything, as it is now; restoring replaces it, or adds to it (the newer price of a grade
// wins; "fill", someone else's backup: yours stay, and theirs only fill in grades without one)
export const allPrices = () => all;
export function restorePrices(prices, mode) {
  const got = cleanPrices(prices);
  if (mode === "replace") return save(got);
  const next = { ...all };
  for (const [card, grades] of Object.entries(got)) {
    const mine = { ...next[card] };
    for (const [g, n] of Object.entries(grades)) if (!mine[g] || (mode !== "fill" && mine[g].at < n.at)) mine[g] = n;
    next[card] = mine;
  }
  save(next);
}
