// Builds the card scanner's list (docs/scan/cards.json + index.bin) from TCGdex card pictures.
//
// The list holds, for each card, 384 numbers made by a small picture model (DINOv2-small); the app's scanner makes
// the same numbers from a photo and looks for the closest card (dexbinder-frontend/src/label-maker/scan.js).
// This keeps every card already in the list and adds the ones that are missing: new sets, and cards whose pictures
// TCGdex has added since. Which sets: those in the Advance Finder databases (docs/finder, rebuilt weekly) whose
// cards have a picture: every English set (Base Set onwards), and Japanese sets released on or after the oldest
// Japanese set already in the list.
//
// Before adding anything, it makes the numbers again for a few cards already in the list, in a few ways (picture
// size and format, model precision), and uses the way that gives back the same numbers. If none does, nothing is
// changed. Every run writes docs/scan/build.json: what was checked, what was added and what failed.
//
//   node tools/scan-index.mjs            add what is missing
//   node tools/scan-index.mjs --check    only the check, nothing written but build.json
//   node tools/scan-index.mjs --plan     only list the sets and cards it would add (no pictures, no model)
//
// Needs: npm i @huggingface/transformers@4.3.2 sharp (the same model library version as the app)

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { AutoModel, Tensor, env } from "@huggingface/transformers";
import { JA_SETS, englishName } from "../dexbinder-frontend/src/label-maker/japan.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(root, "docs/scan");
const FINDER = path.join(root, "docs/finder");
const MODEL = "Xenova/dinov2-small";
const DIM = 384;
const SCALE = 400;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
const ASSETS = "https://assets.tcgdex.net/";
const CHECK_ONLY = process.argv.includes("--check");
const PLAN = process.argv.includes("--plan");
const AGREE = 0.95; // the check passes when the remade numbers are at least this close to the kept ones, on average

env.allowLocalModels = false;
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const report = { started: new Date().toISOString(), check: null, added: [], failed: [], sets: [] };
// the report is written only when it says something new (cards added, a failed check, an error, --check), so a
// week with nothing new makes no commit
const finish = (code = 0, write = true) => {
  report.finished = new Date().toISOString();
  if (write) fs.writeFileSync(path.join(DIR, "build.json"), JSON.stringify(report, null, 1) + "\n");
  console.log(JSON.stringify({ ...report, added: report.added.length, failed: report.failed.slice(0, 20) }, null, 1));
  process.exit(code);
};

const meta = read(path.join(DIR, "cards.json"));
const bin = new Int8Array(fs.readFileSync(path.join(DIR, "index.bin")).buffer.slice(0));
if (meta.dim !== DIM || meta.scale !== SCALE || bin.length !== meta.cards.length * DIM) {
  report.error = "The kept list does not match its numbers";
  finish(1);
}
const have = new Set(meta.cards.map((c) => `${c[0]}:${c[1]}`));
const codes = fs.existsSync(path.join(FINDER, "set-codes.json")) ? read(path.join(FINDER, "set-codes.json")) : {};

// ---- the picture model, as the app runs it ----
const models = {};
const model = (dtype) => (models[dtype] ||= AutoModel.from_pretrained(MODEL, { dtype }));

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

// the card picture squeezed to 224 x 224 (the app straightens a photo of the card to the same square), then the
// model's first output row, made length 1
async function numbersOf(image, { dtype, kernel }) {
  const { data } = await sharp(image).flatten({ background: "#ffffff" }).removeAlpha()
    .resize(224, 224, { fit: "fill", kernel }).raw().toBuffer({ resolveWithObject: true });
  const pixels = 224 * 224;
  const input = new Float32Array(3 * pixels);
  for (let i = 0; i < pixels; i++) for (let c = 0; c < 3; c++) input[c * pixels + i] = (data[i * 3 + c] / 255 - MEAN[c]) / STD[c];
  const out = await (await model(dtype))({ pixel_values: new Tensor("float32", input, [1, 3, 224, 224]) });
  const cls = Array.from(out.last_hidden_state.data.slice(0, DIM));
  const norm = Math.sqrt(cls.reduce((s, x) => s + x * x, 0)) || 1;
  return cls.map((x) => x / norm);
}
const pack = (v) => Int8Array.from(v, (x) => Math.max(-127, Math.min(127, Math.round(x * SCALE))));
const closeness = (v, k) => {
  let s = 0, n = 0;
  for (let d = 0; d < DIM; d++) {
    const kept = bin[k * DIM + d] / SCALE;
    s += v[d] * kept;
    n += kept * kept;
  }
  return s / Math.sqrt(n || 1);
};

// ---- 2. the cards to add ----
const species = await fetch("https://pokeapi.co/api/v2/pokemon-species?limit=2000").then((r) => r.json())
  .then((d) => d.results.map((x) => x.name)).catch(() => null);
const SPECIAL = { "nidoran-f": "Nidoran F", "nidoran-m": "Nidoran M", "mr-mime": "Mr. Mime", "mime-jr": "Mime Jr.", "mr-rime": "Mr. Rime", "type-null": "Type: Null", farfetchd: "Farfetch'd", sirfetchd: "Sirfetch'd", "ho-oh": "Ho-Oh", "porygon-z": "Porygon-Z", "jangmo-o": "Jangmo-o", "hakamo-o": "Hakamo-o", "kommo-o": "Kommo-o", flabebe: "Flabébé", "wo-chien": "Wo-Chien", "chien-pao": "Chien-Pao", "ting-lu": "Ting-Lu", "chi-yu": "Chi-Yu" };
const title = (s) => SPECIAL[s] || s.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

const todo = [];
for (const lang of ["en", "ja"]) {
  const db = read(path.join(FINDER, `${lang}.json`));
  const inList = new Set(meta.cards.filter((c) => c[0] === lang).map((c) => c[1].slice(0, c[1].lastIndexOf("-"))));
  const oldest = db.sets.filter((s) => inList.has(s[0])).map((s) => s[3]).sort()[0];
  db.sets.forEach((s, si) => {
    const [setId, setName, serie, date, official] = s;
    if (lang === "ja" && (!oldest || date < oldest)) return; // English: every era
    const cards = db.cards.filter((c) => c[0] === si && c[3] && !have.has(`${lang}:${setId}-${c[1]}`));
    if (!cards.length) return;
    report.sets.push({ lang, set: setId, name: setName, adding: cards.length });
    for (const c of cards) {
      const [, localId, name] = c;
      const pokemon = c[4] === 0 && c[15] > 0 && species?.[c[15] - 1];
      const english = lang === "ja" && pokemon ? englishName(name, title(pokemon)) : "";
      const shownSet = lang === "ja" ? JA_SETS[setId]?.[0] || setName : setName;
      const abbr = lang === "ja" ? setId : codes[lang]?.[setId] || "";
      todo.push([lang, `${setId}-${localId}`, name, english, shownSet, localId, `${lang}/${serie}/${setId}/${localId}`, official || 0, abbr]);
    }
  });
}
console.log(`adding up to ${todo.length} cards from ${report.sets.length} sets`);

if (PLAN) {
  for (const s of report.sets) console.log(s.lang, s.set, s.name, s.adding);
  console.log(todo.slice(0, 3), todo.filter((r) => r[0] === "ja").slice(0, 3));
  process.exit(0);
}

// ---- 1. the check: which way of making the numbers gives back the kept ones ----
const WAYS = [];
for (const file of ["low.webp", "high.webp", "low.png", "low.jpg"]) for (const dtype of ["q8", "fp32"]) WAYS.push({ file, dtype, kernel: "lanczos3" });
WAYS.push({ file: "low.webp", dtype: "q8", kernel: "linear" }, { file: "high.webp", dtype: "q8", kernel: "linear" });

const sample = [];
for (const lang of ["en", "ja"]) {
  const rows = meta.cards.map((c, k) => [c, k]).filter(([c]) => c[0] === lang);
  for (let i = 0; i < 10; i++) sample.push(rows[Math.floor(((i + 0.5) * rows.length) / 10)]);
}
const results = [];
for (const way of WAYS) {
  const scores = [];
  for (const [c, k] of sample) {
    try {
      const img = await picture(`${ASSETS}${c[6]}/${way.file}`);
      if (img) scores.push(closeness(await numbersOf(img, way), k));
    } catch (e) {
      console.log(`check ${way.file} ${c[1]}: ${e.message}`);
    }
  }
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  results.push({ ...way, cards: scores.length, average: +avg.toFixed(4), lowest: scores.length ? +Math.min(...scores).toFixed(4) : 0 });
  console.log("check", results.at(-1));
}
results.sort((a, b) => b.average - a.average);
const best = results[0];
report.check = { ways: results, chosen: best, pass: best.average >= AGREE && best.cards >= sample.length * 0.8 };

if (!report.check.pass || CHECK_ONLY) finish(0);

// ---- 3. make their numbers (pictures fetched 8 at a time, the model one at a time) ----
const rows = [];
const vectors = [];
for (let i = 0; i < todo.length; i += 8) {
  const batch = todo.slice(i, i + 8);
  const images = await Promise.all(batch.map((row) => picture(`${ASSETS}${row[6]}/${best.file}`).catch((e) => ({ error: e.message }))));
  for (const [j, row] of batch.entries()) {
    const img = images[j];
    const id = `${row[0]}:${row[1]}`;
    if (!img || img.error) {
      report.failed.push(`${id} ${img?.error || "no picture"}`);
      continue;
    }
    try {
      vectors.push(pack(await numbersOf(img, best)));
      rows.push(row);
      report.added.push(id);
    } catch (e) {
      report.failed.push(`${id} ${e.message}`);
    }
  }
  if (i % 200 === 0) console.log(`${i + batch.length} of ${todo.length}`);
}

// ---- 4. write the list (kept cards first, in the same places) and its version ----
if (rows.length) {
  meta.cards.push(...rows);
  const all = new Int8Array(meta.cards.length * DIM);
  all.set(bin);
  vectors.forEach((v, i) => all.set(v, bin.length + i * DIM));
  const json = JSON.stringify(meta);
  fs.writeFileSync(path.join(DIR, "cards.json"), json);
  fs.writeFileSync(path.join(DIR, "index.bin"), Buffer.from(all.buffer));
  const v = crypto.createHash("sha1").update(json).update(Buffer.from(all.buffer)).digest("hex").slice(0, 10);
  fs.writeFileSync(path.join(DIR, "version.json"), JSON.stringify({ v, cards: meta.cards.length, built: new Date().toISOString() }) + "\n");
  report.version = v;
}
report.total = meta.cards.length;
finish(0, rows.length > 0);
