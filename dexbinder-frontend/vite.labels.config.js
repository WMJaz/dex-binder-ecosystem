// Dex-Binder App (GitHub Pages): built into ONE file, docs/index.html, so it also opens by double-click.
// The files in label-maker/public (offline support, icons) are copied next to it.
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { readFileSync } from "node:fs";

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

export default defineConfig({
  root: here("./label-maker"),
  base: "./", // GitHub Pages serves the app from a folder, so links to the icons and manifest stay relative
  publicDir: here("./label-maker/public"), // sw.js, manifest and icons, copied next to index.html
  plugins: [react(), tailwindcss(), viteSingleFile(), buildNumber],
  resolve: { alias: { "@": here("./src") } },
  server: { port: 5174 },
  build: { outDir: here("../docs"), emptyOutDir: false },
});
