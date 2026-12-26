// Where to find: what the Bulbapedia reader (bulbapedia.js) and the app (where.js) share: the product kinds and how
// a card is keyed (Bulbapedia's set name and number, matched to TCGdex's)
export const KIND = { deck: 0, box: 1, promo: 2, prize: 3 };
export const KIND_NAMES = ["Decks", "Boxes and collections", "Promos", "Prize Packs"];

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
export const refKey = (set, number) => `${setKey(set)}|${numberKey(number)}`;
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
