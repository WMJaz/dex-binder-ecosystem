// Small per-set files for the app (docs/finder/sets/<lang>/<setId>.json), made from a card database built by
// finder-db.mjs: what a card's window shows before the card itself has ever been loaded (offline, My Dex's
// missing cards): { v: 1, official: printed set size, cards: { "<localId>": [rarity, illustrator, regulation mark, legal] } }
// legal: 2 Standard (and Expanded), 1 Expanded only, 0 neither (English; Japanese: 0). About 3 KB a set.
import { mkdir, readFile, writeFile } from "node:fs/promises";

export async function writeSetFiles(out, db) {
  const dir = `${out}/sets/${db.lang}`;
  await mkdir(dir, { recursive: true });
  const bySet = new Map();
  for (const r of db.cards) {
    const word = (k, i) => (r[i] >= 0 ? db.dict[k][r[i]] || "" : "");
    const entry = [word("rarity", 9), word("illus", 10), r[11] || "", typeof r[20] === "number" ? r[20] : 0];
    if (!bySet.has(r[0])) bySet.set(r[0], {});
    bySet.get(r[0])[r[1]] = entry;
  }
  let changed = 0;
  for (const [i, cards] of bySet) {
    const id = db.sets[i][0];
    if (!/^[\w.+-]{1,40}$/.test(id)) continue;
    const file = `${dir}/${id}.json`;
    const text = JSON.stringify({ v: 1, official: db.sets[i][4] || 0, cards });
    const before = await readFile(file, "utf8").catch(() => "");
    if (text !== before) {
      await writeFile(file, text);
      changed++;
    }
  }
  return changed;
}

// node tools/set-files.mjs: makes them from the databases already in docs/finder
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const lang of ["en", "ja"]) {
    const db = JSON.parse(await readFile(`docs/finder/${lang}.json`, "utf8"));
    console.log(lang, await writeSetFiles("docs/finder", db), "set files written");
  }
}
