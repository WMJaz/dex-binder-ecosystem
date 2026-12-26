// Where to find: which decks, boxes and collections, promos and Prize Packs held a card, read from Bulbapedia
// (https://bulbapedia.bulbagarden.net, CC BY-NC-SA: only product names, kinds, dates and card lists are kept, and the
// tab credits Bulbapedia). Bulbapedia shows a human check to servers like GitHub's, so the app reads it itself, from
// the phone, through its API: once on first use (about 15 requests), then again in the background once a week. The
// list is kept on this device (IndexedDB, cardstore.js), so the tab works offline after that.
//
// Sources (English products):
//  - the "<Series> TCG Series merchandise" pages: one section per product, with its release date and its cards
//    ("*{{TCG ID|Silver Tempest|Forest Seal Stone|156}} (Silver Tempest 156; Non Holofoil)")
//  - the deck pages (Category:Theme Decks): each deck's full list
//  - the Play! Pokémon Prize Pack pages: every card, foil or standard
//  - the Black Star Promos pages: each promo and the product it came in
// A card's list holds every product with the same card in any version (decided Dec 25): Trainers and Energy by name,
// Pokémon by name and attacks. Older Trainers named without the character (TCGdex calls Ghetsis' and Cyrus' prints
// both "Boss's Orders") show together: the known case agreed on.
import { getCard, getKept } from "./cardstore";
import { loadLists } from "./cards";

const WIKI = "https://bulbapedia.bulbagarden.net/w/api.php";
const TCGDEX = "https://api.tcgdex.net/v2/en/";
export const WIKI_PAGE = "https://bulbapedia.bulbagarden.net/wiki/";
export const KIND = { deck: 0, box: 1, promo: 2, prize: 3 };
export const KIND_NAMES = ["Decks", "Boxes and collections", "Promos", "Prize Packs"];
const WEEK = 7 * 24 * 60 * 60 * 1000;
const INDEX = "where/index-v2"; // a new name when the way the list is read changes
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Bulbapedia's API, from the browser (origin=* lets an app on another site read it). One request at a time,
// a short pause between them
// a short pause between them, a time limit on each, and a few tries with longer waits. Errors say what went wrong
// (shown under the tab's message as "Details")
// The same request as a script (JSONP, which Bulbapedia's API supports): some networks refuse the app's
// cross-site request but let a script load through, as it goes like a page's own script, with the browser's
// Bulbapedia cookies. Used when the plain request is refused; once it works, used from then on.
let viaScript = false;
let calls = 0;
function wikiScript(params) {
  return new Promise((resolve, reject) => {
    const name = `dexWiki${Date.now().toString(36)}${calls++}`;
    const tag = document.createElement("script");
    const done = () => {
      clearTimeout(timer);
      delete window[name];
      tag.remove();
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error("Bulbapedia took too long to answer"));
    }, 45000);
    window[name] = (j) => {
      done();
      resolve(j);
    };
    tag.onerror = () => {
      done();
      reject(new Error("Bulbapedia couldn't be reached (the connection dropped or the request was blocked)"));
    };
    tag.src = `${WIKI}?${new URLSearchParams({ format: "json", formatversion: "2", ...params, callback: name })}`;
    document.head.appendChild(tag);
  });
}
let last = 0;
async function wiki(params) {
  const url = `${WIKI}?${new URLSearchParams({ format: "json", formatversion: "2", origin: "*", ...params })}`;
  for (let i = 0; ; i++) {
    const wait = last + 600 - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 45000);
    try {
      let r;
      if (viaScript && typeof document !== "undefined") {
        const j = await wikiScript(params);
        if (j?.error) throw new Error(`Bulbapedia: ${j.error.info || j.error.code}`);
        return j;
      }
      try {
        r = await fetch(url, { signal: stop.signal });
      } catch (e) {
        if (e?.name === "AbortError") throw new Error("Bulbapedia took too long to answer");
        // refused at once: try the script way before giving up
        if (typeof document !== "undefined") {
          const j = await wikiScript(params);
          viaScript = true;
          if (j?.error) throw new Error(`Bulbapedia: ${j.error.info || j.error.code}`);
          return j;
        }
        throw new Error("Bulbapedia couldn't be reached (the connection dropped or the request was blocked)");
      }
      if (!r.ok) throw new Error(`Bulbapedia answered with error ${r.status}`);
      let j;
      try {
        j = await r.json();
      } catch {
        throw new Error("Bulbapedia's answer was cut off or wasn't readable");
      }
      if (j.error) throw new Error(`Bulbapedia: ${j.error.info || j.error.code}`);
      return j;
    } catch (e) {
      if (i >= 3) throw e;
      await sleep(2000 * 2 ** i);
    } finally {
      clearTimeout(timer);
    }
  }
}
// The text of pages; big pages a few at a time (an answer has a size limit; what doesn't fit comes with "continue")
async function texts(titles, size = 50) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += size) {
    let cont = {};
    do {
      const j = await wiki({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: titles.slice(i, i + size).join("|"), ...cont });
      for (const p of j.query?.pages || []) {
        const text = p.revisions?.[0]?.slots?.main?.content;
        // hidden notes for editors (<!-- … -->) are not part of the page
        if (text != null && !out.has(p.title)) out.set(p.title, text.replace(/<!--[\s\S]*?(?:-->|$)/g, ""));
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
  let s = String(text || "").replace(/<!--[\s\S]*?(?:-->|$)/g, "");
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
  const short = s.length > 40 ? s.slice(0, 40).trim() : s;
  return short.charAt(0).toUpperCase() + short.slice(1); // "redacted Jumbo" → "Redacted Jumbo"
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
  for (const c of cards) c.open = !c.version;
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
        out.push({ name, ref, version: stamp ? versionText(stamp[1]) : "", order: +String(pos[0] || "").replace(/\D/g, "") || 0, page: title });
      }
    });
  }
  return out;
}

// ---- Matching to TCGdex cards: by set name and number
export const setKey = (name) =>
  String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/(?<!black star) promos?$/, " black star promos") // Bulbapedia's "SVP Promo" is TCGdex's "SVP Black Star Promos"
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "");
export const numberKey = (n) => String(n).trim().toUpperCase().replace(/^([A-Z]*)0+(?=\d)/, "$1");
const refKey = (set, number) => `${setKey(set)}|${numberKey(number)}`;
// The keys a TCGdex card can be listed under on Bulbapedia: its set and number; a Trainer Gallery, Galarian Gallery or
// Shiny Vault card also under the main set ("Silver Tempest TG01"); a promo also by its number alone ("SWSH Promo 306")
export function keysOf(setName, localId) {
  const out = [refKey(setName, localId)];
  const main = String(setName || "").replace(/ (Trainer Gallery|Galarian Gallery|Shiny Vault)$/i, "");
  if (main !== setName) out.push(refKey(main, localId));
  if (/Black Star Promos$/i.test(setName) && /^[A-Za-z]+\d/.test(localId)) out.push(refKey(setName, String(localId).replace(/^[A-Za-z]+/, "")));
  return out;
}

// Which page to open for a product: its own page, else its section of a merchandise page, else the promo list
const pageRank = (p) => (!p.page ? 0 : productKey(p.page) === productKey(p.name) ? 3 : String(p.page).includes("#") ? 2 : 1);
// Puts the products together: the same product from several pages becomes one, its cards joined
export function joinProducts(list) {
  const byKey = new Map();
  for (const p of list) {
    const key = productKey(p.name);
    const had = byKey.get(key);
    if (!had) {
      byKey.set(key, { ...p, cards: p.cards.map((c) => ({ ...c })) });
      continue;
    }
    if (!had.date && p.date) had.date = p.date;
    if (p.kind === KIND.deck || p.kind === KIND.prize) had.kind = p.kind;
    if (pageRank(p) > pageRank(had)) had.page = p.page;
    if (!had.order && p.order) had.order = p.order;
    for (const c of p.cards) {
      const same = had.cards.filter((x) => x.set === c.set && numberKey(x.number) === numberKey(c.number));
      if (same.some((x) => x.version === c.version)) continue;
      // a deck list card whose version wasn't said gets the one another page gives; a stamped kind (Jumbo, Staff)
      // stays a kind of its own
      const open = same.find((x) => x.open);
      if (open && c.version) {
        open.version = c.version;
        open.open = false;
      } else if (!(c.open && same.length)) had.cards.push({ ...c });
    }
  }
  return [...byKey.values()];
}

// ---- The list: read from Bulbapedia, put together, kept on this device
// { built, products: [[name, kind, date, page, order]], refs: { "set|number": [[product, version], …] } }
export async function readBulbapedia(progress = () => {}, least = 100) {
  try {
    return await readAll(progress, least);
  } catch (e) {
    throw new Error(`${e?.message || e} (while reading ${STEPS[readStep] || "the lists"})`);
  }
}
const STEPS = ["the merchandise pages", "the deck pages", "the Prize Pack pages", "the promo pages", "the lists"];
let readStep = 0;
async function readAll(progress, least) {
  const steps = 5;
  let step = 0;
  readStep = 0;
  const tick = () => progress((readStep = ++step), steps);
  const languages = /Portuguese|French|Italian|German|Spanish|Russian|Chinese|Korean|Japanese|Dutch|Polish|Thai|Indonesian|Traditional|Simplified/i;
  const merchTitles = (await search('intitle:"TCG Series merchandise"')).filter((t) => /^.+ TCG Series merchandise$/.test(t) && !languages.test(t));
  const products = [];
  for (const [title, text] of await texts(merchTitles, 2)) products.push(...merchProducts(title, text));
  tick();
  const decks = (await categoryPages("Theme Decks")).filter((t) => /\(TCG\)$/.test(t));
  for (const [title, text] of await texts(decks, 20)) {
    const p = deckProduct(title, text);
    if (p) products.push(p);
  }
  tick();
  const prize = (await search('intitle:"Prize Pack Series"')).filter((t) => /\(TCG\)$/.test(t));
  for (const [title, text] of await texts(prize)) {
    const p = prizeProduct(title, text);
    if (p) products.push(p);
  }
  tick();
  const promoTitles = (await search('intitle:"Black Star Promos"')).filter((t) => /^.+ Black Star Promos \(TCG\)$/.test(t) && !languages.test(t));
  for (const [title, text] of await texts(promoTitles)) {
    for (const x of promoProducts(title, text)) products.push({ name: x.name, kind: kindOf(x.name, KIND.promo), date: "", page: x.page, order: x.order, cards: [{ ...x.ref, version: x.version }] });
  }
  tick();
  const joined = joinProducts(products);
  if (joined.length < least) throw new Error("Bulbapedia's lists came back nearly empty");
  const refs = {};
  joined.forEach((p, i) => {
    for (const c of p.cards) {
      const list = (refs[refKey(c.set, c.number)] ||= []);
      if (!list.some((e) => e[0] === i && e[1] === c.version)) list.push(c.version ? [i, c.version] : [i]);
    }
  });
  tick();
  return { built: Date.now(), products: joined.map((p) => [p.name, p.kind, p.date || "", p.page || "", p.order || 0]), refs };
}
// The kept list at once (even when a week old: a new one is read in the background then); read and waited for only
// the first time
export const loadWhere = (progress) => getKept(INDEX, () => readBulbapedia(progress), WEEK);

// Every print with the same name (TCGdex), kept for a week: [{ id, localId, name }]
const printsOf = (name) =>
  getKept(`where/prints/${name}`, async () => {
    const r = await fetch(`${TCGDEX}cards?name=${encodeURIComponent(`eq:${name}`)}`);
    if (!r.ok) throw new Error(`TCGdex ${r.status}`);
    const list = await r.json();
    return (Array.isArray(list) ? list : []).map((c) => ({ id: c.id, localId: String(c.localId) }));
  }, WEEK);
const setIdOfPrint = (p) => p.id.slice(0, -(p.localId.length + 1));
const attacksOf = (c) => [...(c?.abilities || []).map((a) => `A:${a.name}`), ...(c?.attacks || []).map((a) => a.name)].join(";");

// A card's products: [{ name, kind, date, page, order, version, via: { set, number } | null }], newest first in each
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
      const [name, kind, date, page, order] = where.products[i];
      return { name, kind, date, page, order, version, via };
    })
    .sort((a, b) => a.kind - b.kind || (b.date || "").localeCompare(a.date || "") || b.order - a.order || a.name.localeCompare(b.name));
}
