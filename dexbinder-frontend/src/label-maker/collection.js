// My collection: every card you own, and the binders you make. Saved only in this browser (localStorage).
//
// { cards:   [{ id, cardId, setId, lang, name, set, number, setCount, s2, img, link, rarity, style, qty, added,
//              rarityName, year, illustrator, category ("Pokemon" | "Trainer" | "Energy"), types (["Fire"]),
//              version (versions.js: "" not set, "reverse", "holo+set-logo"…), fav (true: a Favorite) }],
//   Each version of a card is its own entry, with its own copies: one Holo and two Reverse holo are two entries.
//   binders: [{ id, name, cards: [card entry ids], created,
//              type: "collection" | "sale" (For Sale), currency: "$", prices: { card entry id: price },
//              locked (true: its cards, prices and name can't be changed until it is unlocked),
//              wants: [wish ids] (V 1.11.5: Wishlist cards put in the binder as wanted cards; kept apart from cards so
//              everything that reads a binder's cards is unchanged. See settleWants) }],
//   wish:    [{ id, cardId, setId, lang, name, set, number, setCount, img, link, rarity…, version ("" any version),
//              added }] } the Wishlist: cards you want and don't have. A wish leaves by itself once you add that card
//              (that version, or any version when the wish is for any).
// A For Sale binder's prices are its own: the same card in another binder has no price there. Prices stay when a
// binder is switched back to Collection (hidden), so switching back brings them back.
//
// "All collection" is not stored: it is simply every card. My Dex is worked out from the cards, grouped by set.
// Favorites and Wishlist are fixed binders worked out the same way: the cards marked fav, and the wish list.
import { upToDateLink, versionLink } from "./pricecharting";
import { meantAsCode, setCode, setsOfCode } from "./setcodes";
import { cleanVersion } from "./versions";

const KEY = "dexCollection";
export const ALL = "all";
export const ALL_NAME = "All collection";
export const FAV = "fav";
export const FAV_NAME = "Favorites";
export const WISH = "wish";
export const WISH_NAME = "Wishlist";
// names your own binders can't take
export const FIXED_NAMES = [ALL_NAME, FAV_NAME, WISH_NAME];

export const newId = () => Math.random().toString(36).slice(2, 10);
const text = (v) => (v == null ? "" : String(v));
const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
const listOf = (v) => (Array.isArray(v) ? v.map(text).filter(Boolean).slice(0, 2) : []);
const norm = (s) => text(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

function cleanCard(c) {
  return {
    id: text(c.id) || newId(),
    cardId: text(c.cardId), setId: text(c.setId), lang: c.lang === "ja" ? "ja" : "en",
    name: text(c.name), set: text(c.set), number: text(c.number), setCount: Math.max(0, Math.floor(+c.setCount) || 0),
    // a link the app made with an older rule is brought up to date (pricecharting.js); one pasted by hand stays
    s2: text(c.s2), img: text(c.img), link: text(upToDateLink({ lang: c.lang, setId: text(c.setId), cardId: text(c.cardId), name: text(c.name), set: text(c.set), number: text(c.number), link: text(c.link) })), rarity: text(c.rarity), style: text(c.style),
    // Card info shown in the card window (older cards fill these in the first time they are opened online)
    rarityName: text(c.rarityName), year: text(c.year), illustrator: text(c.illustrator),
    // For Sort and filter. Empty until known (older cards are filled in while online, see App)
    category: text(c.category), types: listOf(c.types),
    version: cleanVersion(c.version),
    qty: Math.max(1, Math.min(999, Math.floor(+c.qty) || 1)),
    added: +c.added || Date.now(),
    ...(c.fav === true && { fav: true }),
  };
}
// A wished card: the same details as a card you have, without copies or Favorite
function cleanWish(w) {
  const { qty, fav, ...rest } = cleanCard(w);
  return rest;
}
// Whether a card you have answers a wish: the same card, and the wished version (or any, when the wish is for any)
const answers = (card, wish) => sameCardAnyVersion(card, wish) && (!wish.version || (card.version || "") === wish.version);
// The wishes no card you have answers yet
const openWishes = (wish, cards) => (wish || []).filter((w) => !cards.some((c) => answers(c, w)));
// The wish for this card (any version, or the version given), or undefined
export const wishFor = (collection, card, version) =>
  (collection.wish || []).find((w) => sameCardAnyVersion(w, card) && (version === undefined || (w.version || "") === (version || "")));
// Adds a card to the Wishlist (one wish per card: a new version replaces the old wish), or takes it off
// (a new version keeps the wish's id, so a binder it is wanted in keeps it)
export function setWish(collection, card, on, version = "") {
  const was = (collection.wish || []).find((w) => sameCardAnyVersion(w, card));
  const rest = (collection.wish || []).filter((w) => !sameCardAnyVersion(w, card));
  if (!on) return settleWants({ ...collection, wish: rest }, collection.wish);
  return { ...collection, wish: [...rest, cleanWish({ ...card, id: was?.id || newId(), version, added: was?.added || Date.now() })] };
}

// Wanted cards in binders (binder.wants: wish ids). A want whose wish has left the Wishlist is settled: when a card
// you have answered it (you got the card), that card takes its place in the binder; when the wish was simply taken
// off, it leaves the binder too. before: the wishes as they were, to know which card a gone wish was for.
export function settleWants(collection, before = collection.wish) {
  const open = new Set((collection.wish || []).map((w) => w.id));
  const old = new Map((before || []).map((w) => [w.id, w]));
  let changed = false;
  const binders = (collection.binders || []).map((b) => {
    const wants = b.wants || [];
    if (wants.every((id) => open.has(id))) return b;
    changed = true;
    const got = [];
    for (const id of wants) {
      if (open.has(id)) continue;
      const w = old.get(id);
      const card = w && collection.cards.find((c) => answers(c, w));
      if (card && !b.cards.includes(card.id) && !got.includes(card.id)) got.push(card.id);
    }
    return { ...b, wants: wants.filter((id) => open.has(id)), cards: [...b.cards, ...got] };
  });
  return changed ? { ...collection, binders } : collection;
}
// Puts Wishlist cards in a binder as wanted cards, or takes one out
export function setWants(collection, binderId, wishIds, on = true) {
  const open = new Set((collection.wish || []).map((w) => w.id));
  return {
    ...collection,
    binders: collection.binders.map((b) => {
      if (b.id !== binderId || b.locked) return b;
      const wants = b.wants || [];
      return { ...b, wants: on ? [...new Set([...wants, ...wishIds.filter((id) => open.has(id))])] : wants.filter((id) => !wishIds.includes(id)) };
    }),
  };
}

// Damaged or missing data starts an empty collection instead of breaking the page
export function loadCollection() {
  return cleanCollection(readSaved(KEY, (x) => isObj(x)));
}

// Reads saved data. Data that can't be read is copied to "<key>-damaged" first, so starting fresh never
// writes over the only copy (it can still be rescued from there).
export function readSaved(key, ok) {
  let raw = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return null;
  }
  if (raw == null) return null;
  try {
    const value = JSON.parse(raw);
    if (ok(value)) return value;
  } catch {}
  try {
    if (localStorage.getItem(`${key}-damaged`) == null) localStorage.setItem(`${key}-damaged`, raw);
  } catch {}
  return null;
}

// Anything that is not a proper card or binder is dropped (also used for backup files)
export function cleanCollection(saved) {
  const obj = isObj(saved) ? saved : {};
  const seen = new Set();
  const cards = (Array.isArray(obj.cards) ? obj.cards : []).filter(isObj).map(cleanCard).filter((c) => !seen.has(c.id) && seen.add(c.id));
  const binders = (Array.isArray(obj.binders) ? obj.binders : []).filter(isObj).map((b) => ({
    id: text(b.id) || newId(),
    name: text(b.name).trim() || "Binder",
    cards: [...new Set((Array.isArray(b.cards) ? b.cards : []).map(text))].filter((id) => seen.has(id)),
    created: +b.created || Date.now(),
    type: b.type === "sale" ? "sale" : "collection",
    currency: CURRENCIES.includes(b.currency) ? b.currency : "$",
    prices: cleanPrices(b.prices),
    locked: b.locked === true,
    wants: [...new Set((Array.isArray(b.wants) ? b.wants : []).map(text))].filter(Boolean),
  })).map((b) => ({ ...b, prices: Object.fromEntries(Object.entries(b.prices).filter(([id]) => b.cards.includes(id))) }));
  const wishSeen = new Set();
  const wish = (Array.isArray(obj.wish) ? obj.wish : []).filter(isObj).map(cleanWish).filter((w) => (w.cardId || w.name) && !wishSeen.has(w.id) && wishSeen.add(w.id));
  const once = wish.filter((w, i) => wish.findIndex((x) => sameCardAnyVersion(x, w)) === i);
  // wanted cards whose wish is gone (answered by a card, or not there) are settled as settleWants does
  return settleWants({ cards, binders, wish: openWishes(once, cards) }, once);
}

// ---- For Sale binders
export const CURRENCIES = ["$", "₱", "€", "£", "¥"];
const MAX_PRICE = 1e8;
// A price as typed ("1,250", "$12.5", " 40 "): a number with at most 2 decimals, null for empty, NaN if not a price
export function parsePrice(typed) {
  const t = String(typed ?? "").replace(/[\s,$₱€£¥]/g, "");
  if (!t) return null;
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(t)) return NaN;
  const n = Math.round(Number(t) * 100) / 100;
  return n <= MAX_PRICE ? n : NaN;
}
export const formatPrice = (n, currency = "$") =>
  `${currency}${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
function cleanPrices(x) {
  return Object.fromEntries(
    Object.entries(isObj(x) ? x : {})
      .filter(([id, v]) => text(id) && typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX_PRICE)
      .map(([id, v]) => [text(id), Math.round(v * 100) / 100])
  );
}

// false when the browser refused (usually: storage full)
export function saveCollection(collection) {
  try {
    localStorage.setItem(KEY, JSON.stringify(collection));
    return true;
  } catch {
    return false;
  }
}

// The card a label shows. Labels filled by Find card also carry the card's database id and set.
export function cardFromLabel(it) {
  const s2 = text(it.s2).trim();
  return {
    cardId: text(it.cardId), setId: text(it.setId), lang: it.lang === "ja" ? "ja" : "en",
    name: text(it.name).trim(), set: text(it.s1).trim(), s2,
    number: text(it.number) || (s2.match(/#\s*([^\s/·]+)/) || [])[1] || "",
    setCount: +it.setCount || 0,
    img: text(it.img), link: text(it.link), rarity: text(it.rarity), style: text(it.style),
    rarityName: text(it.rarityName), year: text(it.year), illustrator: text(it.illustrator),
    category: text(it.category), types: listOf(it.types),
    version: cleanVersion(it.version),
  };
}

// The label fields for a card from your collection (the label's "From My collection" button): the reverse of cardFromLabel
export function labelFromCard(c) {
  return {
    name: text(c.name), s1: text(c.set), s2: text(c.s2), img: text(c.img), link: text(c.link),
    rarity: text(c.rarity) || "none", style: text(c.style) || "classic",
    cardId: text(c.cardId), setId: text(c.setId), lang: c.lang === "ja" ? "ja" : "en", number: text(c.number),
    setCount: +c.setCount || 0, rarityName: text(c.rarityName), year: text(c.year), illustrator: text(c.illustrator),
    category: text(c.category), types: listOf(c.types), version: cleanVersion(c.version),
  };
}

// Same card, any version: the database id when both have one, otherwise the name, set and number typed on the label
export function sameCardAnyVersion(a, b) {
  if (a.cardId && b.cardId) return a.cardId === b.cardId && a.lang === b.lang;
  return norm(a.name) === norm(b.name) && norm(a.set) === norm(b.set) && norm(a.number) === norm(b.number);
}
// Same card and same version: the same entry in your collection
export const sameCard = (a, b) => sameCardAnyVersion(a, b) && (a.version || "") === (b.version || "");
// Where each card is in the list, by id and by its typed name, set and number: every label asks how many copies you
// have, and looking through thousands of cards for each one made the app slow to open. Made once per list (a change
// to the collection always makes a new list).
const idKey = (c) => `${c.lang}|${c.cardId}`;
const textKey = (c) => JSON.stringify([norm(c.name), norm(c.set), norm(c.number)]);
const indexes = new WeakMap();
function indexOf(cards) {
  let index = indexes.get(cards);
  if (!index) {
    index = { byId: new Map(), byText: new Map() };
    const put = (map, key, at) => (map.has(key) ? map.get(key).push(at) : map.set(key, [at]));
    cards.forEach((c, at) => {
      if (c.cardId) put(index.byId, idKey(c), at);
      put(index.byText, textKey(c), at);
    });
    indexes.set(cards, index);
  }
  return index;
}
// Copies of a card in every version, and how many of each: { qty, entries }
export function copiesOf(collection, card) {
  const { byId, byText } = indexOf(collection.cards);
  const typed = byText.get(textKey(card)) || [];
  // the same rule as sameCardAnyVersion: by id when both have one, otherwise by what is typed
  const found = card.cardId ? [...(byId.get(idKey(card)) || []), ...typed.filter((at) => !collection.cards[at].cardId)].sort((a, b) => a - b) : typed;
  const entries = found.map((at) => collection.cards[at]);
  return { qty: entries.reduce((n, c) => n + c.qty, 0), entries };
}

// A card's version changed. When you already have that card in that version, the two entries become one: copies
// added up (at most 999), binders and For Sale prices kept (the other entry's price wins where both have one).
export function setVersion(collection, id, version) {
  const entry = collection.cards.find((c) => c.id === id);
  const key = cleanVersion(version);
  if (!entry || (entry.version || "") === key) return { collection, id };
  const changed = { ...entry, version: key, link: versionLink(entry.link, key) }; // reverse holo has its own page
  const twin = collection.cards.find((c) => c.id !== id && sameCard(c, changed));
  if (!twin) {
    const cards = collection.cards.map((c) => (c.id === id ? changed : c));
    return { collection: settleWants({ ...collection, cards, wish: openWishes(collection.wish, cards) }, collection.wish), id }; // now the wished version
  }
  const joined = { ...twin, qty: Math.min(999, twin.qty + entry.qty), added: Math.min(twin.added, entry.added), img: twin.img || entry.img, link: twin.link || entry.link, ...((twin.fav || entry.fav) && { fav: true }) };
  return {
    collection: {
      ...collection,
      cards: collection.cards.filter((c) => c.id !== id).map((c) => (c.id === twin.id ? joined : c)),
      binders: collection.binders.map((b) => {
        if (!b.cards.includes(id)) return b;
        const prices = { ...(b.prices || {}) };
        if (id in prices && !(twin.id in prices)) prices[twin.id] = prices[id];
        delete prices[id];
        return { ...b, cards: [...new Set(b.cards.map((x) => (x === id ? twin.id : x)))], prices };
      }),
    },
    id: twin.id,
    joined: true,
  };
}

// Adding a card you already have counts one more copy
export function addCard(collection, card) {
  const found = collection.cards.find((c) => sameCard(c, card));
  if (found) {
    const entry = {
      ...found, qty: Math.min(999, found.qty + 1), img: found.img || card.img, link: found.link || card.link,
      rarityName: found.rarityName || card.rarityName || "", year: found.year || card.year || "", illustrator: found.illustrator || card.illustrator || "",
      category: found.category || card.category || "", types: found.types?.length ? found.types : listOf(card.types),
    };
    const cards = collection.cards.map((c) => (c.id === found.id ? entry : c));
    return { collection: settleWants({ ...collection, cards, wish: openWishes(collection.wish, cards) }, collection.wish), entry, again: true };
  }
  const { fav, ...fresh } = card; // a new card isn't a Favorite yet
  const entry = cleanCard({ ...fresh, id: newId(), qty: 1, added: Date.now() });
  const cards = [...collection.cards, entry];
  // the wish it answers leaves the Wishlist
  const left = openWishes(collection.wish, cards);
  return { collection: settleWants({ ...collection, cards, wish: left }, collection.wish), entry, again: false, wished: left.length < (collection.wish || []).length };
}

// Search: every word typed must be in the card's name, set or number. Capitals and accents don't matter, and
// numbers match with or without "#" and leading zeros: "88", "#088" and "088/086" all find card 088.
// A set code counts too (setcodes.js): "SCR", "scr 111", "Raging Bolt SCR"
export function matchCard(card, query) {
  const typed = text(query).trim().split(/\s+/).filter(Boolean);
  if (!typed.length) return true;
  const n = text(card.number);
  const short = n.replace(/^0+(?=\d)/, "");
  const hay = norm([card.name, card.set, card.s2, n, `#${n}`, short, `#${short}`].join(" "));
  const code = setCode(card.lang, card.setId).toLowerCase();
  const withNumber = typed.some((t) => /\d/.test(t));
  return typed.every((t) => {
    const w = norm(t);
    if (!w) return true;
    const isCode = Boolean(code) && w === code && meantAsCode(t, withNumber);
    // "SCR" in capitals means the set: not also Scream Tail
    if (!withNumber && meantAsCode(t, false) && setsOfCode(t).length) return isCode;
    return isCode || hay.includes(w);
  });
}

// Made once: localeCompare with options sets one up again for every two cards, which is slow with thousands of them
const numbers = new Intl.Collator(undefined, { numeric: true });
const words = new Intl.Collator();
export const byNumber = (a, b) =>
  numbers.compare(a.number || "~", b.number || "~") || words.compare(a.name, b.name) || words.compare(a.version || "", b.version || "");

// My Dex: the cards grouped by set, the set added to most recently first. have: how many different cards
export function dexSets(cards) {
  const groups = new Map();
  for (const c of cards) {
    const key = c.setId ? `${c.lang}:${c.setId}` : `name:${norm(c.set)}`;
    if (!groups.has(key)) groups.set(key, { key, name: c.set || "No set", setId: c.setId, lang: c.lang, total: 0, cards: [], last: 0, have: 0, seen: new Set() });
    const g = groups.get(key);
    g.cards.push(c);
    // have: different cards, each counted once whatever its versions
    const one = c.cardId || `${norm(c.name)}|${norm(c.number)}`;
    if (!g.seen.has(one)) g.seen.add(one), g.have++;
    g.total = Math.max(g.total, c.setCount);
    g.last = Math.max(g.last, c.added);
    if (!g.name || g.name === "No set") g.name = c.set || "No set";
  }
  return [...groups.values()]
    .map((g) => {
      delete g.seen;
      return { ...g, cards: g.cards.sort(byNumber) };
    })
    .sort((a, b) => b.last - a.last);
}

// A backup's collection added to this one: cards on both keep the higher count, binders with the same name are joined
export function mergeCollection(mine, theirs) {
  const cards = [...mine.cards];
  const ids = new Map(); // backup card id -> id on this device
  for (const card of theirs.cards) {
    const at = cards.findIndex((c) => sameCard(c, card));
    if (at >= 0) {
      const c = cards[at];
      cards[at] = { ...c, qty: Math.max(c.qty, card.qty), img: c.img || card.img, link: c.link || card.link, cardId: c.cardId || card.cardId, setId: c.setId || card.setId, setCount: c.setCount || card.setCount, ...((c.fav || card.fav) && { fav: true }) };
      ids.set(card.id, c.id);
    } else {
      const id = cards.some((c) => c.id === card.id) ? newId() : card.id;
      cards.push({ ...card, id });
      ids.set(card.id, id);
    }
  }
  const binders = mine.binders.map((b) => ({ ...b }));
  for (const b of theirs.binders) {
    const list = b.cards.map((id) => ids.get(id)).filter(Boolean);
    const prices = Object.fromEntries(Object.entries(b.prices || {}).map(([id, v]) => [ids.get(id), v]).filter(([id]) => id));
    const same = binders.find((x) => norm(x.name) === norm(b.name));
    if (same) {
      // joined: this device's type, currency and prices win; the backup fills in prices this one doesn't have
      same.cards = [...new Set([...same.cards, ...list])];
      same.prices = { ...prices, ...(same.prices || {}) };
    } else binders.push({ ...b, id: binders.some((x) => x.id === b.id) ? newId() : b.id, cards: list, prices, wants: [] }); // wants: below
  }
  // wishes from both (this device's wins for the same card), less those the cards now answer
  const wish = [...(mine.wish || [])];
  const wishIds = new Map(); // backup wish id -> id on this device
  for (const w of theirs.wish || []) {
    const same = wish.find((x) => sameCardAnyVersion(x, w));
    if (same) wishIds.set(w.id, same.id);
    else {
      const id = wish.some((x) => x.id === w.id) ? newId() : w.id;
      wish.push({ ...w, id });
      wishIds.set(w.id, id);
    }
  }
  // the backup's wanted cards follow their binders
  for (const b of theirs.binders) {
    const wants = (b.wants || []).map((id) => wishIds.get(id)).filter(Boolean);
    if (!wants.length) continue;
    const same = binders.find((x) => norm(x.name) === norm(b.name));
    if (same) same.wants = [...new Set([...(same.wants || []), ...wants])];
  }
  return settleWants({ cards, binders, wish: openWishes(wish, cards) }, wish);
}
