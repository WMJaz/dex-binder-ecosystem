// Saves the Where to find lists made by the helper page (docs/where-build.html) as docs/where/index.json.
// Run by .github/workflows/where-import.yml: node tools/where-import.mjs <address> <checksum>.
// The checksum (SHA-256 of the packed text, shown by the helper page) proves the lists are the ones just made. The
// lists must look complete: version 1, enough products and cards, and not far fewer products than the file they
// replace. Otherwise nothing is written and the job fails, so the app keeps its last lists.
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { readFile, writeFile, mkdir } from "node:fs/promises";

const [url, sum] = process.argv.slice(2);
const OUT = process.env.WHERE_OUT || "docs/where";
const fail = (msg) => {
  console.error(`Not saved: ${msg}`);
  process.exit(1);
};
if (!/^https:\/\/jsonblob\.com\/api\/jsonBlob\/[\w-]+$/.test(url || "")) fail("the address must be a jsonblob.com blob address");
if (!/^[0-9a-f]{64}$/.test(sum || "")) fail("the checksum must be 64 hex characters");

const r = await fetch(url, { headers: { Accept: "application/json" } });
if (!r.ok) fail(`jsonblob answered ${r.status}`);
const packed = (await r.json())?.gz;
if (typeof packed !== "string") fail("no packed lists at that address");
if (createHash("sha256").update(packed).digest("hex") !== sum) fail("the checksum doesn't match: these aren't the lists that were made");
let lists;
try {
  lists = JSON.parse(gunzipSync(Buffer.from(packed, "base64")).toString("utf8"));
} catch {
  fail("the packed lists can't be read");
}
const products = Array.isArray(lists?.products) ? lists.products : [];
const cards = lists?.refs && typeof lists.refs === "object" ? Object.keys(lists.refs).length : 0;
if (lists?.v !== 1) fail("unknown lists version");
if (products.length < 1000 || cards < 3000) fail(`too few: ${products.length} products, ${cards} cards`);
if (!products.every((p) => Array.isArray(p) && typeof p[0] === "string" && p[0].length <= 200 && Number.isInteger(p[1]) && p[1] >= 0 && p[1] <= 3)) fail("a product row isn't right");
let before = null;
try {
  before = JSON.parse(await readFile(`${OUT}/index.json`, "utf8"));
} catch {
  /* the first lists */
}
if (before && products.length < before.products.length * 0.7) fail(`only ${products.length} products (last time ${before.products.length})`);

await mkdir(OUT, { recursive: true });
await writeFile(`${OUT}/index.json`, JSON.stringify({ v: 1, built: lists.built, products, refs: lists.refs }));
console.log(`Saved: ${products.length} products, ${cards} cards, built ${new Date(lists.built).toISOString()}`);
