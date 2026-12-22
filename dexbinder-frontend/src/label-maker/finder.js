// Advance Finder: searching every card, with filters. Online it asks TCGdex; with the card database downloaded
// (built weekly by tools/finder-db.mjs into docs/finder/) it searches that, also offline.
import { cardDetails, loadLists, num, pickOf, setIdOf } from "./cards";
import { codeInSearch, jaSetOfCode, setsOfCode, splitSearch } from "./setcodes";
import { JA_MORE, JA_SETS, englishName, loadSpecies, matchSpecies } from "./japan";

const API = "https://api.tcgdex.net/v2/";
// The database's files: next to the app; straight from the repository if the site hasn't published them yet
const RAW = "https://raw.githubusercontent.com/WMJaz/dex-binder-ecosystem/main/docs/finder/";

// ---- The choices
export const TYPE_CODE = { Grass: "G", Fire: "R", Water: "W", Lightning: "L", Psychic: "P", Fighting: "F", Darkness: "D", Metal: "M", Dragon: "N", Fairy: "Y", Colorless: "C" };
const TYPE_NAME = Object.fromEntries(Object.entries(TYPE_CODE).map(([n, c]) => [c, n]));
export const CATEGORIES = [["Pokemon", "Pokémon"], ["Trainer", "Trainer"], ["Energy", "Energy"]];
export const TRAINERS = [["Supporter", "Supporter"], ["Item", "Item"], ["Stadium", "Stadium"], ["Tool", "Tool"], ["Technical Machine", "TM"]];
export const ENERGIES = [["Basic", "Basic"], ["Special", "Special"]];
// TCGdex calls basic energy "Normal", and a few energy cards have no type at all: those are basic when named like one
export const BASIC_ENERGY = /^(?:basic\s+)?(?:grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy)\s+energy$|^基本.+エネルギー$/i;
// 1 basic, 2 special, 0 not an energy card (older downloads have 0 for every basic energy)
// Legal column: 2 Standard (and Expanded), 1 Expanded only, 0 neither, from TCGdex. Downloads made before it was
// kept: worked out from the regulation mark and era, as TCGdex does (no banned list)
const STANDARD_MARKS = new Set(["H", "I", "J"]);
const EXPANDED_ERAS = new Set(["bw", "xy", "sm", "swsh", "sv", "me"]);
const legalKind = (r, sets) =>
  typeof r[20] === "number" ? r[20] : r[4] === 2 && energyKind(r) === 1 ? 2 : STANDARD_MARKS.has(r[11]) ? 2 : EXPANDED_ERAS.has(sets[r[0]][2]) ? 1 : 0;
const energyKind = (r) => r[14] || (r[4] === 2 ? (BASIC_ENERGY.test(r[2]) ? 1 : 2) : 0);
export const STAGES = [["Basic", "Basic"], ["Stage1", "Stage 1"], ["Stage2", "Stage 2"], ["MEGA", "Mega"], ["VMAX", "VMAX"], ["VSTAR", "VSTAR"], ["BREAK", "BREAK"], ["V-UNION", "V-UNION"], ["LEVEL-UP", "LV.X"], ["Baby", "Baby"], ["RESTORED", "Restored"]];
export const SUFFIXES = [["ex", "ex"], ["EX", "EX"], ["V", "V"], ["GX", "GX"], ["TAG TEAM-GX", "TAG TEAM"], ["Prime", "Prime"], ["Legend", "LEGEND"], ["SP", "SP"]];
export const MARKS = ["D", "E", "F", "G", "H", "I", "J"];
// Legal in (English cards): Standard, or Expanded (which also takes every Standard card)
export const FORMATS = [["standard", "Standard"], ["expanded", "Expanded"]];
export const OPS = [["gte", "at least"], ["lte", "at most"], ["eq", "exactly"]];
// db: only with the database (TCGdex can't sort or search by these)
export const SORTS = [["new", "Newest set"], ["old", "Oldest set"], ["name", "Name A–Z"], ["name-z", "Name Z–A"], ["hp", "HP, highest", true], ["hp-low", "HP, lowest", true], ["dex", "Pokédex no.", true]];
export const EMPTY = { name: "", cat: "", trainer: "", energy: "", types: [], stage: "", suffix: "", hpOp: "gte", hp: "", rtOp: "lte", rt: "", dex: "", set: "", rarity: "", illus: "", reg: "", legal: "", weak: [], resist: [], ability: "", cost: "" };
const DB_ONLY = ["weak", "resist", "ability", "cost"];
const on = (f, k) => (Array.isArray(f[k]) ? f[k].length > 0 : f[k] !== "" && f[k] != null);
const FILTERS = ["cat", "trainer", "energy", "types", "stage", "suffix", "hp", "rt", "dex", "set", "rarity", "illus", "reg", "legal", ...DB_ONLY];
export const filterCount = (f) => FILTERS.filter((k) => on(f, k)).length;
export const dbOnlyOn = (f) => DB_ONLY.some((k) => on(f, k));
// Something to search for: a name of 2+ letters or a filter (all cards at once would be too many)
export const searchable = (f) => f.name.trim().length >= 2 || filterCount(f) > 0;
const cmp = (op, a, b) => (op === "gte" ? a >= b : op === "lte" ? a <= b : a === b);
const byNum = (a, b) => (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0) || String(a.number).localeCompare(String(b.number));
const picture = (lang, serie, setId, localId) => `https://assets.tcgdex.net/${lang}/${serie}/${setId}/${localId}`;
// Japanese Scarlet & Violet cards have their picture at the usual place even when TCGdex leaves it out
const jaPicture = (c) => c.image || (/^SV/.test(c.id) && !/^SV-P/.test(c.id) ? picture("ja", "SV", setIdOf(c), c.localId) : "");
const POCKET = /\/tcgp\//; // TCG Pocket (the phone game) cards are left out

// ---- Online (TCGdex)
const getJSON = async (path, lang, signal) => {
  const r = await fetch(`${API}${lang}/${path}`, { signal });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};
// Newest set first needs the sets' order: English sets come oldest first from TCGdex; Japanese ones use the app's list
const orders = {};
async function setOrder(lang) {
  if (!orders[lang]) {
    orders[lang] =
      lang === "ja"
        ? Promise.resolve(new Map([...Object.keys(JA_SETS), ...Object.keys(JA_MORE)].map((id, i) => [id, i])))
        : getJSON("sets", "en").then((l) => new Map(l.map((s, i) => [s.id, i]))).catch(() => new Map());
  }
  return orders[lang];
}
function sortList(list, sort, place) {
  const out = [...list];
  if (sort === "name") return out.sort((a, b) => a.name.localeCompare(b.name) || byNum(a, b));
  if (sort === "name-z") return out.sort((a, b) => b.name.localeCompare(a.name) || byNum(a, b));
  const dir = sort === "old" ? 1 : -1;
  const order = (x, y) => (x === y ? 0 : x == null ? -1 : y == null ? 1 : x < y ? -1 : 1); // numbers or dates
  return out.sort((a, b) => dir * order(place(a), place(b)) || byNum(a, b));
}
// The name box may also hold a card number and a set code (setcodes.js), as in Find card: "Raging Bolt SCR 111",
// "SCR 111", "SCR", "Pikachu SV2a". Returns the card number, the searches for the set the code means (first) and
// the plain search (null when only the code was typed, in capitals). Japanese: the plain search only when the
// code's set has none (searchAll).
function readName(f, lang) {
  const { words, number } = splitSearch(f.name);
  const plain = { ...f, name: words.join(" ") };
  const coded = f.set ? null : codeInSearch(words, Boolean(number), lang === "ja" ? (w) => jaSetOfCode(w, [...Object.keys(JA_SETS), ...Object.keys(JA_MORE)]) : setsOfCode);
  return { number, byCode: coded ? coded.ids.map((id) => ({ ...f, name: coded.rest, set: id })) : [], plain: coded?.alone && lang !== "ja" ? null : plain };
}
// One list from those searches: the number kept, no card twice. one(f) gives a search's cards; online (later)
// it gives a promise of them, and so does searchAll.
function searchAll(f, lang, one, later = false) {
  const { number, byCode, plain } = readName(f, lang);
  const fits = (c) => !number || num(c.number).toLowerCase() === number;
  const join = (coded, rest) => {
    const seen = new Set();
    return [...coded, ...rest].filter((c) => fits(c) && !seen.has(c.key) && seen.add(c.key));
  };
  const more = (coded) => (!plain || (lang === "ja" && coded.some(fits)) ? [] : one(plain));
  const coded = byCode.map(one);
  if (later) {
    // English asks both at once; Japanese asks the plain search only when the code's set has nothing
    const early = lang !== "ja" && plain ? one(plain) : null;
    return Promise.all(coded).then((lists) => lists.flat()).then((c) => Promise.resolve(early || more(c)).then((rest) => join(c, rest)));
  }
  return join(coded.flat(), more(coded.flat()));
}
// Every card that fits. One TCGdex search per Pokémon type chosen (any of them) and, for Japanese names, per Pokémon.
export async function searchOnline(f, lang, sort, signal) {
  const list = await searchAll(f, lang, (x) => onlineOnce(x, lang, signal), true);
  const order = await setOrder(lang);
  return sortList(list, sort === "hp" || sort === "hp-low" || sort === "dex" ? "new" : sort, (c) => order.get(c.setId));
}
async function onlineOnce(f, lang, signal) {
  const q = [];
  const add = (k, op, v) => q.push(`${k}=${op}:${encodeURIComponent(v)}`);
  if (f.cat) add("category", "eq", f.cat);
  if (f.trainer) add("trainerType", "eq", f.trainer);
  if (f.energy) add("energyType", "eq", f.energy === "Basic" ? "Normal" : f.energy);
  if (f.stage) add("stage", "eq", f.stage);
  if (f.suffix) add("suffix", "eq", f.suffix);
  if (on(f, "hp")) add("hp", f.hpOp, +f.hp);
  if (on(f, "rt")) add("retreat", f.rtOp, +f.rt);
  if (on(f, "dex")) add("dexId", "eq", +f.dex);
  if (f.set) add("set.id", "eq", f.set);
  if (f.rarity) add("rarity", "eq", f.rarity);
  if (f.illus.trim()) add("illustrator", "like", f.illus.trim());
  if (f.reg) add("regulationMark", "eq", f.reg);
  if (f.legal && lang !== "ja") q.push(`legal.${f.legal}=true`); // TCGdex takes true as it is, not "eq:true"
  const name = f.name.trim();
  let names = [null];
  let fits = () => true;
  if (name && lang === "ja" && !/[^\s\u0020-\u024f’]/.test(name)) {
    // an English name: the Pokémon it means, by Pokédex number
    const match = matchSpecies(await loadSpecies(), name);
    if (!match.found.length) return [];
    fits = match.fits;
    names = match.found.slice(0, 4).map((s) => ["dexId", "eq", s.dex, s.name]);
  } else if (name) names = [["name", "like", name]];
  const types = f.types.length ? f.types : [null];
  const asks = [];
  for (const t of types) for (const n of names) asks.push([t, n]);
  const found = await Promise.all(
    asks.map(([t, n]) => {
      const parts = [...q];
      if (t) parts.push(`types=eq:${t}`);
      if (n) parts.push(`${n[0]}=${n[1]}:${encodeURIComponent(n[2])}`);
      return getJSON(`cards?${parts.join("&")}`, lang, signal).then((list) => list.map((c) => ({ ...c, en: n?.[3] })));
    })
  );
  const seen = new Set();
  return found
    .flat()
    .filter((c) => c && !seen.has(c.id) && seen.add(c.id) && !POCKET.test(c.image || "") && fits(c.name))
    .map((c) => {
      const img = lang === "ja" ? jaPicture(c) : c.image;
      return { key: `${lang}:${c.id}`, cardId: c.id, lang, name: c.en ? englishName(c.name, c.en) : c.name, number: String(c.localId), img: img ? `${img}/low.webp` : "", setId: setIdOf(c) };
    });
}
// Sets and rarities for the filters, online
export const onlineLists = (lang) => loadLists(lang);

// ---- The database
const CACHE = "dex-finder-v1";
const KEPT = "dexFinder"; // what is downloaded: { en: { built, bytes, cards, sets }, ja }
export function keptDb() {
  try {
    const x = JSON.parse(localStorage.getItem(KEPT) || "{}");
    return x && typeof x === "object" ? x : {};
  } catch {
    return {};
  }
}
const keep = (kept) => {
  try {
    localStorage.setItem(KEPT, JSON.stringify(kept));
  } catch {
    /* the database still works this visit */
  }
};
async function finderFile(file, init) {
  try {
    const r = await fetch(`finder/${file}`, init);
    if (r.ok) return r;
  } catch {
    /* next */
  }
  const r = await fetch(RAW + file, init);
  if (!r.ok) throw new Error(r.status);
  return r;
}
// What can be downloaded: { en: { file, bytes, cards, sets, built }, ja }
export async function dbManifest() {
  const m = await (await finderFile("manifest.json", { cache: "no-cache" })).json();
  return m && typeof m === "object" ? m : {};
}
const dbs = {};
function prepare(d) {
  if (!d || d.v !== 1 || !Array.isArray(d.cards) || !Array.isArray(d.sets) || !d.dict) throw new Error("not a card database");
  return { lang: d.lang, built: d.built, sets: d.sets, dict: d.dict, rows: d.cards };
}
// Downloads one language's database. onProgress(bytes so far, bytes in all). Stored in the browser's app storage.
export async function downloadDb(lang, entry, onProgress, signal) {
  const r = await finderFile(`${entry.file}?v=${encodeURIComponent(entry.built)}`, { cache: "no-store", signal });
  const reader = r.body.getReader();
  const parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    onProgress?.(Math.min(got, entry.bytes), entry.bytes);
  }
  const text = new TextDecoder().decode(await new Blob(parts).arrayBuffer());
  const db = prepare(JSON.parse(text));
  await (await caches.open(CACHE)).put(`finder-${lang}`, new Response(text, { headers: { "content-type": "application/json" } }));
  dbs[lang] = Promise.resolve(db);
  keep({ ...keptDb(), [lang]: { built: entry.built, bytes: text.length, cards: db.rows.length, sets: db.sets.length } });
  return db;
}
export function loadDb(lang) {
  if (!keptDb()[lang] || typeof caches === "undefined") return Promise.resolve(null);
  return (dbs[lang] ||= caches
    .open(CACHE)
    .then((c) => c.match(`finder-${lang}`))
    .then((r) => (r ? r.json().then(prepare) : null))
    .catch(() => null)
    .then((db) => {
      if (!db) delete dbs[lang];
      return db;
    }));
}
export async function removeDb(lang) {
  delete dbs[lang];
  try {
    await (await caches.open(CACHE)).delete(`finder-${lang}`);
  } catch {
    /* gone already */
  }
  const kept = keptDb();
  delete kept[lang];
  keep(kept);
}

// Rows that fit the filters, as results. species: English Pokémon names (for Japanese cards), when known.
export function searchDb(db, f, sort, species) {
  const list = searchAll(f, db.lang, (x) => dbOnce(db, x, species));
  if (sort === "hp" || sort === "hp-low") return list.sort((a, b) => (sort === "hp" ? b.hp - a.hp : (a.hp || 1e9) - (b.hp || 1e9)) || a.name.localeCompare(b.name));
  if (sort === "dex") return list.sort((a, b) => (a.dex || 1e9) - (b.dex || 1e9) || b.date.localeCompare(a.date));
  return sortList(list, sort, (c) => c.date);
}
function dbOnce(db, f, species) {
  const { dict, sets, rows, lang } = db;
  const word = (k, i) => (i >= 0 ? dict[k][i] : "");
  const name = f.name.trim().toLowerCase();
  let fitsName = (r) => !name || r[2].toLowerCase().includes(name);
  if (name && lang === "ja" && species && !/[^\s\u0020-\u024f’]/.test(name)) {
    const match = matchSpecies(species, f.name);
    const dexes = new Set(match.found.map((s) => s.dex));
    fitsName = (r) => dexes.has(r[15]) && match.fits(r[2]);
  }
  const cat = CATEGORIES.findIndex(([k]) => k === f.cat);
  const codes = (list) => list.map((t) => TYPE_CODE[t]);
  const types = codes(f.types);
  const weak = codes(f.weak);
  const resist = codes(f.resist);
  const illus = f.illus.trim().toLowerCase();
  const rarity = f.rarity.toLowerCase();
  const hits = rows.filter(
    (r) =>
      fitsName(r) &&
      (!f.cat || r[4] === cat) &&
      (!f.trainer || word("trainer", r[13]) === f.trainer) &&
      (!f.energy || energyKind(r) === (f.energy === "Basic" ? 1 : 2)) &&
      (!types.length || types.some((t) => r[5].includes(t))) &&
      (!f.stage || word("stage", r[6]) === f.stage) &&
      (!f.suffix || word("suffix", r[12]) === f.suffix) &&
      (!on(f, "hp") || (r[7] > 0 && cmp(f.hpOp, r[7], +f.hp))) &&
      (!on(f, "rt") || (r[8] >= 0 && cmp(f.rtOp, r[8], +f.rt))) &&
      (!on(f, "dex") || r[15] === +f.dex) &&
      (!f.set || sets[r[0]][0] === f.set) &&
      (!rarity || word("rarity", r[9]).toLowerCase() === rarity) &&
      (!illus || word("illus", r[10]).toLowerCase().includes(illus)) &&
      (!f.reg || r[11] === f.reg) &&
      (!f.legal || lang === "ja" || legalKind(r, sets) >= (f.legal === "standard" ? 2 : 1)) &&
      (!weak.length || weak.some((t) => r[16].includes(t))) &&
      (!resist.length || resist.some((t) => r[17].includes(t))) &&
      (!f.ability || (r[4] === 0 && r[19] === (f.ability === "yes" ? 1 : 0))) &&
      (!on(f, "cost") || (r[4] === 0 && r[18] <= +f.cost))
  );
  return hits.map((r) => {
    const s = sets[r[0]];
    const en = lang === "ja" && species?.[r[15] - 1] ? englishName(r[2], species[r[15] - 1]) : "";
    return { key: `${lang}:${s[0]}-${r[1]}`, cardId: `${s[0]}-${r[1]}`, lang, name: en || r[2], number: r[1], img: r[3] ? `${picture(lang, s[2], s[0], r[1])}/low.webp` : "", setId: s[0], row: r, hp: r[7], dex: r[15], date: s[3] };
  });
}

// A row's full details, as Find card would give them (for the card window, which can then add it, also offline)
export async function detailsFromRow(db, row) {
  const s = db.sets[row[0]];
  const card = {
    id: `${s[0]}-${row[1]}`,
    localId: row[1],
    name: row[2],
    image: row[3] ? picture(db.lang, s[2], s[0], row[1]) : "",
    set: { id: s[0], name: s[1], cardCount: { official: s[4], total: s[5] } },
    rarity: row[9] >= 0 ? db.dict.rarity[row[9]] : "",
    types: [...row[5]].map((c) => TYPE_NAME[c]).filter(Boolean),
    category: ["Pokemon", "Trainer", "Energy"][row[4]] || "",
    illustrator: row[10] >= 0 ? db.dict.illus[row[10]] : "",
    dexId: row[15] ? [row[15]] : [],
  };
  const species = db.lang === "ja" && row[15] ? await loadSpecies().catch(() => null) : null;
  return cardDetails(pickOf(card, String(s[3] || "").slice(0, 4), db.lang, species?.[row[15] - 1] || ""));
}
