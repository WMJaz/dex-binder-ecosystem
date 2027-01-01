// Importing a deck (V 1.14.15): a pasted deck list (Pokémon TCG Live's text, which most deck sites copy too), a
// Dex-Binder link (pasted, or read from its QR code), or a .txt file of either. What comes out is always a list of
// entries, and lookUp finds their cards. The list decides the card and, when it says one, the version; else the version
// you have of that card, else its most common one.
import { cardDetails, loadCard, loadSet, num, searchCards, setIdOf } from "./cards";
import { PROMOS, SVE, cleanDeckCard, ENERGY, orderFacts, same } from "./decks";
import { setsOfCode } from "./setcodes";
import { VIEW, readShare } from "./share";
import { commonVersion, versionsOf } from "./versions";

const norm = (s) => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^\p{L}\p{N}]+/gu, "");
const TYPE = Object.fromEntries(Object.entries(ENERGY).map(([name, letter]) => [letter, name]));
// PR-SV → svp
const PROMO_SET = Object.fromEntries(Object.entries(PROMOS).map(([set, code]) => [code, set]));
const MAX_LINES = 300;

// "4 Dreepy TWM 128", "1 Comfey LOR 79 PH" (PH: reverse holo), "8 Basic {P} Energy SVE 5", "4x Ultra Ball", "* 4 …"
const LINE = /^[*•-]?\s*(\d{1,2})\s*x?\s+(.+?)$/i;
const CARD = /^(.+?)\s+\(?([A-Z][A-Z0-9]{1,4}(?:-[A-Z0-9]{1,4})?)\)?\s+#?([A-Za-z]{0,5}\d{1,3}[a-z]?)(?:\/\d+)?(\s+PH)?$/;
// → [{ qty, name, code, number, reverse, energy, line }]
export function parseList(text) {
  const out = [];
  for (const row of String(text || "").split(/\r?\n/)) {
    const line = row.trim().replace(/\s+/g, " ");
    const m = LINE.exec(line);
    if (!m || /^(?:total )?cards?\b/i.test(m[2])) continue; // headings ("Pokémon: 14") and "60 cards"
    const qty = +m[1];
    if (!qty) continue;
    const c = CARD.exec(m[2]);
    const name = (c ? c[1] : m[2]).trim();
    const e = /^(?:Basic )?(?:\{([A-Z])\}|(\w+)) Energy$/i.exec(name);
    const energy = e ? TYPE[(e[1] || "").toUpperCase()] || Object.keys(ENERGY).find((t) => t.toLowerCase() === (e[2] || "").toLowerCase()) || "" : "";
    out.push({ qty, name: energy ? `${energy} Energy` : name, code: c ? c[2] : "", number: c ? c[3] : "", reverse: Boolean(c?.[4]), energy, line });
    if (out.length >= MAX_LINES) break;
  }
  return out;
}

// What was pasted, scanned or in the file → { from: "link", name, format, entries } | { from: "list", entries }
// Throws an Error whose message can be shown
export async function readImport(text) {
  const raw = String(text || "").trim();
  if (!raw) throw new Error("Paste a deck list or a link first.");
  const at = raw.indexOf(VIEW);
  if (at >= 0) {
    let shared;
    try {
      shared = await readShare(raw.slice(at).split(/\s/)[0]);
    } catch {
      throw new Error("This link can't be read. Copy the whole link and try again.");
    }
    if (!shared.deck) throw new Error("This link is for a binder, not a deck.");
    return fromShared(shared);
  }
  const entries = parseList(raw);
  if (!entries.length) throw new Error(/^https?:\S+$/i.test(raw) ? "This isn't a Dex-Binder deck link." : "No cards found. Each line should look like “4 Dreepy TWM 128”.");
  return { from: "list", entries };
}
export const fromShared = (shared) => ({
  from: "link", name: shared.name, format: shared.format || "standard",
  entries: shared.cards.map((c) => ({ qty: c.qty, name: c.name || c.cardId, cardId: c.cardId, lang: c.lang, version: c.version, category: c.category, line: c.name || c.cardId })),
});

// A line's card id, "" when it isn't there. The number has to be that card; a number that isn't (a typo, another
// numbering) falls back to the same name in the same set
async function findId(e) {
  const want = norm(e.name);
  const number = (n) => num(String(n).replace(/^[A-Za-z]+(?=\d)/, "")).toLowerCase();
  const sets = PROMO_SET[e.code] ? [PROMO_SET[e.code]] : e.code ? [e.code, e.code.split("-")[0]].map(setsOfCode).find((l) => l.length) || [] : []; // "LOR-TG": its main set's code
  const lists = (await Promise.all(sets.map((s) => loadSet(s)))).flat();
  const named = (c) => norm(c.name) === want || (e.energy && norm(c.name) === norm(`Basic ${e.name}`));
  const close = (c) => norm(c.name).startsWith(want) || want.startsWith(norm(c.name));
  const at = lists.filter((c) => number(c.number) === number(e.number));
  const hit = at.find(named) || at.find(close) || lists.find(named);
  if (hit) return hit.cardId;
  // basic Energy from any set is the same card
  if (e.energy && SVE.includes(e.energy)) return `sve-${String(SVE.indexOf(e.energy) + 1).padStart(3, "0")}`;
  if (e.code) return "";
  // only a name: the newest set's plain print (its lowest number: the secret rares come after)
  const { list = [] } = (await searchCards(e.name, "", "")) || {};
  const all = list.filter((c) => norm(c.name) === want);
  return all.filter((c) => setIdOf(c) === setIdOf(all[0])).sort((a, b) => parseInt(number(a.localId), 10) - parseInt(number(b.localId), 10))[0]?.id || "";
}

// Finds every entry's card. collection: for the version you have. onStep(done, all)
// → { cards: a deck's cards (each with raw, TCGdex's card), missing: entries }. Throws when the internet fails
export async function lookUp(entries, collection, onStep) {
  let done = 0;
  const one = async (e) => {
    const lang = e.lang || "en";
    const id = e.cardId || (await findId(e));
    let pick = null;
    if (id)
      try {
        pick = await loadCard(id, lang);
      } catch (err) {
        if (!/404|not found/i.test(String(err?.message || err))) throw err;
      }
    onStep?.(++done, entries.length);
    if (!pick) return { missing: e };
    const details = cardDetails(pick, lang === "ja" ? e.name : "");
    return { card: made(details, pick.card, e, collection) };
  };
  const results = new Array(entries.length);
  let next = 0;
  const worker = async () => {
    while (next < entries.length) {
      const i = next++;
      results[i] = await one(entries[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, entries.length) }, worker));
  const cards = [];
  for (const { card } of results.filter((r) => r.card)) {
    const twin = cards.find((x) => same(x, card));
    if (twin) twin.qty = Math.min(99, twin.qty + card.qty);
    else cards.push(card);
  }
  return { cards, missing: results.filter((r) => r.missing).map((r) => r.missing) };
}
// details: Find card's answer for a card. The entry's version, yours, or the common one
function made(details, raw, e, collection) {
  const list = versionsOf(raw);
  const mine = collection.cards.filter((c) => c.cardId === details.cardId && c.lang === details.lang && c.version).sort((a, b) => b.qty - a.qty)[0];
  const version = e.version || (e.reverse && list.find((v) => v.key === "reverse")?.key) || mine?.version || commonVersion(list);
  return { ...cleanDeckCard({ ...details, ...orderFacts(raw), set: details.s1, category: details.category || e.category, version, qty: e.qty }), raw };
}
