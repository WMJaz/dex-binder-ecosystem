// Makes the Where to find lists from Bulbapedia and saves them as docs/where/index.json, which the app reads (where.js).
// Run from the repo root on a computer Bulbapedia lets in: node tools/where-update.mjs
// (GitHub's servers get a human check from Bulbapedia, so this isn't a GitHub job. Behind a proxy, Node needs
// NODE_USE_ENV_PROXY=1.) The lists must look complete: version 1, enough products and cards, and not far fewer
// products than the file they replace. Otherwise nothing is written, so the app keeps its last lists.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { checkLists, listsText } from "../dexbinder-frontend/src/label-maker/wherecheck.js";
export { checkLists };

export async function saveLists(lists, out = process.env.WHERE_OUT || "docs/where") {
  let before = null;
  try {
    before = JSON.parse(await readFile(`${out}/index.json`, "utf8"));
  } catch {
    /* the first lists */
  }
  const problem = checkLists(lists, before);
  if (problem) throw new Error(problem);
  await mkdir(out, { recursive: true });
  await writeFile(`${out}/index.json`, listsText(lists));
  return `${lists.products.length} products, ${Object.keys(lists.refs).length} cards`;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const { readBulbapedia } = await import("../dexbinder-frontend/src/label-maker/bulbapedia.js");
  const t = Date.now();
  try {
    const lists = await readBulbapedia((step) => console.log(`${Math.round((Date.now() - t) / 1000)}s`, step));
    console.log(`Saved: ${await saveLists(lists)}, in ${Math.round((Date.now() - t) / 1000)} s`);
  } catch (e) {
    console.error(`Not saved: ${e.message}`);
    process.exit(1);
  }
}
