// The card scanner. Nothing here runs, and nothing is downloaded, until the Scan tab is opened.
//
// It recognises a card from its picture: a small free model (DINOv2-small, about 25 MB) turns a photo
// into 384 numbers, and the closest matches are found in a list of the same numbers made for each
// card ahead of time (docs/scan, built by tools/scan-index). The photo never leaves the phone.

import { findCard, findCards } from "./outline";
import { TOOLS } from "./scantools";

// The tools are on our own site (V 1.14.21, tools/scanner-tools.mjs): exact versions, each checked against its
// fingerprint when it is downloaded, then kept in this browser. Only the picture model (numbers, not code) comes from
// its maker, and always this exact version of it.
const MODEL = "Xenova/dinov2-small"; // same model, size and numbers as tools/scan-index/build-index.mjs
const MODEL_VERSION = "c2bb04a51fab207c420665f1946016107bffc701";
const MODEL_SIZE = 24_451_943;
const modelFile = (version, file) => `https://huggingface.co/${MODEL}/resolve/${version}/${file}`;
const DIM = 384;
const SCALE = 400;
// The card list is rebuilt by a GitHub job when new cards get pictures (tools/scan-index.mjs). scan/version.json
// names the current one; each version is downloaded once and kept, and the one before it is removed.
const FIRST = { index: "scan/index.bin?v=2", cards: "scan/cards.json?v=3" }; // before the job wrote a version
const LIST_SEEN = "dexScanList";
const listFiles = (v) => (v ? { index: `scan/index.bin?v=${v}`, cards: `scan/cards.json?v=${v}` } : FIRST);
const seenList = () => {
  try {
    return localStorage.getItem(LIST_SEEN) || "";
  } catch {
    return "";
  }
};
// which card list is current: asked of the site (a tiny file, never kept); offline, the one this phone has
async function listVersion() {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 2500);
  try {
    const r = await fetch(abs("scan/version.json"), { cache: "no-store", signal: stop.signal });
    if (r.ok) {
      const { v } = await r.json();
      if (v) return String(v);
    }
    if (r.status === 404) return "";
  } catch {
    /* offline: the kept one */
  } finally {
    clearTimeout(timer);
  }
  return seenList();
}
const STORE = "dexbinder-scan";
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

const OCR_FLAG = "dexbinder-ocr"; // set once the number reader has been downloaded
const abs = (u) => new URL(u, document.baseURI).href;
// what a phone keeps to scan offline (the reading data is kept by the reader itself, see OCR_FLAG)
const KEPT = ["vision", "engine", "engineWasm", "opencv", "reader", "readerWorker", "readerCore"];
const DATA_FOLDER = TOOLS.eng.file.replace(/\/[^/]+$/, "");
// Before V 1.14.21 the tools came from another site. OpenCV is the same file: a phone that has it keeps it.
const OLD_SITE = "https://cdn.jsdelivr.net/";
const OLD_OPENCV = `${OLD_SITE}npm/@techstark/opencv-js@4.10.0-release.1/dist/opencv.js`;

// Is the scanner already downloaded? Looks only at what the browser has saved: no download.
export async function scannerStatus() {
  if (!("caches" in window)) return { supported: false };
  try {
    const [models, mine] = await Promise.all([caches.open("transformers-cache"), caches.open(STORE)]);
    const model = Boolean(await models.match(modelFile(MODEL_VERSION, "onnx/model_quantized.onnx")));
    const list = listFiles(await listVersion());
    const listKept = Boolean(await mine.match(abs(list.index))) && Boolean(await mine.match(abs(list.cards)));
    const have = await Promise.all(KEPT.map((k) => mine.match(abs(TOOLS[k].file))));
    const reader = localStorage.getItem(OCR_FLAG) === "1";
    const tools = model && have.every(Boolean) && reader;
    // update: everything is here but an older card list (the weekly job added cards): only the new list comes in
    const olderList = (await mine.keys()).some((r) => /\/scan\/index\.bin/.test(r.url));
    // newTools: this phone had the scanner, and its tools are newer now: downloaded once more
    return { supported: true, ready: tools && listKept, update: tools && !listKept && olderList, newTools: !tools && reader && olderList };
  } catch {
    return { supported: false };
  }
}

// Fetches a file once and keeps it in the browser's saved files, reporting how many bytes have arrived
async function keep(url, onBytes, size = 0, sha256 = "") {
  const cache = await caches.open(STORE);
  const saved = await cache.match(abs(url));
  if (saved) return saved.clone();
  const response = await fetch(abs(url));
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  // content-length is the squeezed size, but the bytes arrive unsqueezed, so a known real size wins
  const total = size || +response.headers.get("content-length") || 0;
  const reader = response.body.getReader();
  const parts = [];
  let loaded = 0;
  onBytes(0, total);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    loaded += value.length;
    onBytes(loaded, total);
  }
  const copy = new Response(new Blob(parts), { headers: response.headers });
  if (sha256 && !(await isFile(copy.clone(), sha256))) throw new Error(`${url}: not the right file`);
  await cache.put(abs(url), copy.clone());
  return copy;
}
// Whether a file is exactly the one meant (browsers can only tell on a secure address; elsewhere it counts as right)
async function isFile(response, sha256) {
  if (!crypto.subtle) return true;
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", await response.arrayBuffer()));
  return [...sum].map((n) => n.toString(16).padStart(2, "0")).join("") === sha256;
}
// One of the scanner's tools, as an address inside the page (blob:) the browser can start it from, or its bytes
const tool = (name, onBytes = () => {}) => keep(TOOLS[name].file, onBytes, TOOLS[name].size, TOOLS[name].sha256);
const started = {};
const toolURL = (name, onBytes) =>
  (started[name] ||= tool(name, onBytes)
    .then(async (r) => URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: "text/javascript" })))
    .catch((e) => {
      delete started[name];
      throw e;
    }));
const runScript = (src, problem) =>
  new Promise((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = src;
    tag.onload = resolve;
    tag.onerror = () => reject(new Error(problem));
    document.head.appendChild(tag);
  });

// A phone that had the scanner before V 1.14.21: the picture model and OpenCV are the same files, so they move to
// their new names instead of being downloaded again. Only when they are exactly right.
async function moveOldTools() {
  try {
    const [models, mine] = await Promise.all([caches.open("transformers-cache"), caches.open(STORE)]);
    for (const r of await models.keys()) {
      const file = r.url.startsWith(modelFile("main", "")) && r.url.slice(modelFile("main", "").length);
      if (!file) continue;
      const kept = await models.match(r);
      const right = !file.endsWith(".onnx") || (await kept.clone().blob()).size === MODEL_SIZE;
      if (right && !(await models.match(modelFile(MODEL_VERSION, file)))) await models.put(modelFile(MODEL_VERSION, file), kept);
      await models.delete(r);
    }
    const cv = await mine.match(OLD_OPENCV);
    if (cv && !(await mine.match(abs(TOOLS.opencv.file))) && (await isFile(cv.clone(), TOOLS.opencv.sha256))) await mine.put(abs(TOOLS.opencv.file), cv);
  } catch {
    /* downloaded again then */
  }
}
// The scanner is ready: tools this version doesn't use are removed (other versions', and those from the other site)
async function removeOldTools() {
  try {
    const use = new Set(Object.values(TOOLS).map((t) => abs(t.file)));
    for (const name of ["transformers-cache", STORE]) {
      const cache = await caches.open(name);
      for (const r of await cache.keys()) if (r.url.startsWith(OLD_SITE) || (r.url.startsWith(abs("scanner/")) && !use.has(r.url))) await cache.delete(r);
    }
  } catch {
    /* kept anyway */
  }
}

let loading = null;

// Gets the scanner ready, downloading what is missing. onProgress({loaded, total}) in bytes, across all files.
export function getScanner(onProgress = () => {}) {
  if (!loading) {
    loading = prepare(onProgress).catch((e) => {
      loading = null;
      throw e;
    });
  }
  return loading;
}

async function prepare(onProgress) {
  const files = {};
  const report = () => {
    const all = Object.values(files);
    onProgress({ loaded: all.reduce((s, f) => s + f.loaded, 0), total: all.reduce((s, f) => s + f.total, 0) });
  };
  const track = (name) => (loaded, total) => {
    files[name] = { loaded, total: total || files[name]?.total || loaded };
    report();
  };

  const version = await listVersion();
  const list = listFiles(version);
  await moveOldTools();
  const [binResponse, cardsResponse, lib, engine, engineWasm, { cv }, reader] = await Promise.all([
    keep(list.index, track("index")),
    keep(list.cards, track("cards")),
    toolURL("vision", track("vision")).then((url) => import(/* @vite-ignore */ url)),
    toolURL("engine", track("engine")),
    tool("engineWasm", track("engineWasm")).then((r) => r.arrayBuffer()),
    loadOpenCV(track("opencv")),
    loadReader(track), // optional: without it the scanner still works, just without the number check
  ]);
  // the name reader (English and Japanese) starts after the number reader (so they don't fetch the English data
  // twice), in the background: the scanner is ready without waiting for it. Optional: without it, names aren't read.
  const naming = reader ? loadNameReader() : Promise.resolve(null);
  const { AutoModel, Tensor, env } = lib;
  // the engine that runs the model: ours, not the one it would fetch from another site
  Object.assign(env.backends.onnx.wasm, { wasmPaths: { mjs: engine }, wasmBinary: engineWasm });
  const model = await AutoModel.from_pretrained(MODEL, {
    revision: MODEL_VERSION,
    dtype: "q8",
    progress_callback: (e) => {
      if (e.status === "progress" && e.file) track(e.file)(e.loaded, e.total);
    },
  });
  const bin = new Int8Array(await binResponse.arrayBuffer());
  const meta = await cardsResponse.json();
  if (bin.length !== meta.cards.length * DIM) {
    // a mixed pair (one file from before an update): drop both, so the next try fetches them again
    const cache = await caches.open(STORE);
    await Promise.all([cache.delete(abs(list.index)), cache.delete(abs(list.cards))]);
    throw new Error("The scanner list does not match.");
  }
  // this version is the one kept now: remove older card lists
  try {
    localStorage.setItem(LIST_SEEN, version);
    const cache = await caches.open(STORE);
    const mine = new Set([abs(list.index), abs(list.cards)]);
    for (const r of await cache.keys()) if (/\/scan\/(index\.bin|cards\.json)/.test(r.url) && !mine.has(r.url)) await cache.delete(r);
  } catch {
    /* kept anyway */
  }

  const embed = async (canvas) => {
    const { data } = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, 224, 224);
    const pixels = 224 * 224;
    const input = new Float32Array(3 * pixels);
    for (let i = 0; i < pixels; i++) for (let c = 0; c < 3; c++) input[c * pixels + i] = (data[i * 4 + c] / 255 - MEAN[c]) / STD[c];
    const out = await model({ pixel_values: new Tensor("float32", input, [1, 3, 224, 224]) });
    const cls = Array.from(out.last_hidden_state.data.slice(0, DIM));
    const norm = Math.sqrt(cls.reduce((s, x) => s + x * x, 0)) || 1;
    return cls.map((x) => x / norm);
  };

  // run once now, so everything the model needs is downloaded before the first real scan
  const blank = document.createElement("canvas");
  blank.width = blank.height = 224;
  await embed(blank);
  removeOldTools();

  // Looks for a card in a picture or video frame: its four corners in that source's own pixels, or null
  const small = document.createElement("canvas");
  const find = (source, sw, sh, info) => {
    const w = 320, h = Math.max(1, Math.round((320 * sh) / sw));
    small.width = w;
    small.height = h;
    const ctx = small.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, sw, sh, 0, 0, w, h);
    const q = findCard(cv, ctx.getImageData(0, 0, w, h).data, w, h, info);
    return q && q.map(([x, y]) => [(x * sw) / w, (y * sh) / h]);
  };

  // Every card in the picture (several cards at once), each as its four corners in the picture's pixels, in reading
  // order. Looked for in a copy of about `pixels` pixels (cards are small when there are several).
  const findAll = (source, sw, sh, info, pixels = 500000) => {
    const k = Math.min(1, Math.sqrt(pixels / (sw * sh)));
    const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    small.width = w;
    small.height = h;
    const ctx = small.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, sw, sh, 0, 0, w, h);
    return findCards(cv, ctx.getImageData(0, 0, w, h).data, w, h, info).map((q) => q.map(([x, y]) => [(x * sw) / w, (y * sh) / h]));
  };

  // Cuts the card out along its corners and straightens it, 224 x 224
  const big = document.createElement("canvas");
  const straighten = (source, sw, sh, quad, outW = 224, outH = 224) => {
    const k = Math.min(1, (outW > 300 ? 1920 : 960) / Math.max(sw, sh));
    big.width = Math.round(sw * k);
    big.height = Math.round(sh * k);
    big.getContext("2d", { willReadFrequently: true }).drawImage(source, 0, 0, sw, sh, 0, 0, big.width, big.height);
    const src = cv.matFromImageData(big.getContext("2d").getImageData(0, 0, big.width, big.height));
    const from = cv.matFromArray(4, 1, cv.CV_32FC2, quad.flat().map((v) => v * k));
    const to = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, outW, 0, outW, outH, 0, outH]);
    const M = cv.getPerspectiveTransform(from, to);
    const out = new cv.Mat();
    try {
      cv.warpPerspective(src, out, M, new cv.Size(outW, outH), outW > 300 ? cv.INTER_CUBIC : cv.INTER_AREA);
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(out.data), outW, outH), 0, 0);
      return canvas;
    } finally {
      [src, from, to, M, out].forEach((m) => m.delete());
    }
  };

  // a strip with each part's contrast stretched on its own (CLAHE), twice the size
  const localContrast = (strip) => {
    const src = cv.matFromImageData(strip.getContext("2d").getImageData(0, 0, strip.width, strip.height));
    const gray = new cv.Mat(), even = new cv.Mat(), big = new cv.Mat(), rgba = new cv.Mat();
    const clahe = new cv.CLAHE(3, new cv.Size(8, 4));
    try {
      cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
      clahe.apply(gray, even);
      cv.resize(even, big, new cv.Size(gray.cols * 2, gray.rows * 2), 0, 0, cv.INTER_CUBIC);
      cv.cvtColor(big, rgba, cv.COLOR_GRAY2RGBA);
      const out = document.createElement("canvas");
      out.width = rgba.cols;
      out.height = rgba.rows;
      out.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.data), rgba.cols, rgba.rows), 0, 0);
      return out;
    } finally {
      clahe.delete();
      [src, gray, even, big, rgba].forEach((m) => m.delete());
    }
  };

  // a strip in black and white, each part against its own surroundings (adaptive threshold), twice the size: the
  // slanted, bold numbers of older cards ("28/124★" on a Black & White card) come out where the other tries miss them
  const blackWhite = (strip) => {
    const src = cv.matFromImageData(strip.getContext("2d").getImageData(0, 0, strip.width, strip.height));
    const gray = new cv.Mat(), big = new cv.Mat(), bw = new cv.Mat(), rgba = new cv.Mat();
    try {
      cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
      cv.resize(gray, big, new cv.Size(gray.cols * 2, gray.rows * 2), 0, 0, cv.INTER_CUBIC);
      cv.adaptiveThreshold(big, bw, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 51, 15);
      cv.cvtColor(bw, rgba, cv.COLOR_GRAY2RGBA);
      const out = document.createElement("canvas");
      out.width = rgba.cols;
      out.height = rgba.rows;
      out.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.data), rgba.cols, rgba.rows), 0, 0);
      return out;
    } finally {
      [src, gray, big, bw, rgba].forEach((m) => m.delete());
    }
  };

  // The collector numbers printed at the bottom of the card ("090/086"), read from a sharp, straightened copy.
  // Returns the text found, or "" when the number reader is not available.
  // info (optional, for the debug report): the strips it read, as pictures, and each strip's text
  const read = async (source, sw, sh, quad, info) => {
    if (!reader) return "";
    const card = straighten(source, sw, sh, quad, 630, 880);
    const parts = [];
    const strips = [];
    // keep: what to keep of the text (the later tries keep less)
    const readStrip = async (strip, keep = (t) => t) => {
      if (info) (info.strips ||= []).push(strip.toDataURL("image/jpeg", 0.8));
      try {
        const text = (await reader.recognize(strip)).data.text.replace(/\s+/g, " ").trim();
        parts.push(keep(text));
      } catch {
        /* this strip could not be read */
      }
    };
    for (const [a, b] of [[0.02, 0.55], [0.45, 0.98]]) {
      const x = Math.round(card.width * a), w = Math.round(card.width * (b - a));
      const y = Math.round(card.height * 0.9), h = Math.round(card.height * 0.09);
      const strip = document.createElement("canvas");
      strip.width = Math.round((w * 110) / h);
      strip.height = 110;
      const ctx = strip.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(card, x, y, w, h, 0, 0, strip.width, strip.height);
      // greyscale, stretched to the full dark-to-light range, so faint print stands out
      const img = ctx.getImageData(0, 0, strip.width, strip.height);
      const d = img.data;
      let lo = 255, hi = 0;
      for (let i = 0; i < d.length; i += 4) {
        const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
        d[i] = g;
        if (g < lo) lo = g;
        if (g > hi) hi = g;
      }
      const span = Math.max(1, hi - lo);
      for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = ((d[i] - lo) * 255) / span;
      ctx.putImageData(img, 0, 0);
      strips.push(strip);
      await readStrip(strip);
    }
    // no number found: a second try with local contrast (faint print beside glare stands out) at double size
    if (!checkedNumbers(meta.cards, numbersIn(parts.join(" "))).pairs.length) {
      if (info) info.secondTry = true;
      for (const strip of strips) {
        try {
          await readStrip(localContrast(strip), secondTryText);
        } catch {
          /* no second try for this strip */
        }
      }
    }
    // still no number a real card has: a third try in black and white, keeping only numbers a real card has (this
    // way also makes up numbers from specks: "597/730")
    if (!cardsWithNumber(meta.cards, checkedNumbers(meta.cards, numbersIn(parts.join(" ")))).length) {
      if (info) info.thirdTry = true;
      for (const strip of strips) {
        try {
          await readStrip(blackWhite(strip), (t) => realNumbersText(t, meta.cards));
        } catch {
          /* no third try for this strip */
        }
      }
    }
    if (info) info.parts = parts;
    return parts.join(" ");
  };

  // The card's name, read from the top of a straightened copy (English or Japanese). Returns the text, or "".
  const readName = async (source, sw, sh, quad, info) => {
    const card = straighten(source, sw, sh, quad, 630, 880); // now: the picture may change while the reader starts
    const namer = await naming;
    if (!namer) return "";
    const x = Math.round(card.width * 0.05), w = Math.round(card.width * 0.75);
    const y = Math.round(card.height * 0.01), h = Math.round(card.height * 0.12);
    const band = document.createElement("canvas");
    band.width = Math.round((w * 110) / h);
    band.height = 110;
    const ctx = band.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(card, x, y, w, h, 0, 0, band.width, band.height);
    const img = ctx.getImageData(0, 0, band.width, band.height);
    const d = img.data;
    let lo = 255, hi = 0;
    for (let i = 0; i < d.length; i += 4) {
      const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
      d[i] = g;
      if (g < lo) lo = g;
      if (g > hi) hi = g;
    }
    const span = Math.max(1, hi - lo);
    for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = ((d[i] - lo) * 255) / span;
    ctx.putImageData(img, 0, 0);
    if (info) info.band = band.toDataURL("image/jpeg", 0.8);
    try {
      return (await namer.recognize(band)).data.text.replace(/\s+/g, " ").trim();
    } catch {
      return "";
    }
  };

  // ---- Detail matching: does the photographed card share exact details with a candidate's real picture? ----
  const orb = new cv.ORB(1000);
  const grayOf = (canvas) => {
    const rgba = cv.matFromImageData(canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height));
    const gray = new cv.Mat();
    cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
    rgba.delete();
    return gray;
  };
  const featuresOf = (canvas) => {
    const gray = grayOf(canvas);
    const kp = new cv.KeyPointVector(), desc = new cv.Mat(), none = new cv.Mat();
    orb.detectAndCompute(gray, none, kp, desc);
    gray.delete();
    none.delete();
    return { kp, desc };
  };
  const dropFeatures = (f) => { f.kp.delete(); f.desc.delete(); };
  const picture = (url) => new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => reject(new Error("slow")), 8000);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); reject(new Error("picture")); };
    img.src = url;
  });
  const saved = new Map(); // a candidate's features, kept so it is looked at only once
  const candidateFeatures = async (card) => {
    if (saved.has(card.key)) return saved.get(card.key);
    let f = null;
    try {
      const img = await picture(card.image + "/low.webp");
      const c = document.createElement("canvas");
      c.width = 300;
      c.height = 420;
      c.getContext("2d").drawImage(img, 0, 0, 300, 420);
      f = featuresOf(c);
    } catch { /* offline, or no picture: this card cannot be checked */ }
    saved.set(card.key, f);
    if (saved.size > 80) {
      const [oldKey, old] = saved.entries().next().value;
      saved.delete(oldKey);
      if (old) dropFeatures(old);
    }
    return f;
  };
  const sharedPoints = (a, b) => {
    if (a.desc.rows < 8 || b.desc.rows < 8) return 0;
    const matcher = new cv.BFMatcher(cv.NORM_HAMMING, false), pairs = new cv.DMatchVectorVector();
    matcher.knnMatch(a.desc, b.desc, pairs, 2);
    const from = [], to = [];
    for (let i = 0; i < pairs.size(); i++) {
      const m = pairs.get(i);
      if (m.size() < 2) continue;
      const m0 = m.get(0), m1 = m.get(1);
      if (m0.distance < 0.78 * m1.distance) {
        const p = a.kp.get(m0.queryIdx).pt, q = b.kp.get(m0.trainIdx).pt;
        from.push(p.x, p.y);
        to.push(q.x, q.y);
      }
    }
    matcher.delete();
    pairs.delete();
    if (from.length / 2 < 6) return 0;
    const src = cv.matFromArray(from.length / 2, 1, cv.CV_32FC2, from), dst = cv.matFromArray(to.length / 2, 1, cv.CV_32FC2, to), mask = new cv.Mat();
    const homography = cv.findHomography(src, dst, cv.RANSAC, 4, mask);
    let n = 0;
    if (!homography.empty()) for (let i = 0; i < mask.rows; i++) n += mask.data[i] ? 1 : 0;
    [src, dst, mask, homography].forEach((m) => m.delete());
    return n;
  };
  // For each candidate (from the closest cards), how many points of the photo line up with its real picture.
  // Returns { key: points }. A candidate that cannot be fetched is left out.
  const verify = async (source, sw, sh, quad, cands) => {
    const card = straighten(source, sw, sh, quad, 300, 420);
    const mine = featuresOf(card);
    const out = {};
    try {
      const queue = [...cands];
      await Promise.all(Array.from({ length: 6 }, async () => {
        while (queue.length) {
          const c = queue.shift();
          const f = await candidateFeatures(c);
          if (f) out[c.key] = sharedPoints(mine, f);
        }
      }));
    } finally {
      dropFeatures(mine);
    }
    return out;
  };

  // How sharp is a card picture, and how much of it is washed out by glare? Blurred or glared frames are skipped.
  const quality = (canvas) => {
    const gray = grayOf(canvas), lap = new cv.Mat(), mean = new cv.Mat(), std = new cv.Mat(), bright = new cv.Mat();
    cv.Laplacian(gray, lap, cv.CV_64F);
    cv.meanStdDev(lap, mean, std);
    cv.threshold(gray, bright, 244, 255, cv.THRESH_BINARY);
    const out = { sharp: std.data64F[0] ** 2, glare: cv.countNonZero(bright) / (gray.rows * gray.cols) };
    [gray, lap, mean, std, bright].forEach((m) => m.delete());
    return out;
  };

  // ---- Matching against the list ----
  const keyIndex = new Map(meta.cards.map((c, k) => [`${c[0]}:${c[1]}`, k]));
  const cores = new Map(); // name core -> the cards with that name (their places in the list)
  meta.cards.forEach((c, k) => {
    const core = nameCore(c[2]);
    if (core.length >= 3) cores.set(core, [...(cores.get(core) || []), k]);
  });
  let last = null; // the last picture's numbers, for scoring cards found by their number
  const scoreOf = (v, k) => {
    let s = 0;
    const at = k * DIM;
    for (let d = 0; d < DIM; d++) s += v[d] * bin[at + d];
    return s / SCALE;
  };
  const entry = (k, score) => {
    const [lang, id, name, english, setName, localId, image, total, abbr] = meta.cards[k];
    return { key: `${lang}:${id}`, lang, id, localId, name, en: english || name, setName, total: total || 0, abbr: abbr || "", image: "https://assets.tcgdex.net/" + image, score };
  };

  return {
    find,
    findAll,
    straighten,
    verify,
    quality,
    read,
    readName,
    canRead: Boolean(reader),
    canReadNames: Boolean(reader),
    cards: meta.cards.length,
    // canvas: the card, 224 x 224. Returns the closest cards, best first. include: keys of cards to list too, with
    // their own scores, even when the picture alone doesn't put them near the top (cards whose number was read)
    async identify(canvas, top = 12, include = []) {
      const v = await embed(canvas);
      last = v;
      const scored = new Float32Array(meta.cards.length);
      for (let k = 0; k < scored.length; k++) scored[k] = scoreOf(v, k);
      // the best few, kept in order while going through the list once (no sort of all 22,000 cards)
      const order = [];
      for (let k = 0; k < scored.length; k++) {
        const s = scored[k];
        if (order.length === top && s <= scored[order[top - 1]]) continue;
        let i = order.length < top ? order.length : top - 1;
        while (i > 0 && scored[order[i - 1]] < s) i--;
        order.splice(i, 0, k);
        if (order.length > top) order.pop();
      }
      for (const key of include) {
        const k = keyIndex.get(key);
        if (k !== undefined && !order.includes(k)) order.push(k);
      }
      return order.map((k, i) => (i < top ? entry(k, scored[k]) : { ...entry(k, scored[k]), extra: true }));
    },
    // The cards printed with a number read from the card ("122/086": number 122 in an 86-card set), as keys
    withNumber: (nums) => cardsWithNumber(meta.cards, nums).map((k) => `${meta.cards[k][0]}:${meta.cards[k][1]}`),
    // The numbers a text read at the bottom of a card holds, with a slash misread as 7 or 1 put right when a real card
    // has the result
    numbers: (text) => checkedNumbers(meta.cards, numbersIn(text)),
    // The names a text read at the top of a card holds: [{ core, sim }]
    namesIn: (text) => namesIn(text, cores.keys()),
    // The cards to bring into the vote for what was read: every card with the number (and set size), then the cards
    // with a name read, those that also have the number first, then the closest to the last picture. At most 16 keys.
    toBring(nums, names) {
      const byNumber = cardsWithNumber(meta.cards, nums);
      const numbered = new Set(byNumber);
      const named = (names || []).flatMap((f) => cores.get(f.core) || []).filter((k) => !numbered.has(k));
      const both = (names || []).length ? byNumber.filter((k) => (names || []).some((f) => f.core === nameCore(meta.cards[k][2]))) : [];
      const rest = byNumber.filter((k) => !both.includes(k));
      const near = last ? named.map((k) => [k, scoreOf(last, k)]).sort((a, b) => b[1] - a[1]).map(([k]) => k) : named;
      return [...both, ...rest, ...near].slice(0, 16).map((k) => `${meta.cards[k][0]}:${meta.cards[k][1]}`);
    },
    // Those cards as matches of the last picture looked at (identify), with their own scores
    scoreLast: (keys) => (last ? keys.map((key) => keyIndex.get(key)).filter((k) => k !== undefined).map((k) => ({ ...entry(k, scoreOf(last, k)), extra: true })) : []),
  };
}

// The matches are "clear" when the best one is well ahead of the second (measured on test photos)
// ---- Card names read from the top of the card (English and Japanese) ----
// A name's core: lower case, letters only (Latin, kana, kanji), without the ex / V / VMAX… mark, which is printed as
// a logo and isn't read as text. "Mega Greninja ex" → "megagreninja", "メガゲッコウガex" → "メガゲッコウガ".
const NAME_CHARS = /[^a-z\u3040-\u30ff\u3400-\u9fff]/g;
// "Pokédex" → "pokedex": accents off (Japanese sound marks stay, both sides the same way)
const plain = (t) => String(t || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
// Marks printed after the name: ex / V / VMAX…, older ones with a hyphen ("Greninja-GX", "Mewtwo-EX"), and the
// Platinum era's letters and numbers ("Garchomp C LV.X", "Infernape 4", "Luxray GL", "Flygon FB"), several at once
const MARK = /[\s-]+(ex|EX|GX|V|VMAX|VSTAR|V-UNION|LV\.X|BREAK|Prime|LEGEND|C|G|GL|FB|E4|4|δ|Star|☆|◇)$/;
export function nameCore(name) {
  // a blank-name promo ("___________'s Pikachu") is the Pokémon's own name
  let bare = plain(name).trim().replace(/^[^A-Za-z\u3040-\u30ff\u3400-\u9fff]*'s\s+/, "");
  for (let i = 0; i < 3; i++) {
    const next = bare.replace(MARK, "");
    if (next === bare || !next) break;
    bare = next;
  }
  bare = bare.replace(/([\u0080-\uffff])(ex|EX|GX|V|VMAX|VSTAR)$/, "$1");
  return bare.toLowerCase().replace(NAME_CHARS, "");
}
// The read text, ready to search: without "Evolves from Frogadier" / "〜から進化" (the earlier Pokémon's name)
// and without the card's stage ("STAGE2", "BASIC"), which is printed just before the name
const readCore = (text) =>
  plain(text)
    .replace(/\b(evolves?\s+)?from\s+\S+/gi, "")
    .replace(/\b(stage\s*[12]?|basic|trainer|supporter|item|stadium|tool)\b/gi, " ")
    .replace(/\S*から進化/g, "")
    .toLowerCase()
    .replace(NAME_CHARS, "");
// How close a name comes to some part of the read text: 1 is exact, 0.92 is one letter off in twelve
function closeness(core, text) {
  const L = core.length;
  let prev = new Array(text.length + 1).fill(0); // a match may start anywhere in the text
  for (let i = 1; i <= L; i++) {
    const row = [i];
    for (let j = 1; j <= text.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (core[i - 1] === text[j - 1] ? 0 : 1));
    prev = row;
  }
  return 1 - Math.min(...prev) / L;
}
// The names a read text holds: [{ core, sim }], longest first. cores: every name core of the list. A short name inside
// a longer one ("greninja" in "megagreninja") is left out; so is a name read too poorly to trust.
export function namesIn(text, cores) {
  const t = readCore(text);
  if (t.length < 3) return [];
  const pairs = new Set();
  for (let i = 0; i < t.length - 1; i++) pairs.add(t.slice(i, i + 2));
  const found = [];
  const missedFirst = []; // names read without their first letter (a fancy capital, as on Lugia's old-style card)
  for (const core of cores) {
    if (core.length < 3) continue;
    if (core.length >= 5 && /^[a-z]+$/.test(core) && t.includes(core.slice(1))) missedFirst.push({ core, sim: (core.length - 1) / core.length });
    // a quick look first: enough of the name's letter pairs must be in the text
    let shared = 0;
    for (let i = 0; i < core.length - 1; i++) if (pairs.has(core.slice(i, i + 2))) shared++;
    if (shared < (core.length - 1) * 0.5) continue;
    const sim = closeness(core, t);
    // short names must be read exactly; long ones may have two letters off ("meralgreninja" is Mega Greninja)
    if (sim >= (core.length <= 5 ? 1 : core.length >= 10 ? 0.8 : 0.85)) found.push({ core, sim });
  }
  // only when no name was read whole: "ugia" is Lugia, but "woobat" stays Woobat, not Swoobat
  if (!found.length) found.push(...missedFirst);
  if (!found.length) return [];
  const longest = Math.max(...found.map((f) => f.core.length));
  return found
    .filter((f) => f.core.length >= longest * 0.8)
    .sort((a, b) => b.core.length - a.core.length || b.sim - a.sim)
    .slice(0, 6);
}

// The first card number in a text, as printed: "122/086", or "". nums (optional): what scanner.numbers made of it,
// for a number put right ("090/086")
export const numberText = (text, nums) => {
  const printed = (String(text || "").match(/\d{1,3}\s*\/\s*\d{2,3}/)?.[0] || "").replace(/\s+/g, "");
  if (printed || !nums?.fromLoose) return printed;
  const [a, b] = nums.pairs[0];
  return `${String(a).padStart(3, "0")}/${String(b).padStart(3, "0")}`;
};

// The second try's text, keeping only numbers read with their slash: its runs of digits (where a slash read as 7 or
// 1 could hide) are dropped, as the stronger contrast also turns specks into digits ("0867066844" is not 086/66)
export const secondTryText = (text) => String(text || "").replace(/\d{5,}/g, " ").replace(/\s+/g, " ").trim();

// The third try's text: only the numbers with a slash that a real card has (number and set size), as "028/124"
export const realNumbersText = (text, rows) =>
  numbersIn(text)
    .pairs.filter(([a, b]) => b > 0 && rows.some((c) => c[7] === b && parseInt(String(c[5]).match(/\d+/)?.[0] ?? "-1", 10) === a))
    .map(([a, b]) => `${String(a).padStart(3, "0")}/${String(b).padStart(3, "0")}`)
    .join(" ");

// Which card numbers does a text hold? "090/086" gives a number and a set size; lone numbers are weak hints.
// loose: pairs that may hide in a run of digits whose slash was read as 7 or 1 ("0907086" is "090/086"); they only
// count once a real card has that number and set size (scanner.numbers).
export function numbersIn(text) {
  const pairs = [], weak = new Set(), loose = [];
  text = String(text || "");
  // a number can't start inside a longer one ("2012 / 28" is a year, not 12 of 28). Written without a lookbehind,
  // which iPhones before iOS 16.4 can't read (one such pattern stops the whole app from loading there)
  for (const m of text.matchAll(/(^|\D)(\d{1,3})\s*\/\s*(\d{2,3})/g)) pairs.push([parseInt(m[2], 10), parseInt(m[3], 10)]);
  for (const m of text.matchAll(/\d{1,3}/g)) weak.add(parseInt(m[0], 10));
  for (const m of text.matchAll(/\d{5,8}/g)) {
    const run = m[0];
    if (/^(\d)\1+$/.test(run)) continue; // one digit over and over ("1111111") is a border or a line, not a number
    for (let i = 1; i < run.length - 2; i++) {
      if (run[i] !== "7" && run[i] !== "1") continue;
      // the number: up to 3 digits before; the set size: the next 2 or 3 digits (more may follow, read from the star)
      for (const start of [Math.max(0, i - 3), Math.max(0, i - 2), Math.max(0, i - 1)]) {
        const n = run.slice(start, i);
        for (const len of [3, 2]) {
          const b = run.slice(i + 1, i + 1 + len);
          if (n && b.length === len) loose.push([parseInt(n, 10), parseInt(b, 10)]);
        }
      }
    }
  }
  return { pairs, weak, loose };
}

// The loose pairs that real cards have, added to the pairs (rows: the scanner's card list)
export function checkedNumbers(rows, nums) {
  if (!nums?.loose?.length || nums.pairs.length) return nums;
  const real = nums.loose.filter(([a, b]) => b > 0 && rows.some((c) => c[7] === b && parseInt(String(c[5]).match(/\d+/)?.[0] ?? "-1", 10) === a));
  return real.length ? { ...nums, pairs: real, fromLoose: true } : nums;
}

// The cards (their places in the list) whose printed number and set size are both what was read: "122/086" is number
// 122 in an 86-card set. Gold and other full-foil cards look nearly alike to the picture model, so the right one may
// not be among its closest; the number brings it in. At most 12.
export function cardsWithNumber(rows, nums) {
  if (!nums?.pairs?.length) return [];
  const out = [];
  rows.forEach((c, k) => {
    const digits = String(c[5]).match(/\d+/);
    if (!digits || !(c[7] > 0)) return;
    const n = parseInt(digits[0], 10);
    if (nums.pairs.some(([a, b]) => a === n && b === c[7])) out.push(k);
  });
  return out.slice(0, 12);
}

// How much a card's printed number and set size agree with what was read
function numberBoost(card, nums) {
  const digits = String(card.localId).match(/\d+/);
  if (!digits || !nums) return 0;
  const n = parseInt(digits[0], 10);
  let best = 0;
  for (const [a, b] of nums.pairs) {
    const sameNumber = a === n, sameSize = card.total > 0 && b === card.total;
    // both the number and the set size printed on the card: strong (a picture likeness is much weaker evidence,
    // above all for gold and other full-foil cards); among cards sharing them, the picture and its details decide
    best = Math.max(best, sameNumber && sameSize ? 0.3 : sameNumber ? 0.05 : sameSize ? 0.03 : 0);
  }
  return best || (nums.weak.has(n) ? 0.01 : 0);
}

// The card's name read at its top: strong too (with the number, gold cards that look alike are told apart)
const nameBoost = (card, names) => {
  const sim = names.size ? names.get(nameCore(card.name)) : undefined;
  return sim ? 0.2 * sim : 0;
};

// Matching points with the card's real picture count a lot: 10 or fewer is chance, 100 or more is very likely the card,
// and the scale goes on to about 250 so a card with twice the points of a look-alike clearly wins
const pointsBoost = (points) => (points === undefined ? 0 : 0.5 * Math.max(0, Math.min(1, (points - 10) / 240)));

// Several frames voting. Each frame gives its closest cards; a card's vote is its average score over the frames
// (a frame that did not list it counts at that frame's lowest listed score). A card number read from the card
// adds a bonus. The vote is clear when the best card is well ahead of the second and enough frames agree.
export function makeVoter({ frames: window = 8, minFrames = 4, margin = 0.03 } = {}) {
  let frames = [];
  let last = 0;
  let nums = null;
  let points = {}; // key -> matching points with the real picture
  let names = new Map(); // name core -> how closely it was read
  const api = {
    get count() { return frames.length; },
    get hasNumbers() { return Boolean(nums); },
    reset() { frames = []; nums = null; names = new Map(); points = {}; },
    setNumbers(n) { nums = n; },
    // names read from the card: [{ core, sim }]
    setNames(list) { names = new Map((list || []).map((f) => [f.core, f.sim])); },
    setPoints(p) { points = { ...points, ...p }; },
    get checked() { return Object.keys(points); },
    // cards that join the latest frame (found by their number, scored on that frame's picture)
    addTo(extra) {
      const f = frames[frames.length - 1];
      if (f) frames[frames.length - 1] = [...f, ...extra.filter((e) => !f.some((m) => m.key === e.key))];
    },
    add(matches) {
      if (Date.now() - last > 2500) api.reset(); // the card was taken away: start over
      last = Date.now();
      frames.push(matches);
      if (frames.length > window) frames.shift();
    },
    // all cards seen, best first, each with its averaged score
    ranking() {
      const book = new Map();
      frames.forEach((frame) => frame.forEach((m) => { if (!book.has(m.key)) book.set(m.key, { m, sum: 0, seen: 0 }); }));
      // each frame's lowest score among its closest cards (cards added by their number don't count: they can be lower)
      const floors = frames.map((f) => {
        const own = f.filter((m) => !m.extra);
        return own.length ? own[own.length - 1].score : 0;
      });
      const list = [...book.values()].map((b) => {
        let sum = 0;
        frames.forEach((f, i) => {
          const hit = f.find((m) => m.key === b.m.key);
          sum += hit ? hit.score : floors[i];
        });
        // parts: how the score was made (the debug report shows them)
        const parts = { pic: sum / frames.length, num: numberBoost(b.m, nums), name: nameBoost(b.m, names), det: pointsBoost(points[b.m.key]) };
        return { ...b.m, points: points[b.m.key], parts, score: parts.pic + parts.num + parts.name + parts.det };
      });
      return list.sort((a, b) => b.score - a.score);
    },
    // { list, clear }
    verdict(opts = {}) {
      const list = api.ranking();
      const checked = list.some((m) => m.points !== undefined);
      // checked against the real pictures: a smaller lead is enough, and fewer frames
      const need = opts.minFrames ?? (checked ? 3 : minFrames);
      const lead = checked ? 0.06 : margin;
      const clear = frames.length >= need && list.length > 1 && list[0].score - list[1].score >= lead;
      // not sure, with a name read: every card of that name is a choice (the right one may be the 9th), up to 16
      const named = !clear && names.size ? list.filter((m) => m.parts.name > 0).length : 0;
      return { list: named > 1 ? list.filter((m, i) => i < 8 || m.parts.name > 0).slice(0, 16) : list.slice(0, 8), clear };
    },
  };
  return api;
}

export const isClear = (matches) => matches.length > 1 && matches[0].score - matches[1].score >= (matches[0].points !== undefined ? 0.06 : 0.04);

// Draws part of a picture or video onto a 224 x 224 canvas, squeezed the same way the card pictures were
export function cropToCanvas(source, sx, sy, sw, sh) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 224;
  canvas.getContext("2d").drawImage(source, sx, sy, sw, sh, 0, 0, 224, 224);
  return canvas;
}

// OpenCV.js is a script, not a module. It is saved with the other scanner files, then started from there.
let opencv = null;
function loadOpenCV(onBytes) {
  if (!opencv) {
    opencv = (async () => {
      await runScript(await toolURL("opencv", onBytes), "Could not start the card finder.");
      // window.cv becomes ready by itself shortly after the script runs. It looks like a promise, so it must never
      // be awaited or passed to resolve() (that loops forever): it is wrapped in a plain object instead.
      const holder = await new Promise((resolve, reject) => {
        const started = Date.now();
        const wait = () => {
          const cv = window.cv;
          if (cv && cv.Mat && cv.getPerspectiveTransform) return resolve({ cv });
          if (Date.now() - started > 60000) return reject(new Error("The card finder did not start."));
          setTimeout(wait, 100);
        };
        wait();
      });
      return holder;
    })().catch((e) => {
      opencv = null;
      throw e;
    });
  }
  return opencv;
}

// A Tesseract reader with our own copies of its parts. "#.js": it only takes an address that ends in js.
async function makeReader(languages, track = () => () => {}) {
  const [script, workerPath, core] = await Promise.all(["reader", "readerWorker", "readerCore"].map((k) => toolURL(k, track(k))));
  if (!window.Tesseract) await runScript(script, "Could not load the number reader.");
  return window.Tesseract.createWorker(languages, 1, {
    workerPath, workerBlobURL: false, corePath: `${core}#.js`, langPath: abs(DATA_FOLDER),
    logger: (m) => {
      if (typeof m.progress === "number" && /language/i.test(m.status || "")) track("eng")(Math.round(m.progress * TOOLS.eng.size), TOOLS.eng.size);
    },
  });
}

// The name reader (Tesseract, English and Japanese). Optional, like the number reader.
let namerLoading = null;
function loadNameReader() {
  if (!namerLoading) {
    namerLoading = (async () => {
      try {
        const worker = await makeReader(["eng", "jpn"]);
        await worker.setParameters({ tessedit_pageseg_mode: "11" });
        return worker;
      } catch (e) {
        console.warn("Name reader not available:", e?.message || e);
        namerLoading = null; // try again next time (it needs internet once)
        return null;
      }
    })();
  }
  return namerLoading;
}

// The number reader (Tesseract). Optional: if it cannot be loaded the scanner works without it.
let readerLoading = null;
function loadReader(track) {
  if (!readerLoading) {
    readerLoading = (async () => {
      try {
        const worker = await makeReader("eng", track);
        await worker.setParameters({ tessedit_char_whitelist: "0123456789/ ", tessedit_pageseg_mode: "11" });
        localStorage.setItem(OCR_FLAG, "1");
        return worker;
      } catch (e) {
        console.warn("Number reader not available:", e?.message || e);
        for (const k of ["reader", "readerWorker", "readerCore", "eng"]) track(k)(TOOLS[k].size, TOOLS[k].size); // the bar goes on without it
        return null;
      }
    })();
  }
  return readerLoading;
}
