import { useEffect, useState, useSyncExternalStore } from "react";
import { thumbHashToDataURL } from "thumbhash";

// Blurry previews: a soft little picture of a card shown while its real picture loads (and offline, when the real
// one isn't kept). Each is a ThumbHash of about 21 bytes, made ahead of time for every card with a TCGdex picture
// by the weekly scanner job (tools/previews.mjs, docs/previews/). This device downloads them all once (previews/
// all.json, about 0.7 MB), keeps them (IndexedDB, "dexPreviews") and, once a day when online, compares
// previews/manifest.json and downloads only the sets that changed. Until they're here, pictures load as before.
// Set logos and symbols have theirs too (previews/logos.json, a few KB, see-through parts kept).

const DB = "dexPreviews";
const STORE = "kept";
const CHECKED = "dexPreviewsChecked"; // localStorage: when the manifest was last compared
const DAY = 24 * 60 * 60 * 1000;
const MANY = 40; // more changed sets than this: the whole file once more instead

let data = null; // { built, size, sets: { "en/sv10": [check, "1,2,3", base64] } }
let version = 0;
const listeners = new Set();
const changed = () => {
  version++;
  index.clear();
  urls.clear();
  logoArt = null;
  listeners.forEach((f) => f());
};

// ---- kept on this device
let dbOpen = null;
function db() {
  if (!dbOpen)
    dbOpen = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = req.onblocked = () => resolve(null);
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
const good = (x) => x && x.v === 1 && x.size > 0 && x.sets && typeof x.sets === "object";
const keep = (x) => {
  data = x;
  changed();
  return ask("readwrite", (s) => s.put(x, "all"));
};

// ---- downloading (the app's own site; never TCGdex)
const getJSON = (file) =>
  fetch(file, { cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new Error(`${r.status}`);
    return r.json();
  });
const getLogos = () => getJSON("previews/logos.json").then((x) => (x && x.v === 1 && x.logos && typeof x.logos === "object" ? x.logos : null));
async function update() {
  if (!data) {
    const [all, logos] = await Promise.all([getJSON("previews/all.json"), getLogos().catch(() => null)]);
    if (good(all)) await keep({ ...all, ...(logos && { logos }) });
    return;
  }
  const m = await getJSON("previews/manifest.json");
  if (!good(m)) return;
  // set logos: one small file, again when its check changed
  if (m.logos && m.logos !== data.logosCheck) {
    const logos = await getLogos().catch(() => null);
    if (logos) await keep({ ...data, logos, logosCheck: m.logos });
  }
  const want = Object.entries(m.sets).filter(([key, check]) => data.sets[key]?.[0] !== check);
  const gone = Object.keys(data.sets).filter((key) => !(key in m.sets));
  if (!want.length && !gone.length && m.size === data.size) return;
  if (m.size !== data.size || want.length > MANY) {
    const all = await getJSON("previews/all.json");
    if (good(all)) await keep({ ...all, logos: data.logos, logosCheck: data.logosCheck });
    return;
  }
  const sets = { ...data.sets };
  gone.forEach((key) => delete sets[key]);
  for (const [key] of want) {
    const set = await getJSON(`previews/sets/${key.split("/").map(encodeURIComponent).join("/")}.json`);
    if (Array.isArray(set) && set.length === 3) sets[key] = set;
  }
  await keep({ ...data, built: m.built, size: m.size, sets });
}

let started = false;
let ready = false; // the kept previews have been read (or there are none)
function start() {
  if (started) return;
  started = true;
  // the kept previews at once, so nothing waits for them; the internet only after the page's first pictures
  ask("readonly", (s) => s.get("all")).then((kept) => {
    if (good(kept) && !data) data = kept;
    ready = true;
    changed();
    setTimeout(async () => {
      let last = 0;
      try {
        last = +localStorage.getItem(CHECKED) || 0;
      } catch {
        /* no storage: check each visit */
      }
      if (!navigator.onLine || (data && data.logos && Date.now() - last < DAY)) return;
      try {
        await update();
        localStorage.setItem(CHECKED, String(Date.now()));
      } catch {
        /* offline or not published yet: next visit */
      }
    }, 800);
  });
}

// ---- a card picture's preview
const index = new Map(); // "en/sv10" → { at: Map(localId → place), bytes }
const urls = new Map(); // picture address → data: address
const LOGO = /^https:\/\/assets\.tcgdex\.net\/((?:en|univ)\/[^/]+\/[^/]+\/(?:logo|symbol))\.(?:webp|png)$/; // a set's logo or symbol
const PICTURE = /^https:\/\/assets\.tcgdex\.net\/(en|ja)\/[^/]+\/([^/]+)\/([^/]+)(?:\/(?:low|high)\.(?:webp|png|jpg))?$/;
function setIndex(key) {
  if (!index.has(key)) {
    const s = data?.sets[key];
    let at = null;
    let bytes = null;
    if (s) {
      at = new Map(s[1].split(",").map((id, i) => [id, i]));
      bytes = Uint8Array.from(atob(s[2]), (ch) => ch.charCodeAt(0));
    }
    index.set(key, { at, bytes });
  }
  return index.get(key);
}
export function previewOf(src) {
  if (!data || !src) return "";
  if (urls.has(src)) return urls.get(src);
  let url = "";
  const logo = LOGO.exec(src);
  const m = !logo && PICTURE.exec(src);
  if (logo && data.logos?.[logo[1]]) {
    try {
      url = thumbHashToDataURL(Uint8Array.from(atob(data.logos[logo[1]]), (ch) => ch.charCodeAt(0)));
    } catch {
      url = "";
    }
  } else if (m) {
    const { at, bytes } = setIndex(`${m[1]}/${decodeURIComponent(m[2])}`);
    const i = at?.get(decodeURIComponent(m[3]));
    if (i !== undefined) {
      try {
        url = thumbHashToDataURL(bytes.subarray(i * data.size, (i + 1) * data.size));
      } catch {
        url = "";
      }
    }
  }
  urls.set(src, url);
  return url;
}

const subscribe = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
const snapshot = () => version;
// The preview of a card picture ("" when there's none, or the previews aren't on this device yet)
export function usePreview(src) {
  start();
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return previewOf(src);
}

// A set's logo and symbol addresses as the previews know them ({} when none): so My Dex and the card windows can show
// the logo (and its preview) before TCGdex's set list has arrived, and offline when it can't be asked
let logoArt = null; // setId → { logo, symbol }
export function logoArtOf(setId) {
  if (!data?.logos || !setId) return {};
  if (!logoArt) {
    logoArt = {};
    for (const key of Object.keys(data.logos)) {
      const m = /^(?:en|univ)\/[^/]+\/([^/]+)\/(logo|symbol)$/.exec(key);
      if (m) (logoArt[m[1]] ||= {})[m[2]] = `https://assets.tcgdex.net/${key}.webp`;
    }
  }
  return logoArt[setId] || {};
}
export function useLogoArt(setId) {
  start();
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return logoArtOf(setId);
}
// Whether the kept previews have been read yet (a moment after the app opens)
export function usePreviewsReady() {
  start();
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return ready;
}

// A picture saved on the phone usually arrives within a moment: it then shows at once, with no blur and no fade.
// Only a picture still loading after this long gets its preview. One that has loaded on this device before (remembered
// here: the last 2,000 addresses, in this browser only) waits longer still: it gets the preview only if it was
// dropped from the phone's saved pictures and has to download again.
export const SLOW = 150;
const SLOW_SEEN = 1000;
const SEEN = "dexSeenPictures";
const MAX_SEEN = 2000;
let seen = null;
const seenList = () => {
  if (!seen) {
    try {
      seen = new Set(JSON.parse(localStorage.getItem(SEEN) || "[]"));
    } catch {
      seen = new Set();
    }
  }
  return seen;
};
let saving = 0;
export function markSeen(src) {
  const list = seenList();
  if (!src || src.startsWith("data:") || list.has(src)) return;
  list.add(src);
  if (list.size > MAX_SEEN) list.delete(list.values().next().value);
  clearTimeout(saving);
  saving = setTimeout(() => {
    try {
      localStorage.setItem(SEEN, JSON.stringify([...list]));
    } catch {
      /* full or private window: remembered for this visit only */
    }
  }, 1000);
}
export function useSlow(loaded, src) {
  const known = !!src && seenList().has(src);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (loaded) return;
    const t = setTimeout(() => setSlow(true), known ? SLOW_SEEN : SLOW);
    return () => clearTimeout(t);
  }, [loaded, known]);
  useEffect(() => {
    if (loaded) markSeen(src);
  }, [loaded, src]);
  return slow;
}
