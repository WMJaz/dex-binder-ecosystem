// Builds docs/where-build.html, the helper page that makes the Where to find lists (tools/where-page-src.js).
// Run from the repo: node tools/where-page.mjs (needs dexbinder-frontend's packages installed: esbuild comes with Vite).
import { build } from "../dexbinder-frontend/node_modules/esbuild/lib/main.js";
import { writeFile } from "node:fs/promises";

const out = await build({ entryPoints: ["tools/where-page-src.js"], bundle: true, format: "iife", minify: true, write: false, logLevel: "error" });
const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Where to find: build the lists</title>
<body style="font-family:system-ui,sans-serif;max-width:640px;margin:24px auto;padding:0 16px;line-height:1.5">
<h1 style="font-size:20px">Where to find: build the lists</h1>
<p>A helper for the Dex-Binder App's maintainer. It reads Bulbapedia's product pages, packs the lists and posts them to
jsonblob.com, for the "Where to find import" GitHub job. Product lists from <a href="https://bulbapedia.bulbagarden.net/wiki/Bulbapedia:Copyrights">Bulbapedia (CC BY-NC-SA)</a>.</p>
<button id="go" style="font-size:16px;padding:8px 16px">Build the lists</button>
<p id="status" role="status">Not started.</p>
<label>Address <input id="url" readonly style="width:100%;font-family:monospace"></label>
<label>Checksum <input id="sha" readonly style="width:100%;font-family:monospace"></label>
<script>${js}</script>
</body>
</html>
`;
await writeFile("docs/where-build.html", html);
console.log(`docs/where-build.html: ${Math.round(html.length / 1024)} KB`);
