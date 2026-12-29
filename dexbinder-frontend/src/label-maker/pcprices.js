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

// The key of a card and version; null when there is nothing to keep it by
export function priceKey({ lang, cardId, version, link }) {
  if (cardId) return `${lang || "en"}/${cardId}|${version || ""}`;
  return link ? `link:${link}` : null;
}
export const usePcPrices = (key) => useSyncExternalStore(subscribe, () => (key && all[key]) || NONE);
const NONE = {};

export function notePrice(key, grade, usd) {
  if (!key || !GRADE_KEYS.has(grade) || !(usd > 0)) return;
  save({ ...all, [key]: { ...all[key], [grade]: { usd: Math.round(usd * 100) / 100, at: Date.now() } } });
}
export function forgetPrice(key, grade) {
  if (!key || !all[key]?.[grade]) return;
  const { [grade]: gone, ...rest } = all[key];
  const next = { ...all };
  if (Object.keys(rest).length) next[key] = rest;
  else delete next[key];
  save(next);
  return gone;
}
// Puts a removed price back as it was (Undo)
export function putPrice(key, grade, note) {
  if (key && goodNote(note)) save({ ...all, [key]: { ...all[key], [grade]: note } });
}

// Backups: everything, as it is now; restoring replaces it, or adds to it (the newer price of a grade wins)
export const allPrices = () => all;
export function restorePrices(prices, mode) {
  const got = cleanPrices(prices);
  if (mode === "replace") return save(got);
  const next = { ...all };
  for (const [card, grades] of Object.entries(got)) {
    const mine = { ...next[card] };
    for (const [g, n] of Object.entries(grades)) if (!mine[g] || mine[g].at < n.at) mine[g] = n;
    next[card] = mine;
  }
  save(next);
}
