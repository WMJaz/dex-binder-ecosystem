// The slab label maker (GitHub Pages): built into ONE file, docs/index.html, so it also opens by double-click.
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here("./label-maker"),
  publicDir: false,
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: { alias: { "@": here("./src") } },
  server: { port: 5174 },
  build: { outDir: here("../docs"), emptyOutDir: false },
});
