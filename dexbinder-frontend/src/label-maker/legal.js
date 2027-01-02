// Is a card legal now? (V 1.14.18: one place for the decks and the card windows.) A Trainer's or special Energy's older
// print is legal when a newer print of the same card is: the card database is asked for any legal print of that name.
// Answers are kept on this device (dexLegal), for when it can't be asked.
import { useEffect, useState } from "react";
import { within } from "./cardstore";

// "Boss's Orders (Giovanni)" is Boss's Orders: the same card, for legality and for a deck's limit
export const playName = (name) => String(name || "").replace(/’/g, "'").replace(/^(Boss's Orders|Professor's Research) \([^)]*\)$/i, "$1").trim();

const KEY = "dexLegal";
const KEEP = 14 * 24 * 3600 * 1000;
const MAX = 400;
let kept = null; // "standard:Ultra Ball" → [1 | 0, when]
const all = () => {
  if (!kept)
    try {
      kept = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      kept = {};
    }
  return kept;
};
const keep = (key, yes) => {
  const list = Object.entries({ ...all(), [key]: [yes ? 1 : 0, Date.now()] }).sort((a, b) => b[1][1] - a[1][1]).slice(0, MAX);
  kept = Object.fromEntries(list);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    /* asked again next time */
  }
};
const known = (key) => {
  const k = all()[key];
  return Array.isArray(k) && Date.now() - k[1] < KEEP ? Boolean(k[0]) : null;
};

const asking = new Map(); // this visit's questions and answers
// where: "standard" | "expanded". Whether any print with this name is legal. Throws when it can't be asked and isn't kept
function anyPrint(name, where) {
  const key = `${where}:${name}`;
  if (!asking.has(key)) {
    const ask = fetch(`https://api.tcgdex.net/v2/en/cards?name=${encodeURIComponent(`eq:${name}`)}&legal.${where}=true&pagination:page=1&pagination:itemsPerPage=1`, within())
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((list) => {
        if (!Array.isArray(list)) throw new Error("no list");
        keep(key, list.length > 0);
        return list.length > 0;
      })
      .catch((e) => {
        asking.delete(key);
        if (known(key) === null) throw e;
        return known(key);
      });
    asking.set(key, ask);
  }
  return asking.get(key);
}
const own = (raw, where) => (raw?.legal && typeof raw.legal === "object" ? Boolean(raw.legal[where]) : null);
const canReprint = (raw) => Boolean(raw) && raw.category !== "Pokemon";

// raw: the card database's card. → true | false, null when it doesn't say. Throws when it can't be asked
export async function legalNow(raw, where) {
  const print = own(raw, where);
  return print !== false || !canReprint(raw) ? print : anyPrint(playName(raw.name), where);
}

// For a card window's tags: { standard, expanded }, each "yes" | "reprint" (by a newer print) | "no" | "checking" | "off"
// given: a deck's answers already in ({ standard, expanded }: true | false), so nothing is asked
export function useLegal(raw, print, given) {
  const [got, setGot] = useState({});
  const where = (w) => {
    if (print?.[w] !== false) return "yes";
    if (!canReprint(raw)) return "no";
    const key = `${w}:${playName(raw.name)}`;
    const answer = typeof given?.[w] === "boolean" ? given[w] : (got[key] ?? known(key));
    return answer === true ? "reprint" : answer === false ? "no" : answer === "off" ? "off" : "checking";
  };
  const out = { standard: where("standard"), expanded: where("expanded") };
  const ask = ["standard", "expanded"].filter((w) => out[w] === "checking").join();
  const name = playName(raw?.name);
  useEffect(() => {
    if (!ask) return;
    let live = true;
    for (const w of ask.split(",")) {
      const say = (v) => live && setGot((g) => ({ ...g, [`${w}:${name}`]: v }));
      anyPrint(name, w).then(say, () => say("off"));
    }
    return () => {
      live = false;
    };
  }, [ask, name]);
  return out;
}
