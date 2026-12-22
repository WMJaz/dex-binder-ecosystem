// Builds Advance Finder's offline card databases from TCGdex: docs/finder/en.json, ja.json and manifest.json,
// and set-codes.json (English set codes, for the app's set codes).
// Run by .github/workflows/finder-db.yml once a week (node tools/finder-db.mjs en ja). It only asks TCGdex again for
// sets that are new, changed or recent; the rest comes from the last database. TCG Pocket sets are left out.
//
// File: { v, lang, built, sets: [[id, name, serieId, releaseDate, official, total]], dict: { rarity, illus, stage,
//   suffix, trainer }, cards: [row] }. A row is an array (short, so the file stays small), see COLS.
import { writeSetFiles } from "./set-files.mjs";
import { readFile, writeFile, mkdir } from "node:fs/promises";

const API = process.env.TCGDEX_API || "https://api.tcgdex.net/v2/";
const OUT = process.env.FINDER_OUT || "docs/finder";
const FRESH_DAYS = 60; // sets younger than this are asked again (new cards and fixes still come in)
const COLS = ["set", "localId", "name", "image", "category", "types", "stage", "hp", "retreat", "rarity", "illus", "reg", "suffix", "trainer", "energy", "dex", "weak", "resist", "cost", "ability", "legal"];
// One letter per type, as on the cards' energy symbols
export const TYPE = { Grass: "G", Fire: "R", Water: "W", Lightning: "L", Psychic: "P", Fighting: "F", Darkness: "D", Metal: "M", Dragon: "N", Fairy: "Y", Colorless: "C" };
const CATEGORY = { Pokemon: 0, Trainer: 1, Energy: 2 };
// Energy column: 1 basic, 2 special, 0 not an energy card. TCGdex calls basic energy "Normal"; the few energy cards
// with no type are basic when named like one (the same rule as BASIC_ENERGY in the app's finder.js), else special.
const BASIC_ENERGY = /^(?:basic\s+)?(?:grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy)\s+energy$|^基本.+エネルギー$/i;
const energyKind = (c) =>
  c.category !== "Energy" ? 0 : c.energyType === "Normal" || c.energyType === "Basic" ? 1 : c.energyType === "Special" ? 2 : BASIC_ENERGY.test(String(c.name || "")) ? 1 : 2;
const POCKET = /^tcgp$/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path, lang) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`${API}${lang}/${path}`, { headers: { "user-agent": "dex-binder finder-db (github.com/WMJaz/dex-binder-ecosystem)" } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`${r.status} ${path}`);
      return await r.json();
    } catch (e) {
      if (i >= 4) throw e;
      await sleep(1000 * 2 ** i);
    }
  }
}
// Runs jobs a few at a time
async function pool(items, size, job) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await job(items[i], i);
      }
    })
  );
  return out;
}
// Words kept once in a list; rows hold their place in it
function dictionary() {
  const list = [];
  const at = new Map();
  return { list, id: (w) => (w ? (at.has(w) ? at.get(w) : (list.push(w), at.set(w, list.length - 1), list.length - 1)) : -1) };
}
const codes = (list) => (list || []).map((t) => TYPE[t?.type ?? t] || "").join("");
// Japanese Scarlet & Violet cards without a picture field still have one at the usual place (as in the app)
const hasPicture = (c, lang, setId) => (c.image ? 1 : lang === "ja" && /^SV/.test(setId) && !/^SV-P/.test(setId) ? 1 : 0);

async function build(lang) {
  let old = null;
  try {
    old = JSON.parse(await readFile(`${OUT}/${lang}.json`, "utf8"));
  } catch {
    /* first build */
  }
  const oldSets = new Map((old?.sets || []).map((s, i) => [s[0], { meta: s, rows: (old.cards || []).filter((r) => r[0] === i) }]));
  const list = (await get("sets", lang)) || [];
  console.log(`${lang}: ${list.length} sets listed`);
  const dicts = { rarity: dictionary(), illus: dictionary(), stage: dictionary(), suffix: dictionary(), trainer: dictionary() };
  const sets = [];
  const cards = [];
  const setCodes = {}; // set codes printed on cards ("sv07": "SCR"), for the app's set-codes.json
  // Legal column (English): 2 Standard (and Expanded), 1 Expanded only, 0 neither. Two lists from TCGdex each time,
  // so kept rows follow each year's rotation without asking for every card again.
  const legalList = async (format) => {
    if (lang !== "en") return null;
    const l = await get(`cards?legal.${format}=true`, lang).catch(() => null);
    return Array.isArray(l) && l.length ? new Set(l.map((c) => c.id)) : null;
  };
  const standard = await legalList("standard");
  const expanded = await legalList("expanded");
  const legalOf = (id, fallback) => (standard && expanded ? (standard.has(id) ? 2 : expanded.has(id) ? 1 : 0) : fallback);
  let asked = 0;
  for (const brief of list) {
    const set = await get(`sets/${encodeURIComponent(brief.id)}`, lang);
    if (!set || POCKET.test(set.serie?.id || "") || !Array.isArray(set.cards) || !set.cards.length) continue;
    const meta = [set.id, set.name, set.serie?.id || "", String(set.releaseDate || "").slice(0, 10), set.cardCount?.official || 0, set.cardCount?.total || set.cards.length];
    const young = !meta[3] || Date.now() - Date.parse(meta[3]) < FRESH_DAYS * 864e5;
    const before = oldSets.get(set.id);
    let full;
    if (before && !young && before.rows.length === set.cards.length) {
      // the same as last time: the old rows, their words looked up again in the new lists
      full = before.rows.map((r) => ({ kept: r }));
    } else {
      full = await pool(set.cards, 6, (c) => get(`cards/${encodeURIComponent(c.id)}`, lang).then((x) => x || { ...c, missing: true }));
      asked += set.cards.length;
    }
    if (set.abbreviation?.official) setCodes[set.id] = String(set.abbreviation.official);
    const at = sets.push(meta) - 1;
    for (const c of full) {
      if (c.kept) {
        const r = [...c.kept];
        r[0] = at;
        const word = (k, i) => (r[i] >= 0 ? dicts[k].id(old.dict[k][r[i]]) : -1);
        r[6] = word("stage", 6);
        r[9] = word("rarity", 9);
        r[10] = word("illus", 10);
        r[12] = word("suffix", 12);
        r[13] = word("trainer", 13);
        if (r[4] === 2 && !r[14]) r[14] = BASIC_ENERGY.test(r[2]) ? 1 : 2;
        r[20] = legalOf(`${set.id}-${r[1]}`, typeof r[20] === "number" ? r[20] : 0);
        cards.push(r);
        continue;
      }
      const cost = Math.max(0, ...(c.attacks || []).map((a) => (a.cost || []).length));
      cards.push([
        at,
        String(c.localId ?? ""),
        String(c.name || ""),
        hasPicture(c, lang, set.id),
        CATEGORY[c.category] ?? -1,
        codes(c.types),
        dicts.stage.id(c.stage),
        +c.hp || 0,
        Number.isFinite(c.retreat) ? c.retreat : -1,
        dicts.rarity.id(c.rarity),
        dicts.illus.id(c.illustrator),
        String(c.regulationMark || ""),
        dicts.suffix.id(c.suffix),
        dicts.trainer.id(c.trainerType),
        energyKind(c),
        +(c.dexId?.[0] || 0),
        codes(c.weaknesses),
        codes(c.resistances),
        cost,
        (c.abilities || []).length ? 1 : 0,
        lang === "en" ? legalOf(c.id || `${set.id}-${c.localId}`, c.legal?.standard ? 2 : c.legal?.expanded ? 1 : 0) : 0,
      ]);
    }
  }
  console.log(`${lang}: ${sets.length} sets, ${cards.length} cards (${asked} cards asked again)`);
  const dict = Object.fromEntries(Object.entries(dicts).map(([k, d]) => [k, d.list]));
  const body = { v: 1, lang, cols: COLS, sets, dict, cards };
  const same = old && JSON.stringify({ ...old, built: undefined }) === JSON.stringify({ ...body, built: undefined });
  const built = same ? old.built : new Date().toISOString();
  const text = JSON.stringify({ v: 1, lang, built, cols: COLS, sets, dict, cards });
  if (!same) await writeFile(`${OUT}/${lang}.json`, text);
  await writeSetFiles(OUT, { lang, sets, dict, cards }); // the small per-set files (set-files.mjs)
  return { file: `${lang}.json`, bytes: Buffer.byteLength(text), cards: cards.length, sets: sets.length, built, changed: !same, setCodes };
}

async function main() {
  const langs = process.argv.slice(2).filter((l) => /^(en|ja)$/.test(l));
  if (!langs.length) throw new Error("Usage: node tools/finder-db.mjs en ja");
  await mkdir(OUT, { recursive: true });
  let manifest = { v: 1 };
  try {
    manifest = JSON.parse(await readFile(`${OUT}/manifest.json`, "utf8"));
  } catch {
    /* first build */
  }
  for (const lang of langs) {
    const { changed, setCodes, ...entry } = await build(lang);
    manifest[lang] = entry;
    console.log(`${lang}: ${changed ? "updated" : "no change"}, ${(entry.bytes / 1e6).toFixed(2)} MB`);
    // English set codes for the app (setcodes.js reads it once per visit); Japanese set ids are already codes
    if (lang === "en" && Object.keys(setCodes).length) {
      const text = JSON.stringify({ en: setCodes });
      const before = await readFile(`${OUT}/set-codes.json`, "utf8").catch(() => "");
      if (text !== before) await writeFile(`${OUT}/set-codes.json`, text);
    }
  }
  await writeFile(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 1));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
