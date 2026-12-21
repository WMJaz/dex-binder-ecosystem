// My collection: every card you own, and the binders you make. Saved only in this browser (localStorage).
//
// { cards:   [{ id, cardId, setId, lang, name, set, number, setCount, s2, img, link, rarity, style, qty, added,
//              rarityName, year, illustrator, category ("Pokemon" | "Trainer" | "Energy"), types (["Fire"]) }],
//   binders: [{ id, name, cards: [card entry ids], created }] }
//
// "All collection" is not stored: it is simply every card. My Dex is worked out from the cards, grouped by set.

const KEY = "dexCollection";
export const ALL = "all";
export const ALL_NAME = "All collection";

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
    s2: text(c.s2), img: text(c.img), link: text(c.link), rarity: text(c.rarity), style: text(c.style),
    // Card info shown in the card window (older cards fill these in the first time they are opened online)
    rarityName: text(c.rarityName), year: text(c.year), illustrator: text(c.illustrator),
    // For Sort and filter. Empty until known (older cards are filled in while online, see App)
    category: text(c.category), types: listOf(c.types),
    qty: Math.max(1, Math.min(999, Math.floor(+c.qty) || 1)),
    added: +c.added || Date.now(),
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
  }));
  return { cards, binders };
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
  };
}

// Same card: the database id when both have one, otherwise the name, set and number typed on the label
export function sameCard(a, b) {
  if (a.cardId && b.cardId) return a.cardId === b.cardId && a.lang === b.lang;
  return norm(a.name) === norm(b.name) && norm(a.set) === norm(b.set) && norm(a.number) === norm(b.number);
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
    return { collection: { ...collection, cards: collection.cards.map((c) => (c.id === found.id ? entry : c)) }, entry, again: true };
  }
  const entry = cleanCard({ ...card, id: newId(), qty: 1, added: Date.now() });
  return { collection: { ...collection, cards: [...collection.cards, entry] }, entry, again: false };
}

// Search: every word typed must be in the card's name, set or number. Capitals and accents don't matter, and
// numbers match with or without "#" and leading zeros: "88", "#088" and "088/086" all find card 088.
export function matchCard(card, query) {
  const words = norm(query).split(" ").filter(Boolean);
  if (!words.length) return true;
  const n = text(card.number);
  const short = n.replace(/^0+(?=\d)/, "");
  const hay = norm([card.name, card.set, card.s2, n, `#${n}`, short, `#${short}`].join(" "));
  return words.every((w) => hay.includes(w));
}

export const byNumber = (a, b) => (a.number || "~").localeCompare(b.number || "~", undefined, { numeric: true }) || a.name.localeCompare(b.name);

// My Dex: the cards grouped by set, the set added to most recently first
export function dexSets(cards) {
  const groups = new Map();
  for (const c of cards) {
    const key = c.setId ? `${c.lang}:${c.setId}` : `name:${norm(c.set)}`;
    if (!groups.has(key)) groups.set(key, { key, name: c.set || "No set", setId: c.setId, lang: c.lang, total: 0, cards: [], last: 0 });
    const g = groups.get(key);
    g.cards.push(c);
    g.total = Math.max(g.total, c.setCount);
    g.last = Math.max(g.last, c.added);
    if (!g.name || g.name === "No set") g.name = c.set || "No set";
  }
  return [...groups.values()].map((g) => ({ ...g, cards: g.cards.sort(byNumber) })).sort((a, b) => b.last - a.last);
}

// A backup's collection added to this one: cards on both keep the higher count, binders with the same name are joined
export function mergeCollection(mine, theirs) {
  const cards = [...mine.cards];
  const ids = new Map(); // backup card id -> id on this device
  for (const card of theirs.cards) {
    const at = cards.findIndex((c) => sameCard(c, card));
    if (at >= 0) {
      const c = cards[at];
      cards[at] = { ...c, qty: Math.max(c.qty, card.qty), img: c.img || card.img, link: c.link || card.link, cardId: c.cardId || card.cardId, setId: c.setId || card.setId, setCount: c.setCount || card.setCount };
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
    const same = binders.find((x) => norm(x.name) === norm(b.name));
    if (same) same.cards = [...new Set([...same.cards, ...list])];
    else binders.push({ ...b, id: binders.some((x) => x.id === b.id) ? newId() : b.id, cards: list });
  }
  return { cards, binders };
}
