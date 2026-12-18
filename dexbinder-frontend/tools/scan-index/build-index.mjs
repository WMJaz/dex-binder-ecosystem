// Builds docs/scan/index.bin and docs/scan/cards.json: one small "fingerprint" per card picture,
// made with the same free model the page loads (DINOv2-small), so a photo can be matched to a card.
//
//   npm install            (in this folder; big: onnxruntime and sharp)
//   node build-index.mjs   [images-folder] [--meta-only]
//
// --meta-only rewrites cards.json (names, set sizes) but keeps the existing index.bin. It checks that the
// cards are exactly the same, in the same order, so the two files still line up.
//
// Edit SETS to change which sets can be scanned. Re-run after adding sets.
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { fileURLToPath } from "url";
import { AutoModel, Tensor } from "@huggingface/transformers";
import { JA_SETS, englishName } from "../../src/label-maker/japan.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, "../../../docs/scan");
const META_ONLY = process.argv.includes("--meta-only");
const IMAGES = process.argv.slice(2).find((a) => !a.startsWith("--")) || path.join(here, "images");
const MODEL = "Xenova/dinov2-small", DTYPE = "q8", DIM = 384, SCALE = 400; // the page uses the same numbers (scan.js)

// Which sets can be scanned: every English main set from Sword & Shield on (swsh*, sv*, me*),
// and every Japanese set listed in japan.js. Edit the filters to change it.
const english = (await (await fetch("https://api.tcgdex.net/v2/en/sets")).json()).map((s) => s.id).filter((id) => /^(swsh|sv|me)/i.test(id));
const SETS = [...english.map((id) => ["en", id]), ...Object.keys(JA_SETS).map((id) => ["ja", id])];

const api = async (u) => { for (let t = 0; t < 4; t++) { try { const r = await fetch("https://api.tcgdex.net/v2/" + u); if (r.ok) return r.json(); } catch {} await new Promise((r) => setTimeout(r, 500 * (t + 1))); } throw new Error("TCGdex did not answer: " + u); };
const pool = async (list, n, fn) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.pop()); })); };

fs.mkdirSync(IMAGES, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

// Japanese cards: English Pokémon names come from the Pokédex number
let species = [];
if (SETS.some(([l]) => l === "ja")) species = (await (await fetch("https://pokeapi.co/api/v2/pokemon-species?limit=2000")).json()).results.map((x) => x.name.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" "));
const dexOf = {};
if (species.length) await pool(species.map((_, i) => i + 1), 8, async (dex) => { for (const c of await api(`ja/cards?dexId=eq:${dex}`)) dexOf[c.id] = dex; });

const cards = [];
for (const [lang, id] of SETS) {
  const set = await api(`${lang}/sets/${encodeURIComponent(id)}`);
  const setName = lang === "ja" ? JA_SETS[id]?.[0] || set.name : set.name;
  for (const c of set.cards || []) {
    if (!c.image) continue;
    const english = lang === "ja" && dexOf[c.id] ? englishName(c.name, species[dexOf[c.id] - 1]) : "";
    cards.push({ l: lang, i: c.id, n: c.name, e: english, s: setName, c: c.localId, p: c.image, t: set.cardCount?.official || 0, a: set.abbreviation?.official || (lang === "ja" ? id : "") });
  }
}
console.log("cards", cards.length);

const file = (c) => path.join(IMAGES, `${c.l}_${c.i}.webp`.replace(/[:\/]/g, "_"));
await pool(cards, 12, async (c) => {
  if (fs.existsSync(file(c))) return;
  for (let t = 0; t < 3; t++) { try { const r = await fetch(c.p + "/low.webp"); if (r.ok) return fs.writeFileSync(file(c), Buffer.from(await r.arrayBuffer())); } catch {} }
});
const have = cards.filter((c) => fs.existsSync(file(c)));

const cardRow = (c) => [c.l, c.i, c.n, c.e, c.s, c.c, c.p.replace("https://assets.tcgdex.net/", ""), c.t, c.a];
if (META_ONLY) {
  const old = JSON.parse(fs.readFileSync(path.join(OUT, "cards.json"), "utf8"));
  const same = old.cards.length === have.length && old.cards.every((o, k) => o[0] === have[k].l && o[1] === have[k].i);
  if (!same) throw new Error("The cards are not the same as in the saved list, so the index cannot be reused. Run without --meta-only.");
  fs.writeFileSync(path.join(OUT, "cards.json"), JSON.stringify({ ...old, cards: have.map(cardRow) }));
  console.log("cards.json updated for", have.length, "cards; index.bin kept");
  process.exit(0);
}

const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
const model = await AutoModel.from_pretrained(MODEL, { dtype: DTYPE });
const bin = Buffer.alloc(have.length * DIM);
const t0 = Date.now();
for (const [k, c] of have.entries()) {
  // the whole card squeezed to 224 x 224, so the page can do exactly the same
  const { data } = await sharp(fs.readFileSync(file(c))).removeAlpha().resize(224, 224, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const f = new Float32Array(3 * 224 * 224);
  for (let i = 0; i < 224 * 224; i++) for (let ch = 0; ch < 3; ch++) f[ch * 224 * 224 + i] = (data[i * 3 + ch] / 255 - MEAN[ch]) / STD[ch];
  const out = await model({ pixel_values: new Tensor("float32", f, [1, 3, 224, 224]) });
  const cls = Array.from(out.last_hidden_state.data.slice(0, DIM));
  const norm = Math.sqrt(cls.reduce((s, x) => s + x * x, 0)) || 1;
  cls.forEach((x, d) => bin.writeInt8(Math.max(-127, Math.min(127, Math.round((x / norm) * SCALE))), k * DIM + d));
  if (k % 250 === 0) console.log(k, Math.round((Date.now() - t0) / 1000) + "s");
}
fs.writeFileSync(path.join(OUT, "index.bin"), bin);
fs.writeFileSync(path.join(OUT, "cards.json"), JSON.stringify({ model: MODEL, dim: DIM, scale: SCALE, cards: have.map(cardRow) }));
console.log("written", have.length, "cards;", (bin.length / 1e6).toFixed(2), "MB index");
