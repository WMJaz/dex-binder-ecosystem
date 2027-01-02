import { useSyncExternalStore } from "react";
import { useCard } from "./cardstore";
import { versionPricing } from "./MarketPrices";

// Collectr (V 1.12.7): the Collectr tab shows Collectr's own page of the card in a frame, as the PriceCharting tab
// did before V 1.12.5. Collectr's product number is TCGplayer's, which TCGdex gives with each version's prices, so
// the page is app.getcollectr.com/explore/product/<number> (Collectr adds the card's name to the address itself).
// A card without one gets its matched page (see Matched pages below), else Collectr's search for its name. "Wrong card? Fix it" keeps
// the right page for a card and version in this browser ("dexCollectrFix") and in backups; every place that shows
// the card (the card window, Find card, Price Compare) reads it from here, so your copies follow at once.
export const COLLECTR = "https://app.getcollectr.com";
export const collectrPage = (productId) => `${COLLECTR}/explore/product/${productId}`;
export const collectrSearch = (name) => `${COLLECTR}/?query=${encodeURIComponent(String(name || "").trim())}`;
export const isCollectrSearch = (url) => /\/\?query=/.test(url || "");

// A link pasted in Fix it: only a Collectr card page. Returns { url } (the short address, without tracking extras
// or the name part) or { msg }.
export function collectrLink(v) {
  v = String(v || "").trim();
  if (!v) return {};
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
  } catch {
    return { msg: "That is not a web link." };
  }
  if (!/^(app\.|www\.)?getcollectr\.com$/i.test(u.hostname)) return { msg: "Paste a link from Collectr (app.getcollectr.com)." };
  const m = u.pathname.match(/^\/explore\/product\/(\d{1,12})(\/|$)/);
  if (!m) return { msg: "Open the card itself first, then copy its link (it contains /explore/product/)." };
  return { url: collectrPage(m[1]) };
}
export const sameCollectr = (a, b) => (collectrLink(a).url || a) === (collectrLink(b).url || b);

// The TCGplayer product number of a card (TCGdex's answer) and version: the version's own, else the card's
const numberOk = (n) => (Number.isInteger(n) && n > 0 ? n : null);
export function tcgplayerNumber(tcgdex, version) {
  if (!tcgdex) return null;
  const own = version && versionPricing(tcgdex, version)?.tcgplayer?.productId;
  if (numberOk(own)) return own;
  const detailed = Array.isArray(tcgdex.variants_detailed) ? tcgdex.variants_detailed : [];
  const pick = detailed.find((v) => numberOk(v?.thirdParty?.tcgplayer) && (!version || String(version).startsWith(v.type))) || detailed.find((v) => numberOk(v?.thirdParty?.tcgplayer));
  if (pick) return pick.thirdParty.tcgplayer;
  const tp = tcgdex.pricing?.tcgplayer;
  const any = tp && Object.values(tp).find((x) => x && typeof x === "object" && numberOk(x.productId));
  return any ? any.productId : null;
}

// ---- Pages fixed by hand, per card and version
const KEY = "dexCollectrFix";
const subs = new Set();
const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
export function cleanCollectrFixes(x) {
  const out = {};
  if (!isObj(x)) return out;
  for (const [k, url] of Object.entries(x)) {
    const good = typeof k === "string" && k.length <= 200 && collectrLink(url).url;
    if (good) out[k] = good;
  }
  return out;
}
let fixes = (() => {
  try {
    return cleanCollectrFixes(JSON.parse(localStorage.getItem(KEY) || "{}"));
  } catch {
    return {};
  }
})();
const save = (next) => {
  fixes = next;
  try {
    if (Object.keys(fixes).length) localStorage.setItem(KEY, JSON.stringify(fixes));
    else localStorage.removeItem(KEY);
  } catch {
    /* full: kept until the page closes */
  }
  subs.forEach((f) => f());
};
const subscribe = (f) => (subs.add(f), () => subs.delete(f));
export const fixKey = ({ lang, cardId, version }) => (cardId ? `${lang || "en"}/${cardId}|${version || ""}` : "");
export const collectrFix = (card) => fixes[fixKey(card)] || "";
export function setCollectrFix(card, url) {
  const k = fixKey(card);
  const good = collectrLink(url).url;
  if (k && good) save({ ...fixes, [k]: good });
}
export function clearCollectrFix(card) {
  const k = fixKey(card);
  if (!k || !fixes[k]) return;
  const { [k]: gone, ...rest } = fixes;
  save(rest);
}
// ---- Matched pages (V 1.12.9): a weekly job matches cards TCGdex has no number for (Japanese cards from Hot Air
// Arena on, English promos and older special cards) to their own Collectr page, one file per set:
// collectr/<lang>/<set>.json { "<number in set>": productId }. Loaded once per set; a set without a file, or no
// internet, keeps Collectr's search.
const pages = new Map(); // "lang/set" -> { number: productId } (null while loading)
const pageSubs = new Set();
let pagesVer = 0;
const subscribePages = (f) => (pageSubs.add(f), () => pageSubs.delete(f));
const pagesChanged = () => {
  pagesVer++;
  pageSubs.forEach((f) => f());
};
const missed = new Set(); // sets asked for without internet
addEventListener("online", () => {
  if (!missed.size) return;
  missed.forEach((key) => pages.delete(key));
  missed.clear();
  pagesChanged();
});
const usePagesVer = () => useSyncExternalStore(subscribePages, () => pagesVer);
const cardSet = (cardId) => {
  const i = String(cardId || "").lastIndexOf("-");
  return i > 0 ? [cardId.slice(0, i), cardId.slice(i + 1)] : null;
};
// { status: "loading" | "done", id } for { cardId, lang }; asks for the set's file the first time
export function matchedPage(card) {
  const cs = card?.cardId && cardSet(card.cardId);
  if (!cs) return { status: "done", id: null };
  const lang = card.lang === "ja" ? "ja" : "en";
  const key = `${lang}/${cs[0]}`;
  if (!pages.has(key)) {
    pages.set(key, null);
    fetch(`collectr/${lang}/${encodeURIComponent(cs[0])}.json`)
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => (missed.add(key), {})) // no internet: asked again once online
      .then((got) => {
        pages.set(key, got && typeof got === "object" ? got : {});
        pagesChanged();
      });
  }
  const got = pages.get(key);
  if (!got) return { status: "loading", id: null };
  const n = got[cs[1]];
  return { status: "done", id: numberOk(n) };
}

// The fixes, and a fresh look when a set's matched pages arrive
export const useCollectrFixes = () => {
  usePagesVer();
  return useSyncExternalStore(subscribe, () => fixes);
};
const useFixes = useCollectrFixes;

// Backups: everything, as it is now; restoring replaces it, or adds to it (this device's fix stays)
export const allCollectrFixes = () => fixes;
export function restoreCollectrFixes(x, mode) {
  const got = cleanCollectrFixes(x);
  save(mode === "replace" ? got : { ...got, ...fixes });
}

// A card's Collectr page: { url, defaultUrl, modified, search, status } for { cardId, lang, version, name }.
// status: "loading" while TCGdex's answer (with the TCGplayer number) is on its way, else "done"
export function useCollectr(card, online = true) {
  const all = useFixes();
  const got = useCard(card?.cardId || "", card?.lang || "en", online);
  const fixed = (card && all[fixKey(card)]) || "";
  const n = tcgplayerNumber(got.card, card?.version);
  const m = !fixed && !n && got.status !== "loading" ? matchedPage(card) : { status: "done", id: null };
  const id = n || m.id;
  const defaultUrl = id ? collectrPage(id) : card?.name ? collectrSearch(card.name) : "";
  const waiting = !fixed && card?.cardId && (got.status === "loading" || m.status === "loading");
  const url = fixed || (waiting ? "" : defaultUrl);
  return { url, defaultUrl: waiting ? "" : defaultUrl, modified: Boolean(fixed), search: !fixed && isCollectrSearch(url), status: waiting ? "loading" : "done" };
}

// The same without a hook, for a list (Price Compare): the TCGdex answer already in hand, the fixes from
// useCollectrFixes(). tcgdex undefined: still loading (no page yet unless fixed)
export function collectrOf(card, tcgdex, all = fixes) {
  const fixed = all[fixKey(card)] || "";
  const n = tcgplayerNumber(tcgdex, card.version);
  const m = !fixed && !n && tcgdex !== undefined ? matchedPage(card) : { status: "done", id: null };
  const waiting = !fixed && card.cardId && (tcgdex === undefined || m.status === "loading");
  const id = n || m.id;
  const defaultUrl = waiting ? "" : id ? collectrPage(id) : card.name ? collectrSearch(card.name) : "";
  const url = fixed || defaultUrl;
  return { url, defaultUrl, modified: Boolean(fixed), search: !fixed && isCollectrSearch(url), status: waiting ? "loading" : "done" };
}
