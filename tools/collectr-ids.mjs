// Collectr pages for cards TCGdex has no TCGplayer number for (Japanese cards, many promos and older special cards).
// Collectr's product numbers are TCGplayer's. TCGplayer's catalogue comes from TCGCSV (a free daily copy of it:
// tcgcsv.com), Pokémon (category 3) and Pokémon Japan (85). Each TCGdex set is matched to a TCGplayer set ("group"),
// then each card by its printed number. Run by .github/workflows/collectr-ids.yml once a week.
//
//   node tools/collectr-ids.mjs        reads docs/finder/en.json and ja.json (the card lists), writes docs/collectr/
//
// Matching a set: English, first by TCGdex's own TCGplayer numbers (a few cards of the set are asked: the group that
// holds them is the set's), else by name. Japanese: by set code (TCGplayer's abbreviation is TCGdex's set id, "SV2a"),
// else by the set's English name (docs/ja-sets.json). SET_OVERRIDES pins a set by hand when both miss.
// Files: docs/collectr/<lang>/<setId>.json { "<localId>": productId } and docs/collectr/manifest.json
//   { v, built, counts: { en: { cards, matched }, ja }, sets: { en: { setId: [groupId, matched, cards, how] } },
//     unmatched: { en: [[setId, name]], ja } }
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";

const CSV = "https://tcgcsv.com/tcgplayer";
const TCGDEX = process.env.TCGDEX_API || "https://api.tcgdex.net/v2/";
const OUT = process.env.COLLECTR_OUT || "docs/collectr";
const CATEGORY = { en: 3, ja: 85 };
const UA = { "user-agent": "dex-binder collectr-ids (github.com/WMJaz/dex-binder-ecosystem)" };
// TCGdex set id -> TCGplayer group id, for sets neither way finds (filled in from the run's unmatched list)
const SET_OVERRIDES = { en: {}, ja: {} };
// Collectr opens TCGplayer's numbers for Japanese cards only from Hot Air Arena (SV9a, group 24260) on; older
// Japanese sets have Collectr's own numbers, which no public list gives, so those keep Collectr's search.
// Checked by hand on 30 Dec 2026: SV9 (24173) and older showed "you're lost", SV9a and newer opened the card.
const JA_PAGES_FROM = 24260;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.json();
    } catch (e) {
      if (i >= 4) throw e;
      await sleep(1000 * 2 ** i);
    }
  }
}
async function pool(items, size, job) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await job(items[i], i);
    }
  }));
  return out;
}

// "006/165" -> "6", "XY126" -> "XY126", "TG02/TG30" -> "TG2", "SWSH001" -> "SWSH1"
export const num = (s) => String(s || "").split("/")[0].trim().toUpperCase().replace(/^([A-Z-]*)0+(?=\d)/, "$1");
// a set name made comparable: "SV03: Obsidian Flames" / "Obsidian Flames" -> "obsidianflames"
export const setName = (s) =>
  String(s || "")
    .replace(/^[A-Za-z0-9.+-]{1,8}:\s*/, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/pok[eé]mon|black star|cards?|the /g, "")
    .replace(/promos?/g, "promo")
    .replace(/[^a-z0-9]/g, "");
// the product name without its number and extras: "Charizard ex - 199/165" -> "charizard ex"
const plain = (n) => String(n || "").replace(/\s*-\s*[A-Z0-9-]+\/?[A-Z0-9-]*\s*$/i, "").trim().toLowerCase();

async function catalogue(lang) {
  const groups = (await json(`${CSV}/${CATEGORY[lang]}/groups`))?.results || [];
  const products = new Map(); // productId -> groupId
  const cards = new Map(); // groupId -> Map(number -> [{ id, name }])
  await pool(groups, 4, async (g) => {
    const list = (await json(`${CSV}/${CATEGORY[lang]}/${g.groupId}/products`))?.results || [];
    const byNum = new Map();
    for (const p of list) {
      products.set(p.productId, g.groupId);
      const n = (p.extendedData || []).find((x) => x.name === "Number")?.value;
      if (!n) continue; // sealed products, code cards
      const k = num(n);
      if (!byNum.has(k)) byNum.set(k, []);
      byNum.get(k).push({ id: p.productId, name: p.name });
    }
    cards.set(g.groupId, byNum);
  });
  return { groups, products, cards };
}

// a few cards of an English set: their TCGplayer numbers, from TCGdex
async function tcgdexNumbers(setId, localIds) {
  const ids = [];
  for (const id of localIds) {
    const c = await json(`${TCGDEX}en/cards/${encodeURIComponent(`${setId}-${id}`)}`);
    for (const v of c?.variants_detailed || []) if (Number.isInteger(v?.thirdParty?.tcgplayer)) ids.push(v.thirdParty.tcgplayer);
    for (const v of Object.values(c?.pricing?.tcgplayer || {})) if (Number.isInteger(v?.productId)) ids.push(v.productId);
    if (ids.length >= 2) break;
  }
  return ids;
}

async function build(lang, jaNames) {
  const db = JSON.parse(await readFile(`docs/finder/${lang}.json`, "utf8"));
  const cat = await catalogue(lang);
  const byName = new Map();
  const byAbbr = new Map();
  for (const g of cat.groups) {
    const n = setName(g.name);
    byName.set(n, byName.has(n) ? null : g.groupId); // two groups with the same name: neither
    const a = String(g.abbreviation || "").toLowerCase();
    if (a) byAbbr.set(a, byAbbr.has(a) ? null : g.groupId);
  }
  const setCards = new Map(); // setId -> [localId, name]
  for (const row of db.cards) {
    const s = db.sets[row[0]][0];
    if (!setCards.has(s)) setCards.set(s, []);
    setCards.get(s).push([row[1], row[2]]);
  }
  const sets = {};
  const unmatched = [];
  let all = 0;
  let matched = 0;
  await pool(db.sets, 3, async ([id, name]) => {
    const list = setCards.get(id) || [];
    all += list.length;
    let group = SET_OVERRIDES[lang][id] || null;
    let how = group ? "by hand" : "";
    if (!group && lang === "en") {
      // the group that holds TCGdex's own numbers for this set
      const step = Math.max(1, Math.floor(list.length / 4));
      const pick = [0, step, step * 2, step * 3].map((i) => list[i]?.[0]).filter(Boolean);
      const found = (await tcgdexNumbers(id, pick)).map((p) => cat.products.get(p)).filter(Boolean);
      if (found.length) (group = found[0]), (how = "numbers");
    }
    if (!group && lang === "ja" && byAbbr.get(id.toLowerCase())) (group = byAbbr.get(id.toLowerCase())), (how = "code");
    if (!group) {
      const n = setName(lang === "ja" ? jaNames[id] || "" : name);
      if (n && byName.get(n)) (group = byName.get(n)), (how = "name");
    }
    if (!group) return void unmatched.push([id, lang === "ja" ? jaNames[id] || name : name, list.length]);
    if (lang === "ja" && group < JA_PAGES_FROM) return void (sets[id] = [group, 0, list.length, "older"]);
    const byNum = cat.cards.get(group) || new Map();
    const out = {};
    for (const [localId, cardName] of list) {
      const options = byNum.get(num(localId));
      if (!options?.length) continue;
      // English: the same Pokémon (first word); then the plainest product (no "(... Pattern)" or other extras)
      const first = String(cardName || "").toLowerCase().split(/\s+/)[0];
      const fits = lang === "en" ? options.filter((o) => plain(o.name).startsWith(first)) : options;
      if (!fits.length) continue;
      fits.sort((a, b) => plain(a.name).length - plain(b.name).length || a.id - b.id);
      out[localId] = fits[0].id;
    }
    const n = Object.keys(out).length;
    matched += n;
    sets[id] = [group, n, list.length, how];
    if (n) {
      await mkdir(`${OUT}/${lang}`, { recursive: true });
      await writeFile(`${OUT}/${lang}/${id}.json`, JSON.stringify(out));
    }
  });
  return { sets, unmatched: unmatched.sort((a, b) => b[2] - a[2]), counts: { cards: all, matched } };
}

async function main() {
  // English names of Japanese sets: the app's list (japan.js) and the ones added since (docs/ja-sets.json)
  const { JA_SETS } = await import("../dexbinder-frontend/src/label-maker/japan.js");
  const added = JSON.parse(await readFile("docs/ja-sets.json", "utf8").catch(() => "{}")).sets || {};
  const names = Object.fromEntries(Object.entries({ ...JA_SETS, ...added }).map(([k, v]) => [k, Array.isArray(v) ? v[0] : String(v || "")]));
  await rm(OUT, { recursive: true, force: true });
  const en = await build("en", {});
  const ja = await build("ja", names);
  const manifest = { v: 1, built: new Date().toISOString(), counts: { en: en.counts, ja: ja.counts }, sets: { en: en.sets, ja: ja.sets }, unmatched: { en: en.unmatched, ja: ja.unmatched } };
  await writeFile(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 1));
  for (const lang of ["en", "ja"]) {
    const c = manifest.counts[lang];
    console.log(`${lang}: ${c.matched} of ${c.cards} cards matched (${Math.round((c.matched / Math.max(1, c.cards)) * 100)}%), ${Object.keys(manifest.sets[lang]).length} sets matched, ${manifest.unmatched[lang].length} not`);
    for (const [id, name, n] of manifest.unmatched[lang].slice(0, 40)) console.log(`   not matched: ${id} ${name} (${n} cards)`);
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
