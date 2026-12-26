// Where to find (the app's side): which decks, boxes and collections, promos and Prize Packs held a card. The lists
// are built from Bulbapedia outside the app (bulbapedia.js, run by tools/where-update.mjs) and
// saved on the app's own site as where/index.json: { v, built, products: [[name, kind, date, page, order]],
// refs: { "set|number": [[product, version], …] } }. The app reads that file (never Bulbapedia), keeps it on this
// device (IndexedDB, cardstore.js) so the tab works offline, and looks for a newer one once a day when online.
// A card's list holds every product with the same card in any version (decided Dec 25): Trainers and Energy by
// name, Pokémon by name and attacks (TCGdex). Older Trainers named without the character (TCGdex calls Ghetsis' and
// Cyrus' prints both "Boss's Orders") show together: the known case agreed on.
import { getCard, getKept } from "./cardstore";
import { loadLists } from "./cards";
import { keysOf } from "./wherekeys";

export { KIND, KIND_NAMES } from "./wherekeys";
export const WIKI_PAGE = "https://bulbapedia.bulbagarden.net/wiki/";
const TCGDEX = "https://api.tcgdex.net/v2/en/";
const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;
const FILE = "where/index.json";

// The lists: the kept copy at once (a newer file is asked for in the background once a day); asked and waited for only
// the first time. The key changes when the file gains or fixes something the app needs at once, so an older kept copy
// isn't used for a day: file2, products may name their card (V 1.10.1); file3, decks named by a logo picture fixed.
export const loadWhere = () =>
  getKept("where/file3", async () => {
    let r;
    try {
      r = await fetch(FILE, { cache: "no-cache" });
    } catch {
      throw new Error("offline");
    }
    if (r.status === 404) throw new Error("not ready");
    if (!r.ok) throw new Error(`the app's site answered with error ${r.status}`);
    const x = await r.json();
    if (!x || x.v !== 1 || !Array.isArray(x.products) || !x.refs) throw new Error("the lists file isn't readable");
    return x;
  }, DAY);

// Every print with the same name (TCGdex), kept for a week: [{ id, localId, image }]
const printsOf = (name) =>
  getKept(`where/prints2/${name}`, async () => {
    const r = await fetch(`${TCGDEX}cards?name=${encodeURIComponent(`eq:${name}`)}`);
    if (!r.ok) throw new Error(`TCGdex ${r.status}`);
    const list = await r.json();
    return (Array.isArray(list) ? list : []).map((c) => ({ id: c.id, localId: String(c.localId), image: c.image || "" }));
  }, WEEK);
const setIdOfPrint = (p) => p.id.slice(0, -(p.localId.length + 1));
const attacksOf = (c) => [...(c?.abilities || []).map((a) => `A:${a.name}`), ...(c?.attacks || []).map((a) => a.name)].join(";");

// A card's products: [{ name, kind, date, page, order, version, via: { set, number } | null, feature }], newest first in each
// kind. card: { name, cardId, setId, set (its set's name), number }; raw: its TCGdex details (for Pokémon: attacks)
export async function whereFor(card, raw, where) {
  const own = String(card.cardId || "").startsWith(`${card.setId}-`) ? card.cardId.slice(card.setId.length + 1) : String(card.number || "");
  const hits = new Map(); // product index → entry
  const add = (keys, via) => {
    for (const k of keys)
      for (const [i, version = ""] of where.refs[k] || []) {
        const id = `${i}|${version}|${via ? `${via.set}|${via.number}` : ""}`;
        if (!hits.has(id)) hits.set(id, { i, version, via });
      }
  };
  add(keysOf(card.set, own), null);
  // other prints of the same card
  let names = {};
  try {
    names = (await loadLists("en")).setNames || {};
  } catch {
    /* offline without the set list: this print only */
  }
  let prints = [];
  try {
    prints = await printsOf(card.name);
  } catch {
    /* offline the first time for this name: this print only */
  }
  const pokemon = raw ? raw.category === "Pokemon" : !/energy$/i.test(card.name);
  const mine = pokemon && raw ? attacksOf(raw) : "";
  for (const p of prints) {
    const setId = setIdOfPrint(p);
    if (p.id === card.cardId || !names[setId]) continue;
    const keys = keysOf(names[setId], p.localId);
    if (!keys.some((k) => where.refs[k])) continue;
    if (pokemon) {
      if (!raw) continue; // can't tell which prints share its attacks yet
      try {
        if (attacksOf(await getCard(p.id, "en")) !== mine) continue;
      } catch {
        continue;
      }
    }
    add(keys, { set: names[setId], number: p.localId });
  }
  return [...hits.values()]
    .map(({ i, version, via }) => {
      const [name, kind, date, page, order, feature = null] = where.products[i];
      return { name, kind, date, page, order, version, via, feature };
    })
    .sort((a, b) => a.kind - b.kind || (b.date || "").localeCompare(a.date || "") || b.order - a.order || a.name.localeCompare(b.name));
}


// The picture of the card a product is named after (feature: [set, number, name] from the lists): that print's TCGdex
// image, found among the prints with that name by its set and number. "" when it isn't on TCGdex (the row keeps its
// drawing). Offline the first time for that name → throws (the drawing stays).
export async function featureImage([set, number, name]) {
  const want = new Set(keysOf(set, number));
  const names = (await loadLists("en")).setNames || {};
  for (const p of await printsOf(name)) {
    const setName = names[setIdOfPrint(p)];
    if (p.image && setName && keysOf(setName, p.localId).some((k) => want.has(k))) return `${p.image}/low.webp`;
  }
  return "";
}
