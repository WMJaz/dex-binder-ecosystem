// Deck Builder (V 1.14.0): your decks. Saved only in this browser (localStorage), and in backups.
//
// [{ id, name, created, changed,
//    energy (true: basic Energy always counts as yours), format (its type, formats.js; decks from before V 1.14.10 had
//    small: true for no "under 60" warning: those became Free, the others Standard),
//    cards: [{ id, cardId, setId, lang, name, set, number, setCount, img, version, rarityName, category, types, qty, play }] }]
//
// A deck never changes your collection. Each version of a card is its own entry, as in the collection; whether you
// have it is worked out from the collection, for exactly that card and version.
// play: what a deck needs to know of a card, from the card database (filled in while online, kept with the deck):
//   { stage, from (evolves from), kind ("Supporter", "Item"…; an Energy's "Normal" | "Special"), mark, std (legal in
//   Standard: true | false | null not known), exp (the same for Expanded; missing when not asked yet), at (when it was asked) }
import { playName } from "./legal";
import { newId, readSaved } from "./collection";
import { cleanVersion, versionBadge } from "./versions";
import { setCode } from "./setcodes";
import { formatOf, hasRuleBox, isFormat } from "./formats";

const KEY = "dexDecks";
const MAX_CARDS = 300; // different cards in one deck
const text = (v, max = 200) => (v == null ? "" : String(v).slice(0, max));
const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
const copies = (n) => Math.max(1, Math.min(99, Math.floor(+n) || 1));

function cleanPlay(p) {
  if (!isObj(p) || !+p.at) return null;
  return { stage: text(p.stage, 20), from: text(p.from, 80), kind: text(p.kind, 40), mark: text(p.mark, 4), std: typeof p.std === "boolean" ? p.std : null, ...("exp" in p && { exp: typeof p.exp === "boolean" ? p.exp : null }), ...(p.ok && { ok: p.ok === 2 ? 2 : 1 }), at: +p.at };
}
export function cleanDeckCard(c) {
  return {
    id: text(c.id) || newId(),
    cardId: text(c.cardId), setId: text(c.setId), lang: c.lang === "ja" ? "ja" : "en",
    name: text(c.name), set: text(c.set), number: text(c.number), setCount: Math.max(0, Math.floor(+c.setCount) || 0),
    img: text(c.img, 500), version: cleanVersion(c.version), rarityName: text(c.rarityName),
    category: text(c.category), types: Array.isArray(c.types) ? c.types.map((t) => text(t)).slice(0, 2) : [],
    qty: copies(c.qty),
    play: cleanPlay(c.play),
  };
}
export function cleanDecks(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter(isObj).map((d) => {
    const cards = [];
    for (const c of (Array.isArray(d.cards) ? d.cards : []).filter((x) => isObj(x) && x.cardId && x.name).slice(0, MAX_CARDS).map(cleanDeckCard)) {
      const twin = cards.find((x) => same(x, c));
      if (twin) twin.qty = copies(twin.qty + c.qty);
      else cards.push(cards.some((x) => x.id === c.id) ? { ...c, id: newId() } : c);
    }
    const id = text(d.id) && !seen.has(text(d.id)) ? text(d.id) : newId();
    seen.add(id);
    return { id, name: text(d.name, 60).trim() || "Deck", created: +d.created || Date.now(), changed: +d.changed || +d.created || Date.now(), energy: d.energy !== false, format: isFormat(d.format) ? d.format : d.small === true ? "free" : "standard", cards };
  });
}
export const loadDecks = () => cleanDecks(readSaved(KEY, Array.isArray));
export function saveDecks(decks) {
  try {
    if (decks.length || localStorage.getItem(KEY) != null) localStorage.setItem(KEY, JSON.stringify(decks));
    return true;
  } catch {
    return false;
  }
}
export const isDecksKey = (key) => key === KEY;
// A name no deck has yet: "Serperior Deck", then "Serperior Deck 2"
const plain = (s) => String(s || "").toLowerCase().trim();
export const nameTaken = (decks, name) => decks.some((d) => plain(d.name) === plain(name));
export function freeName(name, taken) {
  const base = name.slice(0, 40).trim();
  if (!base || !taken(base)) return base;
  for (let n = 2; ; n++) if (!taken(`${base.slice(0, 36).trim()} ${n}`)) return `${base.slice(0, 36).trim()} ${n}`;
}
export const newDeck = (name, format = "standard") => ({ id: newId(), name, created: Date.now(), changed: Date.now(), energy: true, format, cards: [] });

export const same = (a, b) => a.cardId === b.cardId && a.lang === b.lang && (a.version || "") === (b.version || "");
export const total = (deck) => deck.cards.reduce((n, c) => n + c.qty, 0);
const touched = (deck, cards) => ({ ...deck, cards, changed: Date.now() });

// At most so many of a card in a deck (V 1.14.1; formats.js: 4, GLC 1, or any number): by name, so its versions, art
// and sets count together. Basic Energy: no limit.
// A deck that already has more (made before, or from a backup) keeps them, and only the warning says so.
export const limitOf = (deck) => formatOf(deck).limit;
const nameOf = (c) => playName(c.name).toLowerCase();
export const sameName = (deck, card) => deck.cards.filter((c) => nameOf(c) === nameOf(card)).reduce((n, c) => n + c.qty, 0);
export const roomFor = (deck, card) => (!limitOf(deck) || isBasicEnergy(card) || deck.cards.some((c) => nameOf(c) === nameOf(card) && isBasicEnergy(c)) ? 99 : Math.max(0, limitOf(deck) - sameName(deck, card)));

// Adds copies of a card (the same card and version adds up), as many as the limit leaves room for.
// Returns { deck, entry, added }, or null when nothing can go in
export function addToDeck(deck, card, n = 1) {
  const added = Math.min(n, roomFor(deck, card));
  if (added < 1) return null;
  const c = cleanDeckCard({ ...card, id: "", qty: added });
  const twin = deck.cards.find((x) => same(x, c));
  if (!twin && deck.cards.length >= MAX_CARDS) return null;
  const entry = twin ? { ...twin, qty: copies(twin.qty + c.qty), img: twin.img || c.img } : c;
  return { deck: touched(deck, twin ? deck.cards.map((x) => (x.id === twin.id ? entry : x)) : [...deck.cards, entry]), entry, added };
}
// 0 takes the card out
export const setCopies = (deck, id, qty) => touched(deck, qty < 1 ? deck.cards.filter((c) => c.id !== id) : deck.cards.map((c) => (c.id === id ? { ...c, qty: copies(qty) } : c)));
// Another version of the card; a version already in the deck: the two become one. Returns { deck, id }
export function setDeckVersion(deck, id, version) {
  const c = deck.cards.find((x) => x.id === id);
  if (!c) return { deck, id };
  const next = { ...c, version: cleanVersion(version) };
  const twin = deck.cards.find((x) => x.id !== id && same(x, next));
  if (!twin) return { deck: touched(deck, deck.cards.map((x) => (x.id === id ? next : x))), id };
  return { deck: touched(deck, deck.cards.filter((x) => x.id !== id).map((x) => (x.id === twin.id ? { ...x, qty: copies(x.qty + c.qty) } : x))), id: twin.id };
}

// ---- What a card is
export const ENERGY = { Grass: "G", Fire: "R", Water: "W", Lightning: "L", Psychic: "P", Fighting: "F", Darkness: "D", Metal: "M", Fairy: "Y" };
export const energyType = (c) => (/^(?:Basic )?(\w+) Energy$/.exec(c.name) || [])[1] || "";
// By name: TCGdex calls some special ones "Normal" too (Ignition Energy). Japanese names vary, so there its word counts
export const isBasicEnergy = (c) =>
  c.category === "Energy" && c.play?.kind !== "Special" && (c.lang === "ja" ? Boolean(c.play?.kind) || /^基本.+エネルギー$/.test(c.name) : Boolean(ENERGY[energyType(c)]));
export const isAceSpec = (c) => /ace spec/i.test(c.rarityName || "");
const isRadiant = (c) => /^radiant /i.test(c.name) && c.category === "Pokemon";
export const SECTIONS = [["Pokemon", "Pokémon"], ["Trainer", "Trainer"], ["Energy", "Energy"], ["", "Other"]];
export const sectionOf = (c) => (["Pokemon", "Trainer", "Energy"].includes(c.category) ? c.category : "");

// The card database's answer → play, and what the deck lacks
export function playOf(raw, std, exp) {
  return {
    category: text(raw.category), types: (raw.types || []).map(String).slice(0, 2),
    play: { stage: text(raw.stage), from: text(raw.evolveFrom), kind: text(raw.category === "Energy" ? raw.energyType || "Normal" : raw.trainerType), mark: text(raw.regulationMark), std, exp, ok: 2, at: Date.now() }, // ok: legality was really asked (V 1.14.17; 2: by playName, V 1.14.18)
  };
}

// For a deck just imported or copied: what its order needs, from the card alone. Legality comes when it's opened (at: 1, long ago)
export const orderFacts = (raw) => {
  if (!raw) return {};
  const f = playOf(raw, null, null);
  const { ok: _, ...play } = f.play;
  return { ...f, play: { ...play, at: 1 } };
};
// Legality answered? A play saved before V 1.14.17 with a null may be a question that failed
export const factsKnown = (c) =>
  Boolean(c.play) && "exp" in c.play && (c.play.ok === 2 || playName(c.name) === c.name.replace(/’/g, "'").trim()) && (isBasicEnergy(c) || c.lang === "ja" || Boolean(c.play.ok) || (c.play.std !== null && c.play.exp !== null));

// ---- Have or not: the collection's copies of exactly that card and version
const keyOf = (c) => `${c.lang}:${c.cardId}|${c.version || ""}`;
export function ownedIndex(collection) {
  const map = new Map();
  for (const c of collection.cards) if (c.cardId) map.set(keyOf(c), (map.get(keyOf(c)) || 0) + c.qty);
  return map;
}
// Every card with have: how many of the deck's copies you have. Copies whose version was never set count too (V 1.14.6),
// after the exact ones and each only once: loose is how many of those this card can count (the others in the deck took
// the rest), noVersion how many you have in all.
export function withHave(deck, index) {
  const bare = (c) => keyOf({ ...c, version: "" });
  const left = new Map();
  const list = deck.cards.map((c) => {
    const key = bare(c);
    if (!left.has(key)) left.set(key, index.get(key) || 0);
    if (deck.energy && isBasicEnergy(c)) return { ...c, have: c.qty, taken: 0 };
    const have = Math.min(c.qty, index.get(keyOf(c)) || 0);
    if (!c.version) left.set(key, left.get(key) - have);
    return { ...c, have, taken: 0 };
  });
  for (const c of list) {
    if (!c.version || c.have >= c.qty) continue;
    c.taken = Math.min(c.qty - c.have, left.get(bare(c)));
    c.have += c.taken;
    left.set(bare(c), left.get(bare(c)) - c.taken);
  }
  return list.map(({ taken, ...c }) => ({ ...c, loose: c.version ? taken + left.get(bare(c)) : 0, noVersion: c.version ? index.get(bare(c)) || 0 : 0 }));
}
// The two icons of a card's count: yours (My collection's bookmark) and the deck's (a fan of cards), on a 24 grid
export const MINE_ICON = ["m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z", "m9 10 2 2 4-4"];
export const CARDS_ICON = ["m3.6 7.2 7.1-3.1a1 1 0 0 1 1.3.5L17 16.5a1 1 0 0 1-.5 1.3l-7.2 3.1a1 1 0 0 1-1.2-.5L3.1 8.5a1 1 0 0 1 .5-1.3z", "M15 4h1a1 1 0 0 1 1 1v3.5", "m20 6 .8.3a1 1 0 0 1 .5 1.3L19 13"];

// ---- Deck order: Pokémon (a line stays together: Dreepy, Drakloak, Dragapult ex; the biggest line first), then
// Trainers (Supporter, Item, Tool, Stadium), then Energy (basic first)
const STAGE = { Basic: 0, Restored: 0, Baby: 0, Stage1: 1, Stage2: 2 };
const TRAINER = ["Supporter", "Item", "Tool", "Stadium"];
export function deckOrder(cards) {
  const byName = new Map(cards.filter((c) => c.category === "Pokemon").map((c) => [c.name, c]));
  const root = (c) => {
    let at = c;
    for (let i = 0; i < 5; i++) {
      const under = at.play?.from && byName.get(at.play.from);
      if (!under || under === at) break;
      at = under;
    }
    return at.name;
  };
  const line = new Map(cards.map((c) => [c.id, c.category === "Pokemon" ? root(c) : c.name]));
  const size = new Map();
  for (const c of cards) size.set(line.get(c.id), (size.get(line.get(c.id)) || 0) + c.qty);
  const section = (c) => SECTIONS.findIndex(([k]) => k === sectionOf(c));
  const kind = (c) => {
    if (c.category === "Pokemon") return STAGE[c.play?.stage] ?? (c.play?.from ? 3 : 0);
    if (c.category === "Energy") return isBasicEnergy(c) ? 0 : 1;
    const i = TRAINER.indexOf(c.play?.kind);
    return i < 0 ? 4 : i;
  };
  const place = (a, b) => a.set.localeCompare(b.set) || a.number.localeCompare(b.number, undefined, { numeric: true }) || (a.version || "").localeCompare(b.version || "");
  return [...cards].sort((a, b) => {
    const s = section(a) - section(b);
    if (s) return s;
    if (a.category === "Pokemon") {
      const la = line.get(a.id), lb = line.get(b.id);
      return size.get(lb) - size.get(la) || la.localeCompare(lb) || kind(a) - kind(b) || a.name.localeCompare(b.name) || place(a, b);
    }
    return kind(a) - kind(b) || a.name.localeCompare(b.name) || place(a, b);
  });
}

// ---- Warnings: only said, nothing is ever stopped. What they look at depends on the deck's type (formats.js)
// Each: { title, text, list: names } (V 1.14.9; shown in a panel, one bullet each)
const joined = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
// shared: someone else's deck ("It has 40", not "You have 40")
export function warnings(deck, shared) {
  const has = shared ? "It has" : "You have";
  const out = [];
  const n = total(deck);
  const f = formatOf(deck);
  if (!n || !f.size) return out;
  const say = (title, text, list = []) => out.push({ title, text, list });
  const count = (is) => deck.cards.filter(is).reduce((s, c) => s + c.qty, 0);
  const names = (is) => [...new Set(deck.cards.filter(is).map((c) => c.name))];
  const cards = (q) => `${q} ${q === 1 ? "card" : "cards"}`;
  if (n !== f.size) say(`${cards(Math.abs(f.size - n))} ${n < f.size ? "short" : "too many"}`, `${has} ${n}. This deck needs ${f.size}.`);
  // a finished deck without a Basic Pokémon can't start a game. Only once TCGdex has told every Pokémon's stage
  const mons = deck.cards.filter((c) => c.category === "Pokemon");
  const basic = (c) => c.play.stage === "Basic" || c.play.stage === "Baby" || (!c.play.stage && !c.play.from);
  if (n >= f.size && mons.every((c) => c.play) && !mons.some(basic)) say("No Basic Pokémon", "A deck needs at least 1 to start a game.");
  if (f.id === "glc") {
    const typed = mons.filter((c) => c.types.length);
    const all = [...new Set(typed.flatMap((c) => c.types))];
    // a Pokémon with two types fits either
    if (typed.length && !all.some((t) => typed.every((c) => c.types.includes(t)))) say("More than 1 Pokémon type", `${has} ${joined(all)}.`);
  }
  if (f.limit) {
    const by = new Map();
    for (const c of deck.cards) if (!isBasicEnergy(c)) by.set(playName(c.name), (by.get(playName(c.name)) || 0) + c.qty);
    const over = [...by].filter(([, q]) => q > f.limit);
    if (over.length) say("Too many of the same card", `The limit is ${f.limit}, all versions together.`, over.map(([name, q]) => `${name}: ${q}`));
  }
  if (f.id === "glc") {
    const box = names(hasRuleBox);
    if (box.length) say("Rule Box cards not allowed", "", box);
    const ace = names(isAceSpec);
    if (ace.length) say("ACE SPEC cards not allowed", "", ace);
  } else if (f.legal) {
    if (count(isAceSpec) > 1) say("Too many ACE SPEC cards", `${has} ${count(isAceSpec)}. The limit is 1.`);
    if (count(isRadiant) > 1) say("Too many Radiant Pokémon", `${has} ${count(isRadiant)}. The limit is 1.`);
  }
  const old = f.legal ? names((c) => c.play?.[f.legal] === false && !isBasicEnergy(c)) : [];
  if (old.length) say(f.legal === "std" ? "Not in Standard now" : "Not in Expanded", "", old);
  return out;
}

// ---- As text for Pokémon TCG Live: "4 Dragapult ex TWM 130" under Pokémon, Trainer and Energy. It has no versions, so
// a card's versions are added up. Its own spellings: promos are PR-SV…, basic Energy is "Basic {R} Energy SVE 2".
// left: cards it can't have (Japanese cards, and sets without a code)
export const PROMOS = { svp: "PR-SV", swshp: "PR-SW", smp: "PR-SM", xyp: "PR-XY", bwp: "PR-BLW" };
export const SVE = ["Grass", "Fire", "Water", "Lightning", "Psychic", "Fighting", "Darkness", "Metal"];
function liveLine(c) {
  if (c.lang === "ja") return "";
  const number = c.number.replace(/^0+(?=\d)/, "");
  if (isBasicEnergy(c)) {
    const type = energyType(c);
    if (!ENERGY[type]) return "";
    if (c.setId === "sve" || c.setId === "mee") return `Basic {${ENERGY[type]}} Energy ${setCode("en", c.setId)} ${number}`;
    return SVE.includes(type) ? `Basic {${ENERGY[type]}} Energy SVE ${SVE.indexOf(type) + 1}` : "";
  }
  if (PROMOS[c.setId]) return `${c.name} ${PROMOS[c.setId]} ${number.replace(/^[A-Z]+0*/i, "")}`;
  const code = setCode("en", c.setId);
  return code ? `${c.name} ${code} ${number}` : "";
}
export function liveText(cards) {
  const left = [];
  const parts = [];
  let all = 0;
  for (const [key, title] of SECTIONS) {
    const lines = new Map();
    for (const c of cards.filter((x) => sectionOf(x) === key)) {
      const line = key ? liveLine(c).replace(/’/g, "'") : "";
      if (line) lines.set(line, (lines.get(line) || 0) + c.qty);
      else left.push(c);
    }
    if (!lines.size) continue;
    const n = [...lines.values()].reduce((s, q) => s + q, 0);
    all += n;
    parts.push(`${title}: ${n}\n${[...lines].map(([l, q]) => `${q} ${l}`).join("\n")}`);
  }
  return { text: parts.length ? `${parts.join("\n\n")}\n\nTotal Cards: ${all}` : "", left };
}

// ---- The list of decks: search (its name, or a card in it), sort and filter (V 1.14.10)
export const LIST_SORTS = [["recent", "Last changed"], ["name", "Name A–Z"], ["new", "Newest"], ["have", "Most complete"]];
export const LIST_FILTER = { sort: "recent", format: "", have: "" };
export const LIST_HAVE = [["all", "Have all cards"], ["miss", "Missing cards"]];
export const listFilters = (f) => (f.format ? 1 : 0) + (f.have ? 1 : 0);
// rows: [{ deck, n, have }]
export function pickDecks(rows, query, f) {
  const q = query.toLowerCase().trim();
  const part = (r) => (r.n ? r.have / r.n : 0);
  return rows
    .filter(({ deck: d, n, have }) => (!q || d.name.toLowerCase().includes(q) || d.cards.some((c) => c.name.toLowerCase().includes(q))) && (!f.format || d.format === f.format) && (!f.have || (f.have === "all" ? n > 0 && have >= n : have < n)))
    .sort((a, b) =>
      f.sort === "name" ? a.deck.name.localeCompare(b.deck.name) : f.sort === "new" ? b.deck.created - a.deck.created : (f.sort === "have" && part(b) - part(a)) || b.deck.changed - a.deck.changed
    );
}

// ---- Search, sort and filter inside a deck
export const DECK_SORTS = [["deck", "Deck order"], ["name", "Name A–Z"], ["need", "Missing first"], ["price", "Highest price"]];
export const HAVE = [["have", "Have"], ["miss", "Missing"]];
export const DECK_FILTER = { sort: "deck", have: "", cat: "", versions: [] };
export const deckFilters = (f) => (f.have ? 1 : 0) + (f.cat ? 1 : 0) + f.versions.length;
// price(c): one copy's price as a number, or 0
export function pickDeckCards(cards, f, price = () => 0) {
  const list = cards.filter(
    (c) =>
      (!f.have || (f.have === "miss" ? c.have < c.qty : c.have > 0)) &&
      (!f.cat || sectionOf(c) === f.cat) &&
      (!f.versions.length || f.versions.includes(versionBadge(c.version || "").tone))
  );
  if (f.sort === "name") return list.sort((a, b) => a.name.localeCompare(b.name));
  if (f.sort === "need") return list.sort((a, b) => b.qty - b.have - (a.qty - a.have));
  if (f.sort === "price") return list.sort((a, b) => price(b) - price(a));
  return list;
}

// A backup's decks added to this device's: a deck with the same name and cards isn't added twice
export function mergeDecks(mine, theirs) {
  const print = (d) => JSON.stringify([d.name, d.cards.map((c) => [c.lang, c.cardId, c.version, c.qty]).sort()]);
  const have = new Set(mine.map(print));
  const ids = new Set(mine.map((d) => d.id));
  return [...mine, ...theirs.filter((d) => !have.has(print(d))).map((d) => (ids.has(d.id) ? { ...d, id: newId() } : d))];
}
// For the backup reminder: what you did, not what the card database filled in. (Written as before V 1.14.10, so a
// backup made then still counts)
export const deckPrint = (decks) => decks.map(({ changed, cards, format, ...d }) => ({ ...d, small: format === "free", ...(!["standard", "free"].includes(format) && { format }), cards: cards.map(({ play, category, types, ...c }) => c) }));
