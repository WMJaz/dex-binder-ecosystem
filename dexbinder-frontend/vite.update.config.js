// The update page (opened from the app's Debug mode): one file, docs/update.html, next to the app. Same look as the
// app (theme.css). Built together with the app by `npm run build:labels`.
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here("./update-page"),
  base: "./",
  publicDir: false,
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: { alias: { "@": here("./src") } },
  build: { outDir: here("../docs"), emptyOutDir: false, rollupOptions: { input: here("./update-page/update.html") } },
});
