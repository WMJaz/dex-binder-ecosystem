// The card scanner. Nothing here runs, and nothing is downloaded, until the Scan tab is opened.
//
// It recognises a card from its picture: a small free model (DINOv2-small, about 25 MB) turns a photo
// into 384 numbers, and the closest matches are found in a list of the same numbers made for each
// card ahead of time (docs/scan, built by tools/scan-index). The photo never leaves the phone.

import { findCard } from "./outline";

const LIBRARY = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";
const MODEL = "Xenova/dinov2-small"; // same model, size and numbers as tools/scan-index/build-index.mjs
const DIM = 384;
const SCALE = 400;
const INDEX = "scan/index.bin?v=2";
const CARDS = "scan/cards.json?v=2";
const STORE = "dexbinder-scan";
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

const TESSERACT = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"; // reads the card number
const OCR_FLAG = "dexbinder-ocr"; // set once the number reader has been downloaded
const OCR_SIZE = 7_200_000; // about what it downloads, for the progress bar
const OPENCV = "https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.10.0-release.1/dist/opencv.js"; // finds the card's outline
const abs = (u) => new URL(u, document.baseURI).href;

// Is the scanner already downloaded? Looks only at what the browser has saved: no download.
export async function scannerStatus() {
  if (!("caches" in window)) return { supported: false };
  try {
    const [models, mine] = await Promise.all([caches.open("transformers-cache"), caches.open(STORE)]);
    const model = (await models.keys()).some((r) => r.url.includes(MODEL) && r.url.endsWith("model_quantized.onnx"));
    const index = Boolean(await mine.match(abs(INDEX))) && Boolean(await mine.match(abs(CARDS))) && Boolean(await mine.match(OPENCV));
    return { supported: true, ready: model && index && localStorage.getItem(OCR_FLAG) === "1" };
  } catch {
    return { supported: false };
  }
}

// Fetches a file once and keeps it in the browser's saved files, reporting how many bytes have arrived
async function keep(url, onBytes, size = 0) {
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
  await cache.put(abs(url), copy.clone());
  return copy;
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

  const [binResponse, cardsResponse, lib, { cv }, reader] = await Promise.all([
    keep(INDEX, track("index")),
    keep(CARDS, track("cards")),
    import(/* @vite-ignore */ LIBRARY),
    loadOpenCV(track("opencv")),
    loadReader(track("ocr")), // optional: without it the scanner still works, just without the number check
  ]);
  const { AutoModel, Tensor } = lib;
  const model = await AutoModel.from_pretrained(MODEL, {
    dtype: "q8",
    progress_callback: (e) => {
      if (e.status === "progress" && e.file) track(e.file)(e.loaded, e.total);
    },
  });
  const bin = new Int8Array(await binResponse.arrayBuffer());
  const meta = await cardsResponse.json();
  if (bin.length !== meta.cards.length * DIM) throw new Error("The scanner list does not match.");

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

  // Looks for a card in a picture or video frame: its four corners in that source's own pixels, or null
  const small = document.createElement("canvas");
  const find = (source, sw, sh) => {
    const w = 320, h = Math.max(1, Math.round((320 * sh) / sw));
    small.width = w;
    small.height = h;
    const ctx = small.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, sw, sh, 0, 0, w, h);
    const q = findCard(cv, ctx.getImageData(0, 0, w, h).data, w, h);
    return q && q.map(([x, y]) => [(x * sw) / w, (y * sh) / h]);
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

  // The collector numbers printed at the bottom of the card ("090/086"), read from a sharp, straightened copy.
  // Returns the text found, or "" when the number reader is not available.
  const read = async (source, sw, sh, quad) => {
    if (!reader) return "";
    const card = straighten(source, sw, sh, quad, 630, 880);
    const parts = [];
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
      try {
        parts.push((await reader.recognize(strip)).data.text.replace(/\s+/g, " ").trim());
      } catch {
        /* this strip could not be read */
      }
    }
    return parts.join(" ");
  };

  return {
    find,
    straighten,
    read,
    canRead: Boolean(reader),
    cards: meta.cards.length,
    // canvas: the card, 224 x 224. Returns the closest cards, best first
    async identify(canvas, top = 8) {
      const v = await embed(canvas);
      const scored = new Float32Array(meta.cards.length);
      for (let k = 0; k < scored.length; k++) {
        let s = 0;
        const at = k * DIM;
        for (let d = 0; d < DIM; d++) s += v[d] * bin[at + d];
        scored[k] = s / SCALE;
      }
      const order = Array.from(scored.keys()).sort((a, b) => scored[b] - scored[a]).slice(0, top);
      return order.map((k) => {
        const [lang, id, name, english, setName, localId, image] = meta.cards[k];
        return { key: `${lang}:${id}`, lang, id, localId, name, en: english || name, setName, image: "https://assets.tcgdex.net/" + image, score: scored[k] };
      });
    },
  };
}

// The matches are "clear" when the best one is well ahead of the second (measured on test photos)
// Which card numbers does a text hold? Numerators of "090/086" are strong; lone numbers are weak.
export function numbersIn(text) {
  const strong = new Set(), weak = new Set();
  for (const m of text.matchAll(/(\d{1,3})\s*\/\s*\d{2,3}/g)) strong.add(parseInt(m[1], 10));
  for (const m of text.matchAll(/\d{1,3}/g)) weak.add(parseInt(m[0], 10));
  return { strong, weak };
}

// How much a card's printed number agrees with what was read
export function numberBoost(card, nums) {
  const digits = String(card.localId).match(/\d+/);
  if (!digits || !nums) return 0;
  const n = parseInt(digits[0], 10);
  return nums.strong.has(n) ? 0.06 : nums.weak.has(n) ? 0.02 : 0;
}

// Several frames voting. Each frame gives its closest cards; a card's vote is its average score over the frames
// (a frame that did not list it counts at that frame's lowest listed score). A card number read from the card
// adds a bonus. The vote is clear when the best card is well ahead of the second and enough frames agree.
export function makeVoter({ frames: window = 8, minFrames = 4, margin = 0.03 } = {}) {
  let frames = [];
  let last = 0;
  let nums = null;
  const api = {
    get count() { return frames.length; },
    get hasNumbers() { return Boolean(nums); },
    reset() { frames = []; nums = null; },
    setNumbers(n) { nums = n; },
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
      const floors = frames.map((f) => (f.length ? f[f.length - 1].score : 0));
      const list = [...book.values()].map((b) => {
        let sum = 0;
        frames.forEach((f, i) => {
          const hit = f.find((m) => m.key === b.m.key);
          sum += hit ? hit.score : floors[i];
        });
        return { ...b.m, score: sum / frames.length + numberBoost(b.m, nums) };
      });
      return list.sort((a, b) => b.score - a.score);
    },
    // { list, clear }
    verdict() {
      const list = api.ranking();
      const clear = frames.length >= minFrames && list.length > 1 && list[0].score - list[1].score >= margin;
      return { list: list.slice(0, 8), clear };
    },
  };
  return api;
}

export const isClear = (matches) => matches.length > 1 && matches[0].score - matches[1].score >= 0.04;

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
      const response = await keep(OPENCV, onBytes, 10_380_000);
      const url = URL.createObjectURL(await response.blob());
      try {
        await new Promise((resolve, reject) => {
          const tag = document.createElement("script");
          tag.src = url;
          tag.onload = resolve;
          tag.onerror = () => reject(new Error("Could not start the card finder."));
          document.head.appendChild(tag);
        });
      } finally {
        URL.revokeObjectURL(url);
      }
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

// The number reader (Tesseract). Optional: if it cannot be loaded the scanner works without it.
let readerLoading = null;
function loadReader(onBytes) {
  if (!readerLoading) {
    readerLoading = (async () => {
      try {
        const total = OCR_SIZE;
        onBytes(0, total);
        if (!window.Tesseract) {
          await new Promise((resolve, reject) => {
            const tag = document.createElement("script");
            tag.src = TESSERACT;
            tag.onload = resolve;
            tag.onerror = () => reject(new Error("Could not load the number reader."));
            document.head.appendChild(tag);
          });
        }
        const worker = await window.Tesseract.createWorker("eng", 1, {
          logger: (m) => {
            if (typeof m.progress === "number" && /language/i.test(m.status || "")) onBytes(Math.round(m.progress * total), total);
          },
        });
        await worker.setParameters({ tessedit_char_whitelist: "0123456789/ ", tessedit_pageseg_mode: "11" });
        localStorage.setItem(OCR_FLAG, "1");
        onBytes(total, total);
        return worker;
      } catch (e) {
        console.warn("Number reader not available:", e?.message || e);
        onBytes(OCR_SIZE, OCR_SIZE);
        return null;
      }
    })();
  }
  return readerLoading;
}
