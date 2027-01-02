import { useEffect, useState } from "react";

// Card details from TCGdex, kept on this device: a card's text, legality, versions and prices.
//
// Each card opened is asked once and kept (IndexedDB, "dexCardInfo"), so its window fills in at once, offline too.
// When online, a copy older than FRESH is asked again quietly in the background, so prices stay current without
// asking every time. About 3 KB a card; the oldest go once more than MAX are kept. Nothing here is in backups:
// it can always be asked again.

const API = "https://api.tcgdex.net/v2/";
const DB = "dexCardInfo";
const STORE = "cards";
const MAX = 3000;
const FRESH = 6 * 60 * 60 * 1000; // TCGdex's prices change about once a day
const keyOf = (cardId, lang) => `${lang === "ja" ? "ja" : "en"}/${cardId}`;

// ---- The store. Without IndexedDB (some private windows) cards are kept for this visit only.
const mem = new Map(); // key -> { at, card }
let dbOpen = null;
function db() {
  if (!dbOpen)
    dbOpen = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" }).createIndex("at", "at");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  return dbOpen;
}
const ask = (mode, run) =>
  db().then(
    (d) =>
      d &&
      new Promise((resolve) => {
        try {
          const tx = d.transaction(STORE, mode);
          const req = run(tx.objectStore(STORE));
          tx.oncomplete = () => resolve(req?.result ?? null);
          tx.onerror = tx.onabort = () => resolve(null);
        } catch {
          resolve(null);
        }
      })
  );
async function read(key) {
  if (mem.has(key)) return mem.get(key);
  const row = await ask("readonly", (s) => s.get(key));
  if (row?.card) mem.set(key, { at: row.at, card: row.card });
  return mem.get(key) || null;
}
let writes = 0;
function write(key, card) {
  const entry = { at: Date.now(), card };
  mem.set(key, entry);
  ask("readwrite", (s) => s.put({ key, ...entry })).then(() => {
    if (++writes % 50 === 1) trim(); // now and then: the oldest go
  });
  return entry;
}
function trim() {
  ask("readwrite", (s) => {
    const count = s.count();
    count.onsuccess = () => {
      let extra = count.result - MAX;
      if (extra <= 0) return;
      s.index("at").openCursor().onsuccess = (e) => {
        const cur = e.target.result;
        if (cur && extra-- > 0) {
          cur.delete();
          cur.continue();
        }
      };
    };
    return count;
  });
}

// ---- Asking TCGdex: one question per card at a time
const asking = new Map();
// A question to the card database that never ends is given up after 30 seconds (V 1.14.18)
export const within = (ms = 30_000) => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(ms) } : {});
function fetchCard(cardId, lang) {
  const key = keyOf(cardId, lang);
  if (!asking.has(key))
    asking.set(
      key,
      fetch(`${API}${lang === "ja" ? "ja" : "en"}/cards/${encodeURIComponent(cardId)}`, within())
        .then((r) => {
          if (r.status === 404) return null;
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then((card) => write(key, card))
        .finally(() => asking.delete(key))
    );
  return asking.get(key);
}
// A card already in hand (Find card has just loaded it): kept, no question. Only TCGdex's answer for that very card.
export function keepCard(cardId, lang, card) {
  if (cardId && card && typeof card === "object" && card.id === cardId && card.set) write(keyOf(cardId, lang), card);
}

// TCGdex's card (null when TCGdex doesn't have it): the kept copy while fresh, else asked again; the kept copy when
// asking fails (offline). Throws only when there is neither.
export async function getCard(cardId, lang = "en") {
  const kept = await read(keyOf(cardId, lang));
  if (kept && (Date.now() - kept.at < FRESH || !navigator.onLine)) return kept.card;
  if (!navigator.onLine) throw new Error("offline");
  try {
    return (await fetchCard(cardId, lang)).card;
  } catch (e) {
    if (kept) return kept.card;
    throw e;
  }
}

// For the card window: { status: "loading" | "done" | "offline" | "error", card, at }. A kept copy shows at once
// (offline too); when online and it's older than FRESH, a new one is asked in the background and replaces it.
// "loading" only while there is no copy yet.
// again: a number that, when it changes, asks once more (Try again)
export function useCard(cardId, lang = "en", online = true, again = 0) {
  const key = cardId ? keyOf(cardId, lang) : "";
  const [state, setState] = useState(() => {
    const m = key && mem.get(key);
    return m ? { status: "done", card: m.card, at: m.at, key } : { status: key ? "loading" : "done", card: null, key };
  });
  useEffect(() => {
    if (!key) return setState({ status: "done", card: null, key });
    let live = true;
    const show = (e) => live && setState({ status: "done", card: e.card, at: e.at, key });
    read(key).then((kept) => {
      if (!live) return;
      if (kept) show(kept);
      if (kept && (!online || (Date.now() - kept.at < FRESH && !again))) return;
      if (!online) return setState({ status: "offline", card: null, key });
      if (!kept) setState((s) => (s.key === key && s.status === "done" ? s : { status: "loading", card: null, key }));
      fetchCard(cardId, lang).then(show, () => !kept && live && setState({ status: "error", card: null, key }));
    });
    return () => {
      live = false;
    };
  }, [key, online, again]); // eslint-disable-line react-hooks/exhaustive-deps
  // a different card: nothing from the last one shows meanwhile
  return state.key === key ? state : { status: key ? "loading" : "done", card: null, key };
}

// ---- A set's small file (docs/finder/sets, made weekly with the Advance Finder database): each card's rarity,
// illustrator, regulation mark and legality, and the set's printed size. Asked when a set is opened in My Dex (a few
// KB, at most once a day) and kept here too, so cards never opened still show these, offline as well.
const SET_FRESH = 24 * 60 * 60 * 1000;
const setKey = (setId, lang) => `set:${lang === "ja" ? "ja" : "en"}/${setId}`;
const setAsking = new Map();
function fetchSetInfo(setId, lang) {
  const key = setKey(setId, lang);
  if (!setAsking.has(key))
    setAsking.set(
      key,
      fetch(`finder/sets/${lang === "ja" ? "ja" : "en"}/${encodeURIComponent(setId)}.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((x) => (x && x.v === 1 && x.cards && typeof x.cards === "object" ? write(key, x) : null))
        .finally(() => setAsking.delete(key))
    );
  return setAsking.get(key);
}
// { official, cards: { localId: [rarity, illustrator, mark, legal] } } or null; kept copy at once, a newer one later
export function useSetInfo(setId, lang = "en", online = true) {
  const key = setId && /^[\w.+-]{1,40}$/.test(setId) ? setKey(setId, lang) : "";
  const [info, setInfo] = useState(() => (key && mem.get(key)?.card) || null);
  useEffect(() => {
    if (!key) return setInfo(null);
    let live = true;
    read(key).then((kept) => {
      if (!live) return;
      setInfo(kept?.card || null);
      if (online && (!kept || Date.now() - kept.at > SET_FRESH)) fetchSetInfo(setId, lang).then((e) => live && e && setInfo(e.card), () => {});
    });
    return () => {
      live = false;
    };
  }, [key, online]); // eslint-disable-line react-hooks/exhaustive-deps
  return info;
}

// ---- Anything else worth keeping the same way (a set's card list): the kept copy at once, even when old; when
// online and older than fresh, a new one is asked in the background for next time. Asked and waited for only
// when there is no copy yet.
const keptAsking = new Map();
export async function getKept(key, ask, fresh = SET_FRESH) {
  const kept = await read(key);
  const refresh = () => {
    if (!keptAsking.has(key))
      keptAsking.set(
        key,
        ask()
          .then((value) => write(key, value).card)
          .finally(() => keptAsking.delete(key))
      );
    return keptAsking.get(key);
  };
  if (kept) {
    if (Date.now() - kept.at > fresh && navigator.onLine) refresh().catch(() => {});
    return kept.card;
  }
  return refresh();
}
