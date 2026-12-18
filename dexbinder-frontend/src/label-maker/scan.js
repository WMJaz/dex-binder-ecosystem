// The card scanner. Nothing here runs, and nothing is downloaded, until the Scan tab is opened.
//
// It recognises a card from its picture: a small free model (DINOv2-small, about 25 MB) turns a photo
// into 384 numbers, and the closest matches are found in a list of the same numbers made for each
// card ahead of time (docs/scan, built by tools/scan-index). The photo never leaves the phone.

const LIBRARY = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";
const MODEL = "Xenova/dinov2-small"; // same model, size and numbers as tools/scan-index/build-index.mjs
const DIM = 384;
const SCALE = 400;
const INDEX = "scan/index.bin?v=1";
const CARDS = "scan/cards.json?v=1";
const STORE = "dexbinder-scan";
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

const abs = (u) => new URL(u, document.baseURI).href;

// Is the scanner already downloaded? Looks only at what the browser has saved: no download.
export async function scannerStatus() {
  if (!("caches" in window)) return { supported: false };
  try {
    const [models, mine] = await Promise.all([caches.open("transformers-cache"), caches.open(STORE)]);
    const model = (await models.keys()).some((r) => r.url.includes(MODEL) && r.url.endsWith("model_quantized.onnx"));
    const index = Boolean(await mine.match(abs(INDEX))) && Boolean(await mine.match(abs(CARDS)));
    return { supported: true, ready: model && index };
  } catch {
    return { supported: false };
  }
}

// Fetches a file once and keeps it in the browser's saved files, reporting how many bytes have arrived
async function keep(url, onBytes) {
  const cache = await caches.open(STORE);
  const saved = await cache.match(abs(url));
  if (saved) return saved.clone();
  const response = await fetch(abs(url));
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const total = +response.headers.get("content-length") || 0;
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

  const [binResponse, cardsResponse, lib] = await Promise.all([
    keep(INDEX, track("index")),
    keep(CARDS, track("cards")),
    import(/* @vite-ignore */ LIBRARY),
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

  return {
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
export const isClear = (matches) => matches.length > 1 && matches[0].score - matches[1].score >= 0.02;

// Draws part of a picture or video onto a 224 x 224 canvas, squeezed the same way the card pictures were
export function cropToCanvas(source, sx, sy, sw, sh) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 224;
  canvas.getContext("2d").drawImage(source, sx, sy, sw, sh, 0, 0, 224, 224);
  return canvas;
}
