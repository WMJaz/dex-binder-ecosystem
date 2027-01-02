// Dex-Binder App (GitHub Pages): built into ONE file, docs/index.html, so it also opens by double-click.
// The files in label-maker/public (offline support, icons) are copied next to it.
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

// Every build gets its own number, so the app can tell when a newer version is online (see src/label-maker/update.js).
// The version people see ("V 1.0.0", src/label-maker/version.json: raised with every update) goes next to it, so the
// update bar can say which version is coming.
const { version } = JSON.parse(readFileSync(here("./src/label-maker/version.json"), "utf8"));
const buildNumber = {
  name: "dex-build-number",
  apply: "build",
  transformIndexHtml: (html) =>
    html.replace("<head>", `<head>\n  <meta name="dex-build" content="${Date.now()}">\n  <meta name="dex-version" content="${version}">`),
};

// The only websites the page may load from or talk to (V 1.14.21, a Content Security Policy): the browser blocks the
// rest. Scripts: only the page's own, by fingerprint, files of our site, and the scanner's tools (blob:, scan.js). A new
// price site, card picture site or font needs a line here; links that open in the browser don't.
const ALLOWED = {
  "default-src": "'self'",
  "script-src": "'self' blob: 'unsafe-eval'", // + the page's own scripts, below. eval: OpenCV can't start without it
  "worker-src": "'self' blob:",
  "style-src": "'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src": "'self' data: https://fonts.gstatic.com",
  "img-src": "'self' data: blob: https://assets.tcgdex.net",
  "media-src": "'self' data: blob:",
  "connect-src": [
    "'self' blob: data:", // data: the number reader's own core
    "https://api.tcgdex.net https://assets.tcgdex.net", // cards
    "https://pokeapi.co", // Japanese names
    "https://api.frankfurter.dev https://cdn.jsdelivr.net/npm/@fawazahmed0/", // currency rates
    "https://raw.githubusercontent.com/WMJaz/dex-binder-ecosystem/", // the card database, when our site is slow
    "https://huggingface.co https://*.huggingface.co https://*.hf.co", // the scanner's picture model
  ].join(" "),
  "frame-src": "https://www.pricecharting.com https://pricecharting.com https://*.getcollectr.com https://getcollectr.com",
  "object-src": "'none'",
  "base-uri": "'none'",
  "form-action": "'none'",
};
const allowedSites = {
  name: "dex-allowed-sites",
  apply: "build",
  closeBundle() {
    const file = here("../docs/index.html");
    const html = readFileSync(file, "utf8");
    const own = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`);
    const rule = Object.entries(ALLOWED).map(([k, v]) => `${k} ${v}${k === "script-src" ? ` ${own.join(" ")}` : ""}`).join("; ");
    writeFileSync(file, html.replace(/<meta charset="utf-8">/i, (m) => `${m}\n  <meta http-equiv="Content-Security-Policy" content="${rule}">`));
  },
};

export default defineConfig({
  root: here("./label-maker"),
  base: "./", // GitHub Pages serves the app from a folder, so links to the icons and manifest stay relative
  publicDir: here("./label-maker/public"), // sw.js, manifest and icons, copied next to index.html
  plugins: [react(), tailwindcss(), viteSingleFile(), buildNumber, allowedSites],
  resolve: { alias: { "@": here("./src") } },
  server: { port: 5174 },
  build: { outDir: here("../docs"), emptyOutDir: false },
});
