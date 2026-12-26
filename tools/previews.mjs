// Makes the blurry previews the app shows while a card picture loads (docs/previews/), one for every card that has a
// TCGdex picture in the Advance Finder databases (docs/finder: English and Japanese, every era).
//
// A preview is a ThumbHash (https://evanw.github.io/thumbhash/): about 24 bytes holding the card's rough colors and
// shapes, made from its small picture squeezed to 72 x 100. The app turns it back into a soft little picture at once.
// Run weekly by the scanner job, right after the card database. It keeps every preview already made and adds the
// cards that are missing (new sets, and pictures TCGdex added since); cards no longer in the databases are dropped.
//
// Files (the app reads only these, never TCGdex, for previews):
//   all.json       { v, built, size, sets: { "en/sv10": [check, "1,2,3", base64 of the previews in that order] } }
//                  downloaded once by the app and kept on the device
//   manifest.json  { v, built, size, sets: { "en/sv10": check } }: the app compares the checks and downloads
//   sets/en/sv10.json  [check, "1,2,3", base64] only for the sets that changed
//   build.json     what the last run added and couldn't add
//
//   node tools/previews.mjs           add what is missing
//   node tools/previews.mjs --plan    only count what it would add
//
// Needs: npm i sharp thumbhash

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(root, "docs/previews");
const FINDER = path.join(root, "docs/finder");
const ASSETS = "https://assets.tcgdex.net/";
const W = 72; // 72 x 100 is a card's shape (63 x 88); every preview then has the same size in bytes
const H = 100;
const AT_ONCE = 12;
const MAX_MINUTES = Number(process.env.PREVIEW_MINUTES) || 80; // the first run makes ~24,000; the rest wait a week
const PLAN = process.argv.includes("--plan");

const read = (f, fallback = null) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : fallback);
const check = (ids, data) => crypto.createHash("sha1").update(`${ids}|${data}`).digest("hex").slice(0, 8);
const started = Date.now();

// ---- every card with a picture, set by set, in the databases' order ----
const want = new Map(); // "en/sv10" → [[localId, url]]
for (const lang of ["en", "ja"]) {
  const db = read(path.join(FINDER, `${lang}.json`));
  if (!db) continue;
  for (const r of db.cards) {
    if (!r[3]) continue;
    const [id, , serie] = db.sets[r[0]];
    const key = `${lang}/${id}`;
    if (!want.has(key)) want.set(key, []);
    want.get(key).push([r[1], `${ASSETS}${lang}/${serie}/${id}/${r[1]}/low.webp`]);
  }
}

// ---- the previews already made ----
const all = read(path.join(DIR, "all.json"), { sets: {} });
let size = all.size || 0;
const kept = new Map(); // "en/sv10/5" → bytes
for (const [key, [, ids, data]] of Object.entries(all.sets || {})) {
  const bytes = Buffer.from(data, "base64");
  ids.split(",").forEach((id, i) => kept.set(`${key}/${id}`, bytes.subarray(i * size, (i + 1) * size)));
}
const todo = [...want].flatMap(([key, cards]) => cards.filter(([id]) => !kept.has(`${key}/${id}`)).map(([id, url]) => ({ key, id, url })));
console.log(`${[...want.values()].reduce((n, c) => n + c.length, 0)} cards with a picture, ${kept.size} previews kept, ${todo.length} to make`);
if (PLAN) process.exit(0);

// ---- make the missing ones ----
const { default: sharp } = await import("sharp");
const { rgbaToThumbHash } = await import("thumbhash");
async function picture(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((ok) => setTimeout(ok, 1500 * i));
    }
  }
}
// the corners of a card picture are see-through: filled grey, so the preview has no see-through part (smaller)
export async function preview(buf) {
  const { data } = await sharp(buf).resize(W, H, { fit: "fill" }).flatten({ background: "#808080" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return Buffer.from(rgbaToThumbHash(W, H, data));
}

const report = { started: new Date(started).toISOString(), added: 0, failed: [], left: 0 };
let next = 0;
async function worker() {
  while (next < todo.length) {
    if (Date.now() - started > MAX_MINUTES * 60000) return;
    const t = todo[next++];
    try {
      const buf = await picture(t.url);
      if (!buf) throw new Error("no picture");
      const hash = await preview(buf);
      if (!size) size = hash.length;
      if (hash.length !== size) throw new Error(`preview of ${hash.length} bytes`);
      kept.set(`${t.key}/${t.id}`, hash);
      if (++report.added % 1000 === 0) console.log(`${report.added} made`);
    } catch (e) {
      report.failed.push(`${t.key}/${t.id} ${e.message}`);
    }
  }
}
await Promise.all(Array.from({ length: AT_ONCE }, worker));
report.left = todo.length - next;

// ---- write the files (sets in the databases' order; a set's file only when it changed) ----
const sets = {};
const manifest = {};
fs.mkdirSync(DIR, { recursive: true });
const had = new Set();
for (const [key, cards] of want) {
  const have = cards.filter(([id]) => kept.has(`${key}/${id}`));
  if (!have.length) continue;
  const ids = have.map(([id]) => id).join(",");
  const data = Buffer.concat(have.map(([id]) => kept.get(`${key}/${id}`))).toString("base64");
  const c = check(ids, data);
  sets[key] = [c, ids, data];
  manifest[key] = c;
  const file = path.join(DIR, "sets", `${key}.json`);
  had.add(file);
  if (all.sets?.[key]?.[0] !== c || !fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(sets[key]) + "\n");
  }
}
// sets no longer in the databases
for (const lang of ["en", "ja"]) {
  const d = path.join(DIR, "sets", lang);
  if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) if (!had.has(path.join(d, f))) fs.rmSync(path.join(d, f));
}
const changed = JSON.stringify(all.sets || {}) !== JSON.stringify(sets);
const built = changed ? new Date().toISOString() : all.built;
if (changed) {
  fs.writeFileSync(path.join(DIR, "all.json"), JSON.stringify({ v: 1, built, size, sets }) + "\n");
  fs.writeFileSync(path.join(DIR, "manifest.json"), JSON.stringify({ v: 1, built, size, cards: kept.size, sets: manifest }) + "\n");
}
// the report is written only when something happened, so a quiet week makes no commit
report.cards = Object.values(sets).reduce((n, s) => n + s[1].split(",").length, 0);
report.finished = new Date().toISOString();
if (changed || report.failed.length) fs.writeFileSync(path.join(DIR, "build.json"), JSON.stringify(report, null, 1) + "\n");
console.log(JSON.stringify({ ...report, failed: report.failed.length, firstFailed: report.failed.slice(0, 10) }, null, 1));
