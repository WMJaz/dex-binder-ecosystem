// A binder shared as a view-only link. The app has no server, so the binder travels inside the link itself,
// after "#view=" (the part after # is never sent to the website). It is a snapshot: changes need a new link.
// Only each card's id, copies and price go in; the viewer looks the cards up on TCGdex. Cards typed by hand carry
// their name, set and number. Japanese cards carry the name you gave them (Trainer cards have no English one).
// A card's version (versions.js) rides on its id: "sv07-111|reverse"; links made before versions have none.
// f: the places of your Favorites in the list (they show the ★ marker); w: 1 for your Wishlist (cards you want).
// a: the binder's wanted cards (Wishlist cards put in it, V 1.11.5), like x without copies or prices; older viewers
// skip it.
// p (V 1.12.6): the prices you noted from PriceCharting (pcprices.js), by the card's place in x:
// [[place, [[grade, usd, at], …]], …]; older viewers skip it. k (V 1.13.0): the same, from Collectr.
import { CURRENCIES } from "./collection";
import { cleanVersion } from "./versions";
import { allPrices, packPrices, priceKey, unpackPrices } from "./pcprices";

export const VIEW = "#view=";
export const isShareLink = () => location.hash.startsWith(VIEW);
const MAX_CARDS = 2000;
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// bytes <-> base64url (no + / =, safe in a link)
function toB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64(s) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const squeeze = async (bytes, how) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(how)).arrayBuffer());

// The link for a binder. opts: { prices, copies, contact, trainer }. "z" + packed (most browsers), "j" + plain.
const entry = (c) => {
  const v = c.version ? `|${c.version}` : "";
  if (!c.cardId) return [v, 1, null, c.name, c.set, c.number];
  if (c.lang === "ja") return [`ja:${c.cardId}${v}`, 1, null, c.name];
  return [`${c.cardId}${v}`];
};
export async function shareLink(binder, cards, { prices, copies, contact, trainer }, wanted = []) {
  const sale = binder.type === "sale" && prices;
  const a = wanted.slice(0, Math.max(0, MAX_CARDS - cards.length)).map(entry);
  const x = cards.slice(0, MAX_CARDS).map((c) => {
    const price = sale && typeof binder.prices?.[c.id] === "number" ? binder.prices[c.id] : null;
    const qty = copies ? c.qty : 1;
    const v = c.version ? `|${c.version}` : "";
    if (!c.cardId) return [v, qty, price, c.name, c.set, c.number];
    if (c.lang === "ja") return [`ja:${c.cardId}${v}`, qty, price, c.name];
    const id = `${c.cardId}${v}`;
    return price !== null ? [id, qty, price] : qty > 1 ? [id, qty] : [id];
  });
  const favs = cards.slice(0, MAX_CARDS).flatMap((c, i) => (c.fav ? [i] : []));
  const noted = allPrices();
  const notedFrom = (site) =>
    cards.slice(0, MAX_CARDS).flatMap((c, i) => {
      const g = noted[priceKey(c, site)];
      return g ? [[i, packPrices(g)]] : [];
    });
  const p = notedFrom("pc");
  const k = notedFrom("cl");
  const data = { v: 1, n: binder.name, t: trainer || "", s: sale ? 1 : 0, c: binder.currency || "$", d: Date.now(), m: contact || "", q: copies ? 1 : 0, x, ...(favs.length && { f: favs }), ...(binder.wish && { w: 1 }), ...(a.length && { a }), ...(p.length && { p }), ...(k.length && { k }) };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const base = `${location.origin}${location.pathname}${VIEW}`;
  if (typeof CompressionStream === "function") return `${base}z${toB64(await squeeze(bytes, new CompressionStream("deflate-raw")))}`;
  return `${base}j${toB64(bytes)}`;
}

// What a link holds, checked: anything that isn't right is dropped. Throws when the link is broken.
export async function readShare(hash = location.hash) {
  const raw = hash.slice(VIEW.length);
  let bytes = fromB64(raw.slice(1));
  if (raw[0] === "z") {
    if (typeof DecompressionStream !== "function") throw new Error("old browser");
    bytes = await squeeze(bytes, new DecompressionStream("deflate-raw"));
  } else if (raw[0] !== "j") throw new Error("not a share link");
  const d = JSON.parse(new TextDecoder().decode(bytes));
  if (!d || d.v !== 1 || !Array.isArray(d.x)) throw new Error("not a share link");
  const favs = new Set(Array.isArray(d.f) ? d.f.filter(Number.isInteger) : []);
  const notes = (x) => new Map(Array.isArray(x) ? x.filter((e) => Array.isArray(e) && Number.isInteger(e[0])).map(([i, list]) => [i, unpackPrices(list)]) : []);
  const noted = notes(d.p);
  const notedCl = notes(d.k);
  const read = (list, tag) => list.slice(0, MAX_CARDS).filter(Array.isArray).map((e, i) => {
    const [full, qty, price, name, set, number] = e;
    const [id, version = ""] = typeof full === "string" ? [full.slice(0, (full + "|").indexOf("|")), full.slice((full + "|").indexOf("|") + 1)] : [""];
    const ja = id.startsWith("ja:");
    const cardId = id.replace(/^ja:/, "");
    return {
      version: cleanVersion(version),
      key: `${tag}${i}`,
      cardId: /^[\w.+-]{1,40}$/.test(cardId) ? cardId : "",
      lang: ja ? "ja" : "en",
      qty: Number.isInteger(qty) && qty >= 1 && qty <= 999 ? qty : 1,
      price: typeof price === "number" && Number.isFinite(price) && price >= 0 && price <= 1e8 ? price : null,
      name: text(name, 80),
      set: text(set, 80),
      number: text(number, 12),
      ...(tag === "v" && favs.has(i) && { fav: true }),
      ...(tag === "v" && noted.get(i) && { pc: noted.get(i) }),
      ...(tag === "v" && notedCl.get(i) && { cl: notedCl.get(i) }),
    };
  }).filter((c) => c.cardId || c.name);
  const cards = read(d.x, "v");
  const wanted = Array.isArray(d.a) ? read(d.a, "a").map((c) => ({ ...c, qty: 1, price: null })) : [];
  return {
    name: text(d.n, 60) || "Binder",
    trainer: text(d.t, 20),
    sale: d.s === 1,
    currency: CURRENCIES.includes(d.c) ? d.c : "$",
    at: Number.isFinite(d.d) && d.d > 0 ? d.d : 0,
    contact: text(d.m, 120),
    copies: d.q === 1,
    wish: d.w === 1,
    cards,
    wanted,
  };
}
