import { useSyncExternalStore } from "react";
import { useCard } from "./cardstore";
import { versionPricing } from "./MarketPrices";

// Collectr (V 1.12.7): the Collectr tab shows Collectr's own page of the card in a frame, as the PriceCharting tab
// did before V 1.12.5. Collectr's product number is TCGplayer's, which TCGdex gives with each version's prices, so
// the page is app.getcollectr.com/explore/product/<number> (Collectr adds the card's name to the address itself).
// A card without one (Japanese cards, some promos) gets Collectr's search for its name. "Wrong card? Fix it" keeps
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
export const useCollectrFixes = () => useSyncExternalStore(subscribe, () => fixes);
const useFixes = useCollectrFixes;

// Backups: everything, as it is now; restoring replaces it, or adds to it (the backup's fix wins)
export const allCollectrFixes = () => fixes;
export function restoreCollectrFixes(x, mode) {
  const got = cleanCollectrFixes(x);
  save(mode === "replace" ? got : { ...fixes, ...got });
}

// A card's Collectr page: { url, defaultUrl, modified, search, status } for { cardId, lang, version, name }.
// status: "loading" while TCGdex's answer (with the TCGplayer number) is on its way, else "done"
export function useCollectr(card, online = true) {
  const all = useFixes();
  const got = useCard(card?.cardId || "", card?.lang || "en", online);
  const fixed = (card && all[fixKey(card)]) || "";
  const n = tcgplayerNumber(got.card, card?.version);
  const defaultUrl = n ? collectrPage(n) : card?.name ? collectrSearch(card.name) : "";
  const waiting = !fixed && card?.cardId && got.status === "loading";
  const url = fixed || (waiting ? "" : defaultUrl);
  return { url, defaultUrl: waiting ? "" : defaultUrl, modified: Boolean(fixed), search: !fixed && isCollectrSearch(url), status: waiting ? "loading" : "done" };
}

// The same without a hook, for a list (Price Compare): the TCGdex answer already in hand, the fixes from
// useCollectrFixes(). tcgdex undefined: still loading (no page yet unless fixed)
export function collectrOf(card, tcgdex, all = fixes) {
  const fixed = all[fixKey(card)] || "";
  const waiting = !fixed && card.cardId && tcgdex === undefined;
  const n = tcgplayerNumber(tcgdex, card.version);
  const defaultUrl = waiting ? "" : n ? collectrPage(n) : card.name ? collectrSearch(card.name) : "";
  const url = fixed || defaultUrl;
  return { url, defaultUrl, modified: Boolean(fixed), search: !fixed && isCollectrSearch(url), status: waiting ? "loading" : "done" };
}
