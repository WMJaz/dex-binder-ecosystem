// A binder shared as a view-only link. The app has no server, so the binder travels inside the link itself,
// after "#view=" (the part after # is never sent to the website). It is a snapshot: changes need a new link.
// Only each card's id, copies and price go in; the viewer looks the cards up on TCGdex. Cards typed by hand carry
// their name, set and number. Japanese cards carry the name you gave them (Trainer cards have no English one).
import { CURRENCIES } from "./collection";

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
export async function shareLink(binder, cards, { prices, copies, contact, trainer }) {
  const sale = binder.type === "sale" && prices;
  const x = cards.slice(0, MAX_CARDS).map((c) => {
    const price = sale && typeof binder.prices?.[c.id] === "number" ? binder.prices[c.id] : null;
    const qty = copies ? c.qty : 1;
    if (!c.cardId) return ["", qty, price, c.name, c.set, c.number];
    if (c.lang === "ja") return [`ja:${c.cardId}`, qty, price, c.name];
    return price !== null ? [c.cardId, qty, price] : qty > 1 ? [c.cardId, qty] : [c.cardId];
  });
  const data = { v: 1, n: binder.name, t: trainer || "", s: sale ? 1 : 0, c: binder.currency || "$", d: Date.now(), m: contact || "", q: copies ? 1 : 0, x };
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
  const cards = d.x.slice(0, MAX_CARDS).filter(Array.isArray).map((e, i) => {
    const [id, qty, price, name, set, number] = e;
    const ja = typeof id === "string" && id.startsWith("ja:");
    const cardId = typeof id === "string" ? id.replace(/^ja:/, "") : "";
    return {
      key: `v${i}`,
      cardId: /^[\w.+-]{1,40}$/.test(cardId) ? cardId : "",
      lang: ja ? "ja" : "en",
      qty: Number.isInteger(qty) && qty >= 1 && qty <= 999 ? qty : 1,
      price: typeof price === "number" && Number.isFinite(price) && price >= 0 && price <= 1e8 ? price : null,
      name: text(name, 80),
      set: text(set, 80),
      number: text(number, 12),
    };
  }).filter((c) => c.cardId || c.name);
  return {
    name: text(d.n, 60) || "Binder",
    trainer: text(d.t, 20),
    sale: d.s === 1,
    currency: CURRENCIES.includes(d.c) ? d.c : "$",
    at: Number.isFinite(d.d) && d.d > 0 ? d.d : 0,
    contact: text(d.m, 120),
    copies: d.q === 1,
    cards,
  };
}
