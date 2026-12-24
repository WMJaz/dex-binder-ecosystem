// Price Compare: the cards picked to compare (up to MAX), saved in this browser (localStorage) so the list is still
// there next time. Each entry is one version of one card; the same card can be in twice as two versions.
//   [{ id, cardId, setId, lang, name, set, number, setCount, img, link, version }]
// Not part of backups: it is a working list, and every card in it can be found again.
import { newId } from "./collection";
import { cleanVersion } from "./versions";

const KEY = "dexCompare";
export const MAX = 5;
const text = (v) => (v == null ? "" : String(v));

function clean(e) {
  return {
    id: text(e.id) || newId(),
    cardId: text(e.cardId),
    setId: text(e.setId),
    lang: e.lang === "ja" ? "ja" : "en",
    name: text(e.name),
    set: text(e.set),
    number: text(e.number),
    setCount: Math.max(0, Math.floor(+e.setCount) || 0),
    img: text(e.img),
    link: text(e.link),
    version: cleanVersion(e.version),
  };
}

export function loadCompare() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((e) => e && typeof e === "object" && e.name).slice(0, MAX).map(clean) : [];
  } catch {
    return [];
  }
}

export function saveCompare(list) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    /* full or private mode: kept for this visit */
  }
}

// An entry from Find card's details (cards.js cardDetails) or from a card in your collection
export const fromDetails = (d) => clean({ ...d, id: "", set: d.s1 });
export const fromCollection = (c) => clean({ ...c, id: "" });

// The same version of the same card is already in the list
export const inList = (list, e) => list.some((x) => x.cardId && x.cardId === e.cardId && x.lang === e.lang && x.version === e.version);
