// Reading a QR code (V 1.14.15): the phone's own reader when it has one (BarcodeDetector), else a small one of ours
// (qr-reader.js beside the app: jsQR), loaded only when it's needed.
let own = null; // the phone's reader, or false
async function native() {
  if (own === null) {
    try {
      own = (await globalThis.BarcodeDetector?.getSupportedFormats?.())?.includes("qr_code") ? new globalThis.BarcodeDetector({ formats: ["qr_code"] }) : false;
    } catch {
      own = false;
    }
  }
  return own;
}
let loading = null;
function reader() {
  return (loading ||= new Promise((ok, no) => {
    if (window.dexReadQR) return ok(window.dexReadQR);
    const s = Object.assign(document.createElement("script"), { src: "qr-reader.js", onload: () => (window.dexReadQR ? ok(window.dexReadQR) : no(new Error("reader"))), onerror: () => no(new Error("reader")) });
    document.head.append(s);
  }).catch((e) => {
    loading = null;
    throw e;
  }));
}
// Gets a reader ready; throws when there is none (no internet the first time)
export const readyQR = async () => (await native()) || reader();

// source: a canvas. careful: a still picture, so more tries are fine. → the code's text, or ""
export async function readQR(canvas, careful) {
  const mine = await native();
  if (mine)
    try {
      const text = (await mine.detect(canvas))[0]?.rawValue;
      if (text) return text;
      if (!careful) return "";
    } catch {
      own = false;
    }
  const read = await reader();
  const { data, width, height } = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height);
  return read(data, width, height, { inversionAttempts: careful ? "attemptBoth" : "dontInvert" })?.data || "";
}
const draw = (img, sx, sy, sw, sh, size) => {
  const k = Math.min(1, size / Math.max(sw, sh));
  const c = Object.assign(document.createElement("canvas"), { width: Math.round(sw * k), height: Math.round(sh * k) });
  c.getContext("2d", { willReadFrequently: true }).drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
};
// The middle of the camera's picture: what the square on the screen shows
export function squareOf(video, size = 900) {
  const side = Math.min(video.videoWidth, video.videoHeight);
  return draw(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, size);
}
// A saved picture (a screenshot, a photo), at a few sizes
export async function readPicture(file) {
  const img = await createImageBitmap(file);
  try {
    for (const size of [1600, 2600, 900]) {
      const text = await readQR(draw(img, 0, 0, img.width, img.height, size), true);
      if (text) return text;
    }
    return "";
  } finally {
    img.close();
  }
}
