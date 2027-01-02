// Backup files: everything saved in this browser (labels, sheet settings, collection, binders) in one .json file,
// so it can be kept safe and moved to another device.
import { cleanCollection } from "./collection";
import { cleanDecks, deckPrint } from "./decks";
import { validTrainer } from "./Trainer";
import { allPrices, cleanPrices } from "./pcprices";
import { allCollectrFixes, cleanCollectrFixes } from "./collectr";
import { defaultLink } from "./pricecharting";

const APP = "dex-binder";
const VERSION = 1;
const INFO = "dexBackup"; // { at, print }: when the last backup was made, and what the data looked like then
const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
const pad = (n) => String(n).padStart(2, "0");
const strip = (items) => items.map(({ id, ...rest }) => rest); // label ids change on every visit

// forSending: phones only let a site share some kinds of files (pictures, videos, PDF, plain text), and .json is not
// one of them. So a backup that is sent is the same content as a plain .txt file. Restore reads both.
// The Trainer name goes inside, and in the file name, so it is easy to tell whose backup a file is.
export function makeBackup({ items, sheet, collection, trainer, decks = [] }, forSending = false) {
  // pcPrices (V 1.12.5): the prices you noted from PriceCharting (pcprices.js); collectr (V 1.12.7): Collectr pages fixed by hand
  const data = { app: APP, version: VERSION, savedAt: new Date().toISOString(), trainer: trainer || "", labels: strip(items), sheet, collection, decks, pcPrices: allPrices(), collectr: allCollectrFixes() };
  const d = new Date(data.savedAt);
  const name = `dex-binder-backup-${trainer ? `${trainer}-` : ""}${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const text = JSON.stringify(data, null, 1);
  return forSending ? new File([text], `${name}.txt`, { type: "text/plain" }) : new File([text], `${name}.json`, { type: "application/json" });
}

// A backup can come from anyone, and a card's link opens inside the app: only PriceCharting and Collectr pages, and
// only the card database's pictures, get in. { link } checked (always https), "" when it isn't one of them.
const webAddress = (v) => {
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
    return /^https?:$/.test(u.protocol) && !u.username && !u.password && !u.port ? u : null;
  } catch {
    return null;
  }
};
const shop = /^((www\.)?pricecharting\.com|(app\.|www\.)?getcollectr\.com)$/i;
export function safeLink(link) {
  const v = String(link || "").trim();
  const u = v && webAddress(v);
  if (!u || !shop.test(u.hostname)) return "";
  if (v.startsWith("https://")) return v;
  u.protocol = "https:";
  return u.href;
}
export function safePicture(img) {
  const u = img && webAddress(String(img));
  return u && u.protocol === "https:" && u.hostname === "assets.tcgdex.net" ? String(img) : "";
}

// Someone else's backup, added to this device (V 1.14.20): its links are left out. A card gets the page this app makes
// for it; only when it can't make one (Japanese cards, cards typed by hand) a checked PriceCharting page stays.
// Collectr pages they fixed by hand stay theirs.
export function withoutTheirLinks(backup) {
  const own = (c) => ({ ...c, link: defaultLink(c) || (/pricecharting\.com\//i.test(c.link) ? c.link : "") });
  const { cards, wish, ...rest } = backup.collection;
  return {
    ...backup,
    labels: backup.labels.map((x) => (isObj(x) ? { ...x, link: safeLink(x.link) } : x)),
    collection: { ...rest, cards: cards.map(own), ...(wish && { wish: wish.map(own) }) },
    collectr: null,
  };
}

// Reads a chosen file. Throws an Error with a message for the user when it is not a usable backup.
export async function readBackup(file) {
  if (file.size > 20 * 1024 * 1024) throw new Error("This file is too big to be a Dex-Binder backup.");
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("This file can't be read. Choose a file named dex-binder-backup-… (.json or .txt).");
  }
  if (!isObj(data) || data.app !== APP) throw new Error("This file isn't a Dex-Binder backup. Choose a file named dex-binder-backup-… (.json or .txt).");
  if (+data.version > VERSION) throw new Error("This backup was made by a newer version of the app. Reload this page to update it, then try again.");
  const savedAt = new Date(data.savedAt);
  let unsafe = 0; // links and pictures left out
  const check = (value, good) => {
    const kept = good(value);
    if (value && !kept) unsafe++;
    return kept;
  };
  const card = (c) => ({ ...c, img: check(c.img, safePicture), ...("link" in c && { link: check(c.link, safeLink) || (c.link && defaultLink(c)) || "" }) });
  const collection = cleanCollection(data.collection);
  const decks = cleanDecks(data.decks); // V 1.14.0; older backups have none
  return {
    savedAt: Number.isNaN(+savedAt) ? null : savedAt,
    trainer: validTrainer(data.trainer) ? data.trainer : "", // older backups have none
    // a label's link can be any website of your own: it is checked where its QR code is made (label.js)
    labels: (Array.isArray(data.labels) ? data.labels : []).map((x) => (isObj(x) && x.img ? { ...x, img: check(x.img, safePicture) } : x)),
    sheet: isObj(data.sheet) ? data.sheet : null,
    collection: { ...collection, cards: collection.cards.map(card), ...(collection.wish && { wish: collection.wish.map(card) }) },
    decks: decks.map((d) => ({ ...d, cards: d.cards.map(card) })),
    hasDecks: Array.isArray(data.decks),
    pcPrices: isObj(data.pcPrices) ? cleanPrices(data.pcPrices) : null, // older backups have none
    collectr: isObj(data.collectr) ? cleanCollectrFixes(data.collectr) : null, // Collectr pages fixed by hand (V 1.12.7)
    unsafe,
  };
}

// Sends the file with the phone's share menu (Messenger, email, Drive…). Not every browser can share this kind of file.
export function canSend(file) {
  try {
    return Boolean(navigator.canShare?.({ files: [file] }));
  } catch {
    return false;
  }
}

export function saveToDevice(file) {
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement("a"), { href: url, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// A short fingerprint of the data, to tell whether anything changed since the last backup
export function fingerprint({ items, collection, decks = [] }) {
  // no decks: the same print as before decks existed, so a backup made then still counts
  const text = JSON.stringify([strip(items), collection, ...(decks.length ? [deckPrint(decks)] : [])]);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `${text.length}:${h}`;
}

export function loadBackupInfo() {
  try {
    const info = JSON.parse(localStorage.getItem(INFO));
    if (isObj(info) && +info.at) return { at: +info.at, print: String(info.print || ""), name: String(info.name || "") };
  } catch {}
  return null;
}

export function saveBackupInfo(info) {
  try {
    if (info) localStorage.setItem(INFO, JSON.stringify(info));
    else localStorage.removeItem(INFO);
  } catch {}
}

// Asks the browser not to clear this site's data on its own (it may say no; nothing is shown to the user)
export function keepData() {
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch {}
}

export const when = (d) => new Date(d).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
