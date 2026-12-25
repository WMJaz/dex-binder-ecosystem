// Builds the "Where to find" lists (docs/where/): which products (decks, boxes and collections, promos, Prize Packs)
// held each English card, read from Bulbapedia through its official API (https://bulbapedia.bulbagarden.net/w/api.php).
// Run by .github/workflows/where-db.yml once a week (node tools/where-db.mjs). Bulbapedia's text is CC BY-NC-SA: only
// product names, kinds, dates and card lists are kept, and the app credits Bulbapedia under the list.
//
// Sources (English products):
//  - the "<Series> TCG Series merchandise" pages: one section per product, with its release date and its cards
//    ("*{{TCG ID|Silver Tempest|Forest Seal Stone|156}} (Silver Tempest 156; Non Holofoil)")
//  - the deck pages (Category:Theme Decks): each deck's full list
//  - the Play! Pokémon Prize Pack pages: every card, foil or standard
//  - the Black Star Promos pages: each promo and the product it came in
// Cards are matched to TCGdex by set name and number (docs/finder/en.json, the Advance Finder database). A card's list
// holds every product with the same card in any version (decided Dec 25): Trainers and Energy by name, Pokémon by name
// and attacks (asked from TCGdex once per card, kept in tools/where-attacks.json).
//
// Files: docs/where/products.json { v, built, products: [[name, kind, date, page, order]] }, kind 0 decks, 1 boxes and
// collections, 2 promos, 3 Prize Packs; date "YYYY-MM-DD" or ""; page = Bulbapedia page (and #section).
// docs/where/en/<setId>.json { v, cards: { localId: [[product, version, viaSet, viaNumber], ...] } } (via: the print the
// product held, when it is another print of the same card).
// If Bulbapedia can't be read, or far fewer products are found than last time, nothing is written (the last good
// lists stay).
import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";

const WIKI = process.env.BULBA_API || "https://bulbapedia.bulbagarden.net/w/api.php";
const TCGDEX = process.env.TCGDEX_API || "https://api.tcgdex.net/v2/";
const OUT = process.env.WHERE_OUT || "docs/where";
const FINDER = process.env.FINDER_DB || "docs/finder/en.json";
const CACHE = process.env.WHERE_CACHE || "tools/where-attacks.json";
const UA = "dex-binder where-to-find (github.com/WMJaz/dex-binder-ecosystem)";
export const KIND = { deck: 0, box: 1, promo: 2, prize: 3 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Bulbapedia API: one request at a time, a short pause between them, retries when busy
let last = 0;
async function wiki(params) {
  const url = `${WIKI}?${new URLSearchParams({ format: "json", formatversion: "2", maxlag: "5", ...params })}`;
  for (let i = 0; ; i++) {
    const wait = last + 400 - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    try {
      const r = await fetch(url, { headers: { "user-agent": UA, "api-user-agent": UA } });
      if (r.status === 429 || r.status === 503) throw Object.assign(new Error(`${r.status}`), { retry: +r.headers.get("retry-after") || 0 });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      const j = await r.json();
      if (j.error?.code === "maxlag") throw Object.assign(new Error("maxlag"), { retry: 5 });
      if (j.error) throw new Error(`${j.error.code}: ${j.error.info}`);
      return j;
    } catch (e) {
      if (i >= 5) throw e;
      await sleep(1000 * Math.max(e.retry || 0, 2 ** i));
    }
  }
}
// The text of pages, 50 a request; follows redirects. Map title -> wikitext
async function texts(titles) {
  const out = new Map();
  // big pages a few at a time (an answer has a size limit; what doesn't fit comes with "continue")
  const size = titles.some((t) => /merchandise/.test(t)) ? 4 : 50;
  for (let i = 0; i < titles.length; i += size) {
    let cont = {};
    do {
      const j = await wiki({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: titles.slice(i, i + size).join("|"), ...cont });
      for (const p of j.query?.pages || []) {
        const text = p.revisions?.[0]?.slots?.main?.content;
        if (text != null && !out.has(p.title)) out.set(p.title, text);
      }
      cont = j.continue?.rvcontinue ? j.continue : null;
    } while (cont);
  }
  return out;
}
async function categoryPages(cat) {
  const out = [];
  let cont = {};
  do {
    const j = await wiki({ action: "query", list: "categorymembers", cmtitle: `Category:${cat}`, cmnamespace: "0", cmlimit: "500", ...cont });
    out.push(...(j.query?.categorymembers || []).map((m) => m.title));
    cont = j.continue || null;
  } while (cont);
  return out;
}
async function search(query) {
  const j = await wiki({ action: "query", list: "search", srsearch: query, srnamespace: "0", srlimit: "100", srprop: "" });
  return (j.query?.search || []).map((s) => s.title);
}

// ---- Wikitext reading
// The templates in a text at the top level, with their parameters split on | (not inside nested templates or links)
export function templates(text, from = 0, to = text.length) {
  const out = [];
  let i = from;
  while (i < to) {
    const at = text.indexOf("{{", i);
    if (at < 0 || at >= to) break;
    const end = closeOf(text, at);
    if (end < 0) break;
    const inner = text.slice(at + 2, end - 2);
    const params = split(inner);
    out.push({ name: params[0].trim(), params: params.slice(1), start: at, end });
    i = end;
  }
  return out;
}
// Where the {{ ... }} or [[ ... ]] opened at `at` closes (index after it), -1 if it never does
function closeOf(text, at) {
  let depth = 0;
  for (let i = at; i < text.length - 1; i++) {
    const two = text[i] + text[i + 1];
    if (two === "{{" || two === "[[") {
      depth++;
      i++;
    } else if (two === "}}" || two === "]]") {
      depth--;
      i++;
      if (!depth) return i + 1;
    }
  }
  return -1;
}
function split(inner) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < inner.length; i++) {
    const two = inner[i] + (inner[i + 1] || "");
    if (two === "{{" || two === "[[") {
      depth++;
      cur += two;
      i++;
    } else if ((two === "}}" || two === "]]") && depth) {
      depth--;
      cur += two;
      i++;
    } else if (inner[i] === "|" && !depth) {
      out.push(cur);
      cur = "";
    } else cur += inner[i];
  }
  out.push(cur);
  return out;
}
// A named parameter ("release=…") of a template
const named = (t, key) => {
  for (const p of t.params) {
    const m = p.match(/^\s*([\w ]+?)\s*=([\s\S]*)$/);
    if (m && m[1].toLowerCase() === key) return m[2].trim();
  }
  return "";
};
// Every card a piece of text names: {{TCG ID|Set|Name|Number}} or [[Name (Set Number)|…]]. Each: { set, number, at }
export function cardRefs(text) {
  const out = [];
  let i = 0;
  for (;;) {
    const at = text.indexOf("{{TCG ID|", i);
    if (at < 0) break;
    const end = closeOf(text, at);
    if (end < 0) break;
    const p = split(text.slice(at + 2, end - 2)).map((s) => s.trim());
    if (p[1] && p[3]) out.push({ set: p[1], number: p[3], at });
    i = end;
  }
  for (const m of text.matchAll(/\[\[([^\]|[]+?) \(([^()\]|[]+?) ([A-Za-z]*\d+[A-Za-z]?)\)(?:\|[^\]]*)?\]\]/g)) {
    if (/^(?:Image|File|Category):/i.test(m[1])) continue;
    out.push({ set: m[2], number: m[3], at: m.index });
  }
  return out.sort((a, b) => a.at - b.at);
}
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
// The first full date in a text ("November 17, 2023" → "2023-11-17"); a month and year alone gives the 1st
export function firstDate(text) {
  const plain = String(text || "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1");
  const full = plain.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}),? (\d{4})\b/i);
  if (full) return `${full[3]}-${String(MONTHS.indexOf(full[1].toLowerCase()) + 1).padStart(2, "0")}-${full[2].padStart(2, "0")}`;
  const month = plain.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December),? (\d{4})\b/i);
  if (month) return `${month[2]}-${String(MONTHS.indexOf(month[1].toLowerCase()) + 1).padStart(2, "0")}-01`;
  return "";
}
// Plain words from wikitext: links and templates to their shown text
export function plain(text) {
  let s = String(text || "");
  for (let n = 0; n < 4; n++) {
    s = s
      .replace(/\{\{TCGMerch\|([^{}]*)\}\}/g, (_, p) => {
        const a = p.split("|");
        return (a[3] || a[2] || "").trim();
      })
      .replace(/\{\{TCG ID\|([^{}]*)\}\}/g, (_, p) => {
        const a = p.split("|");
        return (a[3] || a[1] || "").trim();
      })
      .replace(/\{\{(TCG|p|OBP|rf|tt)\|([^{}]*)\}\}/g, (_, t, p) => {
        const a = p.split("|");
        return (t === "TCG" || t === "p" ? a[a.length - 1] : a[0]).trim();
      })
      .replace(/\{\{[^{}]*\}\}/g, "");
  }
  return s
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/'''?/g, "")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}
// A product's name for matching the same product from two pages
export const productKey = (name) =>
  plain(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s*\(tcg\)\s*$/, "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/[—–]/g, "-")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9-]+/g, " ")
    .trim();
// A version note as shown in the app: "Non Holofoil" → "Non-holo", "Mirage Holofoil" → "Mirage Holo"
export function versionText(note) {
  const s = plain(note)
    .replace(/\bNon[- ]Holofoil\b/i, "Non-holo")
    .replace(/\bHolofoil\b/gi, "Holo")
    .replace(/^Standard Set Foil$/i, "Foil")
    .replace(/^Standard Set$/i, "Standard")
    .trim();
  return s.length > 40 ? s.slice(0, 40).trim() : s;
}
// What kind of product a name sounds like
export function kindOf(name, fallback = KIND.box) {
  if (/prize pack/i.test(name)) return KIND.prize;
  if (/\bdecks?\b|battle academy|trainer kit|starter set|\bkit\b.*\bdeck/i.test(name)) return KIND.deck;
  if (/\b(box|collection|tin|tins|chest|blister|blisters|bundle|kit|pack|calendar|binder|portfolio|showcase)\b/i.test(name)) return KIND.box;
  return fallback;
}

// ---- The sources
// A merchandise page: one product per section heading. Cards: the bullet lines that name a card
export function merchProducts(title, text) {
  const out = [];
  const heads = [...text.matchAll(/^(={2,4})\s*(.+?)\s*\1\s*$/gm)];
  heads.forEach((h, n) => {
    const body = text.slice(h.index + h[0].length, n + 1 < heads.length ? heads[n + 1].index : text.length);
    const name = plain(h[2]);
    if (!name) return;
    const cards = [];
    for (const line of body.split("\n")) {
      if (!/^\*/.test(line)) continue;
      const refs = cardRefs(line);
      if (!refs.length) continue;
      // "(Silver Tempest 156; Non Holofoil)": the version after the semicolon
      const note = line.slice(closeAfter(line, refs[0])).match(/\(([^()]*(?:\([^()]*\)[^()]*)*)\)/);
      const version = note && note[1].includes(";") ? versionText(note[1].split(";").slice(1).join(";")) : "";
      cards.push({ ...refs[0], version });
    }
    if (!cards.length) return;
    const main = body.match(/\{\{main\|([^}|]+)/i);
    out.push({ name, kind: kindOf(name), date: firstDate(body), page: main ? main[1].trim() : `${title}#${name}`, cards });
  });
  return out;
}
function closeAfter(line, ref) {
  if (line.startsWith("{{TCG ID|", ref.at)) return closeOf(line, ref.at);
  const end = line.indexOf("]]", ref.at);
  return end < 0 ? ref.at : end + 2;
}
// A deck page: every card in its deck list templates; "Non Holofoil versions of …" in the text gives versions
export function deckProduct(title, text) {
  const info = templates(text).find((t) => /^DeckInfobox$/i.test(t.name));
  const cards = [];
  const seen = new Set();
  for (const t of allTemplates(text)) {
    if (!/decklist\/entry$/i.test(t.name)) continue;
    for (const r of cardRefs(t.params.join("|"))) {
      const k = `${r.set}|${r.number}`;
      if (!seen.has(k)) seen.add(k), cards.push({ ...r, version: "" });
    }
  }
  if (!cards.length) return null;
  for (const sentence of text.split(/(?<=\.)\s|\n/)) {
    const v = sentence.match(/\b(Non[- ]Holofoil|Reverse Holofoil|Cosmos Holofoil|Holofoil)\b(?: versions?)? (?:versions? )?of\b/i);
    if (!v) continue;
    for (const r of cardRefs(sentence)) {
      const c = cards.find((x) => x.set === r.set && x.number === r.number);
      if (c) c.version = versionText(v[1]);
    }
  }
  const name = plain((info && named(info, "title")) || title.replace(/\s*\(TCG\)$/, ""));
  return { name, kind: KIND.deck, date: firstDate(info ? named(info, "release") : "") || firstDate(text), page: title, cards };
}
// Every template, nested ones included
function allTemplates(text) {
  const out = [];
  const walk = (s) => {
    for (const t of templates(s)) {
      out.push(t);
      walk(s.slice(t.start + 2, t.end - 2));
    }
  };
  walk(text);
  return out;
}
// A Prize Pack page: its set list, "Standard Set Foil" or "Standard Set" per line
export function prizeProduct(title, text) {
  const info = templates(text).find((t) => /PromoInfobox$/i.test(t.name));
  const cards = [];
  for (const t of allTemplates(text)) {
    if (!/^Setlist\/entry$/i.test(t.name)) continue;
    const ref = cardRefs(t.params[2] || "")[0];
    if (!ref) continue;
    const version = versionText(t.params[6] || "");
    const had = cards.find((c) => c.set === ref.set && c.number === ref.number);
    if (had) had.version = [had.version, version].filter(Boolean).join(", ");
    else cards.push({ ...ref, version });
  }
  if (!cards.length) return null;
  const name = plain((info && named(info, "setname")) || title.replace(/\s*\(TCG\)$/, ""));
  return { name, kind: KIND.prize, date: firstDate(info ? named(info, "period") : "") || firstDate(text), page: title, cards };
}
// A Black Star Promos page: each promo (and its stamped kinds, one per line) with the product it came in
export function promoProducts(title, text) {
  const out = [];
  for (const t of allTemplates(text)) {
    if (!/^Setlist\/entry$/i.test(t.name)) continue;
    const pos = t.params.filter((p) => !/^\s*\d+\s*=/.test(p));
    const seventh = t.params.find((p) => /^\s*7\s*=/.test(p));
    const where = seventh ? seventh.replace(/^\s*7\s*=/, "") : pos[6] || "";
    const kinds = String(pos[2] || "").split(/<br\s*\/?>/i);
    const lines = where.split(/<br\s*\/?>/i);
    lines.forEach((line, i) => {
      if (/only\)|only\}\}|portuguese|spanish only|\(mexico\)|\(europe\)/i.test(line)) return;
      const kindText = kinds[Math.min(i, kinds.length - 1)] || "";
      const ref = cardRefs(kindText)[0] || cardRefs(pos[2] || "")[0];
      if (!ref) return;
      const stamp = kindText.match(/'''\[([^\]]+)\]'''/);
      for (const part of line.split(/\s+\/\s+/)) {
        const name = plain(part).replace(/\s*\(([^)]*)\)\s*$/, "").trim();
        if (!name || name.length > 90) continue;
        out.push({ name, ref, version: stamp ? versionText(stamp[1]) : "", order: +String(pos[0] || "").replace(/\D/g, "") || 0 });
      }
    });
  }
  return out;
}

// ---- Matching to TCGdex (the Advance Finder database)
const setKey = (name) =>
  String(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "");
export const numberKey = (n) => String(n).trim().toUpperCase().replace(/^([A-Z]*)0+(?=\d)/, "$1");
export function cardIndex(db) {
  const sets = db.sets.map((s) => ({ id: s[0], name: s[1], cards: new Map(), digits: new Map(), rows: [] }));
  const byName = new Map();
  for (const s of sets) byName.set(setKey(s.name), s);
  const dup = new Set();
  for (const r of db.cards) {
    const s = sets[r[0]];
    s.rows.push(r);
    s.cards.set(numberKey(r[1]), r);
    const d = numberKey(String(r[1]).replace(/^[A-Za-z]+/, ""));
    if (s.digits.has(d)) dup.add(`${s.id}|${d}`);
    s.digits.set(d, r);
  }
  for (const k of dup) {
    const [id, d] = k.split("|");
    sets.find((s) => s.id === id).digits.delete(d);
  }
  // "SVP Promo" → "SVP Black Star Promos"
  const setOf = (name) => byName.get(setKey(name)) || byName.get(setKey(String(name).replace(/ Promos?$/i, " Black Star Promos")));
  const find = (setName, number) => {
    const s = setOf(setName);
    if (!s) return null;
    const n = numberKey(number);
    const hit = s.cards.get(n) || (/^\d+$/.test(n) ? s.digits.get(n) : null);
    if (hit) return { set: s, row: hit };
    // a Trainer Gallery, Galarian Gallery or Shiny Vault number: in the set's subset
    const key = setKey(s.name);
    for (const t of sets) if (t !== s && setKey(t.name).startsWith(key) && t.cards.has(n)) return { set: t, row: t.cards.get(n) };
    return null;
  };
  return { sets, find, setOf };
}

// ---- Building
async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return fallback;
  }
}
async function tcgdex(path) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`${TCGDEX}en/${path}`, { headers: { "user-agent": UA } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`${r.status} ${path}`);
      return await r.json();
    } catch (e) {
      if (i >= 4) throw e;
      await sleep(1000 * 2 ** i);
    }
  }
}
async function pool(items, size, job) {
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) await job(items[next++]);
  }));
}

// Puts the products together: the same product from several pages becomes one, its cards joined
export function joinProducts(list) {
  const byKey = new Map();
  for (const p of list) {
    const key = productKey(p.name);
    const had = byKey.get(key);
    if (!had) {
      byKey.set(key, { ...p, cards: [...p.cards] });
      continue;
    }
    if (!had.date && p.date) had.date = p.date;
    if (p.kind === KIND.deck || p.kind === KIND.prize) had.kind = p.kind;
    if (p.page && !String(p.page).includes("#") && String(had.page).includes("#")) had.page = p.page;
    if (!had.order && p.order) had.order = p.order;
    for (const c of p.cards) {
      const same = had.cards.find((x) => x.set === c.set && numberKey(x.number) === numberKey(c.number));
      if (!same) had.cards.push(c);
      else if (!same.version && c.version) same.version = c.version;
    }
  }
  return [...byKey.values()];
}

export async function build() {
  const db = JSON.parse(await readFile(FINDER, "utf8"));
  const index = cardIndex(db);
  const before = await readJson(`${OUT}/products.json`, null);

  // 1. Merchandise pages (English series only)
  const languages = /Portuguese|French|Italian|German|Spanish|Russian|Chinese|Korean|Japanese|Dutch|Polish|Thai|Indonesian|Traditional|Simplified/i;
  const merchTitles = (await search('intitle:"TCG Series merchandise"')).filter((t) => /^.+ TCG Series merchandise$/.test(t) && !languages.test(t));
  console.log(`merchandise pages: ${merchTitles.length}`);
  const products = [];
  for (const [title, text] of await texts(merchTitles)) products.push(...merchProducts(title, text));
  // 2. Decks
  const decks = (await categoryPages("Theme Decks")).filter((t) => /\(TCG\)$/.test(t));
  console.log(`deck pages: ${decks.length}`);
  for (const [title, text] of await texts(decks)) {
    const p = deckProduct(title, text);
    if (p) products.push(p);
  }
  // 3. Prize Packs
  const prize = (await search('intitle:"Prize Pack Series"')).filter((t) => /\(TCG\)$/.test(t));
  for (const [title, text] of await texts(prize)) {
    const p = prizeProduct(title, text);
    if (p) products.push(p);
  }
  // 4. Promos: the product each one came in (adds to a product of the same name, or makes one)
  const promoTitles = index.sets.filter((s) => / Black Star Promos$/.test(s.name)).map((s) => `${s.name} (TCG)`);
  for (const [, text] of await texts(promoTitles)) {
    for (const x of promoProducts("", text)) {
      products.push({ name: x.name, kind: kindOf(x.name, KIND.promo), date: "", page: "", order: x.order, cards: [{ ...x.ref, version: x.version }] });
    }
  }
  const joined = joinProducts(products);

  // Match the cards to TCGdex prints
  const missing = new Map();
  const held = []; // [product index, set, row, version]
  joined.forEach((p, i) => {
    for (const c of p.cards) {
      const hit = index.find(c.set, c.number);
      if (!hit) {
        missing.set(c.set, (missing.get(c.set) || 0) + 1);
        continue;
      }
      held.push([i, hit.set, hit.row, c.version]);
    }
  });
  console.log(`products: ${joined.length}, cards matched: ${held.length}, not matched: ${[...missing.values()].reduce((a, b) => a + b, 0)}`);
  console.log("not matched by set:", [...missing].sort((a, b) => b[1] - a[1]).slice(0, 25));
  if (before && joined.length < before.products.length * 0.7) throw new Error(`only ${joined.length} products (last time ${before.products.length}): keeping the last lists`);
  if (joined.length < (+process.env.WHERE_MIN || 200)) throw new Error(`only ${joined.length} products: keeping the last lists`);

  // Same card, any version: Trainers and Energy by name; Pokémon by name, HP, types, stage and attacks
  const cache = await readJson(CACHE, {});
  const all = index.sets.flatMap((s) => s.rows.map((r) => ({ set: s, row: r })));
  const near = new Map(); // name, HP, types, stage → prints
  for (const x of all) {
    const r = x.row;
    const k = r[4] === 0 ? `P|${r[2]}|${r[7]}|${r[5]}|${r[6]}` : `T|${r[2]}`;
    if (!near.has(k)) near.set(k, []);
    near.get(k).push(x);
  }
  const keyOf = (x) => (x.row[4] === 0 ? `P|${x.row[2]}|${x.row[7]}|${x.row[5]}|${x.row[6]}` : `T|${x.row[2]}`);
  const idOf = (x) => `${x.set.id}-${x.row[1]}`;
  // attacks are only needed where a Pokémon has prints that look alike
  const ask = new Set();
  for (const [, s, r] of held) {
    const group = near.get(keyOf({ set: s, row: r }));
    if (r[4] === 0 && group.length > 1) for (const x of group) if (!(idOf(x) in cache)) ask.add(idOf(x));
  }
  console.log(`attacks to ask TCGdex: ${ask.size}`);
  await pool([...ask], 8, async (id) => {
    const c = await tcgdex(`cards/${encodeURIComponent(id)}`);
    cache[id] = c ? [...(c.abilities || []).map((a) => `A:${a.name}`), ...(c.attacks || []).map((a) => a.name)].join(";") : "";
  });
  const sameCard = (x) => {
    const group = near.get(keyOf(x));
    if (x.row[4] !== 0 || group.length === 1) return group;
    const mine = cache[idOf(x)];
    return group.filter((y) => cache[idOf(y)] === mine || y === x);
  };

  // Each print's list
  const files = new Map(); // setId → { localId: [[product, version, viaSet, viaNumber]] }
  for (const [i, s, r, version] of held) {
    for (const y of sameCard({ set: s, row: r })) {
      if (!files.has(y.set.id)) files.set(y.set.id, {});
      const f = files.get(y.set.id);
      const list = (f[y.row[1]] ||= []);
      const via = y.set === s && y.row === r ? [] : [s.id, r[1]];
      if (!list.some((e) => e[0] === i && e[1] === version && e[2] === via[0] && e[3] === via[1])) list.push([i, version, ...via]);
    }
  }

  // Write
  await mkdir(`${OUT}/en`, { recursive: true });
  const built = new Date().toISOString().slice(0, 10);
  const rows = joined.map((p) => [p.name, p.kind, p.date || "", p.page || "", p.order || 0]);
  await writeFile(`${OUT}/products.json`, JSON.stringify({ v: 1, built, products: rows }));
  const keep = new Set();
  for (const [id, cards] of files) {
    keep.add(`${id}.json`);
    await writeFile(`${OUT}/en/${id}.json`, JSON.stringify({ v: 1, cards }));
  }
  for (const f of await readdir(`${OUT}/en`)) if (!keep.has(f)) await rm(`${OUT}/en/${f}`);
  await writeFile(CACHE, JSON.stringify(cache));
  console.log(`wrote ${files.size} set files`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  build().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
