// The card scanner's tools, kept on our own site (V 1.14.21): downloads each one's exact version from npm, copies the
// files the scanner uses into docs/scanner/, and writes their sizes and fingerprints (SHA-256) into
// dexbinder-frontend/src/label-maker/scantools.js. The app checks every file against them when it downloads it.
// Run it only to move to a newer version: change the version here, run `node tools/scanner-tools.mjs` from the repo
// root, try the scanner with real photos, then build. A new version has a new file name, so phones download it once.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const OUT = "docs/scanner";
const LIST = "dexbinder-frontend/src/label-maker/scantools.js";
// name in the app: [npm package, version, file in the package, file on our site]
const FILES = {
  vision: ["@huggingface/transformers", "4.3.2", "dist/transformers.min.js", "transformers-4.3.2.js"], // runs the picture model
  engine: ["onnxruntime-web", "1.31.0-dev.20260914-8d85527a0", "dist/ort-wasm-simd-threaded.mjs", "engine-1.31.0.mjs"], // the one transformers asks for
  engineWasm: ["onnxruntime-web", "1.31.0-dev.20260914-8d85527a0", "dist/ort-wasm-simd-threaded.wasm", "engine-1.31.0.wasm"],
  opencv: ["@techstark/opencv-js", "4.10.0-release.1", "dist/opencv.js", "opencv-4.10.0.js"], // finds the card's outline
  reader: ["tesseract.js", "5.1.1", "dist/tesseract.min.js", "reader-5.1.1.js"], // reads the card's number and name
  readerWorker: ["tesseract.js", "5.1.1", "dist/worker.min.js", "reader-worker-5.1.1.js"],
  readerCore: ["tesseract.js-core", "5.1.1", "tesseract-core-simd-lstm.wasm.js", "reader-core-5.1.1.js"],
  // reading data. Their names on our site are fixed by the reader: <folder>/eng.traineddata.gz
  eng: ["@tesseract.js-data/eng", "1.0.0", "4.0.0_best_int/eng.traineddata.gz", "data-1.0.0/eng.traineddata.gz"],
  jpn: ["@tesseract.js-data/jpn", "1.0.0", "4.0.0_best_int/jpn.traineddata.gz", "data-1.0.0/jpn.traineddata.gz"],
};

const tmp = mkdtempSync(path.join(tmpdir(), "scanner-"));
const dirs = {};
const unpack = (name, version) => {
  const id = `${name}@${version}`;
  if (!dirs[id]) {
    const dir = path.join(tmp, String(Object.keys(dirs).length));
    mkdirSync(dir);
    const file = JSON.parse(execFileSync("npm", ["pack", id, "--json"], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].filename;
    execFileSync("tar", ["xzf", file], { cwd: dir });
    dirs[id] = path.join(dir, "package");
  }
  return dirs[id];
};
rmSync(OUT, { recursive: true, force: true });
const rows = [];
for (const [key, [name, version, from, to]] of Object.entries(FILES)) {
  let bytes = readFileSync(path.join(unpack(name, version), from));
  // the source maps stay on npm: without this line, a browser's developer tools would look for them here
  if (/\.m?js$/.test(to)) bytes = Buffer.from(bytes.toString("latin1").replace(/\n\/\/# sourceMappingURL=\S+\s*$/, "\n"), "latin1");
  mkdirSync(path.dirname(path.join(OUT, to)), { recursive: true });
  writeFileSync(path.join(OUT, to), bytes);
  rows.push(`  ${key}: { file: "scanner/${to}", size: ${bytes.length}, sha256: "${createHash("sha256").update(bytes).digest("hex")}" },`);
}
const notices = Object.entries(dirs).map(([id, dir]) => {
  const file = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
  const { license } = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
  return `${"=".repeat(80)}\n${id}\nLicense: ${license}\nhttps://www.npmjs.com/package/${id.replace(/@[^@]+$/, "")}\n\n${file ? readFileSync(path.join(dir, file), "utf8").trim() : ""}\n`;
});
writeFileSync(path.join(OUT, "LICENSES.txt"), `The card scanner uses these free tools (only their source map lines are left out).\n\n${notices.join("\n")}`);
writeFileSync(LIST, `// Written by tools/scanner-tools.mjs: the scanner's tools on our own site, with each file's size and fingerprint.\nexport const TOOLS = {\n${rows.join("\n")}\n};\n`);
rmSync(tmp, { recursive: true, force: true });
console.log(rows.join("\n"));
