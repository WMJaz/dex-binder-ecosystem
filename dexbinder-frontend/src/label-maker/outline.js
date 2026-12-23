// Finds the outline of a card in a camera picture, using OpenCV.js.
// findCard(cv, rgba, width, height) -> four corners [[x, y] x 4] in that picture's pixels, or null.
// The corners come back top-left, top-right, bottom-right, bottom-left, with the card upright
// (the top edge is a short side of the card).

const RATIO = 63 / 88; // width / height of a card

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// puts the corners in order, starting so that the first edge is a short side. q.rotated: the shape was wider than
// tall and has been turned upright (a card held sideways, or a box inside a card)
export function order(pts) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / 4;
  const cy = pts.reduce((s, p) => s + p[1], 0) / 4;
  const sorted = [...pts].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx)); // clockwise on screen
  // start at the top-left-most corner
  let start = 0;
  for (let i = 1; i < 4; i++) if (sorted[i][0] + sorted[i][1] < sorted[start][0] + sorted[start][1]) start = i;
  let q = [0, 1, 2, 3].map((i) => sorted[(start + i) % 4]);
  // a card held sideways: turn it so the first edge is the short one
  let rotated = false;
  if (dist(q[0], q[1]) > dist(q[1], q[2])) {
    q = [q[1], q[2], q[3], q[0]];
    rotated = true;
  }
  q.rotated = rotated;
  return q;
}

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const convex = (q) => {
  const s = [0, 1, 2, 3].map((i) => Math.sign(cross(q[i], q[(i + 1) % 4], q[(i + 2) % 4])));
  return s.every((v) => v === s[0] && v !== 0);
};

// info (optional, for the scanner debug report): which map found the card, its shape and size, how many shapes passed
export function findCard(cv, rgba, width, height, info) {
  const garbage = [];
  const keep = (m) => (garbage.push(m), m);
  try {
    const src = keep(cv.matFromImageData ? cv.matFromImageData({ data: rgba, width, height }) : new cv.Mat(height, width, cv.CV_8UC4));
    const gray = keep(new cv.Mat());
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);

    // Several ways of turning the picture into outlines; the best card-shaped four-sided shape from any of them wins.
    const median = (() => {
      const hist = new Array(256).fill(0);
      for (let i = 0; i < gray.data.length; i += 7) hist[gray.data[i]]++;
      let n = 0, total = hist.reduce((a, b) => a + b, 0);
      for (let v = 0; v < 256; v++) { n += hist[v]; if (n >= total / 2) return v; }
      return 128;
    })();
    const kernel3 = keep(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
    const kernel5 = keep(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(5, 5)));
    const maps = [];
    const edge = (lo, hi, close) => {
      const e = keep(new cv.Mat());
      cv.Canny(gray, e, lo, hi);
      cv.dilate(e, e, kernel3);
      if (close) cv.morphologyEx(e, e, cv.MORPH_CLOSE, kernel5);
      maps.push(e);
    };
    edge(Math.max(20, Math.round(median * 0.5)), Math.max(60, Math.round(median * 1.3)), false);
    edge(15, 45, true); // faint edges, such as a silver border on a light table
    // smoothed first: a median blur wipes out holo sparkle and the print inside the card, so the card's own edge
    // stays (gold and full-art cards, cards in slabs); closed with a bigger brush to bridge the gaps
    const plain = keep(new cv.Mat());
    cv.cvtColor(src, plain, cv.COLOR_RGBA2GRAY);
    cv.medianBlur(plain, plain, 7);
    const smoothed = (from, lo, hi, size) => {
      const e = keep(new cv.Mat());
      cv.Canny(from, e, lo, hi);
      cv.dilate(e, e, kernel3);
      cv.morphologyEx(e, e, cv.MORPH_CLOSE, keep(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(size, size))));
      maps.push(e);
    };
    smoothed(plain, 40, 120, 9);
    smoothed(plain, 40, 120, 13);
    // and lightly smoothed, with thresholds that follow the picture's brightness (a clean card on a busy background)
    const light = keep(new cv.Mat());
    cv.cvtColor(src, light, cv.COLOR_RGBA2GRAY);
    cv.medianBlur(light, light, 5);
    smoothed(light, Math.max(20, Math.round(median * 0.5)), Math.max(60, Math.round(median * 1.3)), 9);
    // the card against the table by brightness: dark card on light table, or the other way round
    const otsu = keep(new cv.Mat());
    cv.threshold(gray, otsu, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    maps.push(otsu);
    const inverse = keep(new cv.Mat());
    cv.bitwise_not(otsu, inverse);
    maps.push(inverse);
    // colour: a card is usually more colourful than a table
    const hsv = keep(new cv.Mat());
    const rgb = keep(new cv.Mat());
    cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);
    cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);
    const channels = keep(new cv.MatVector());
    cv.split(hsv, channels);
    const sat = keep(channels.get(1));
    cv.GaussianBlur(sat, sat, new cv.Size(5, 5), 0);
    const satMask = keep(new cv.Mat());
    cv.threshold(sat, satMask, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    cv.morphologyEx(satMask, satMask, cv.MORPH_OPEN, kernel5);
    maps.push(satMask);

    const frame = width * height;
    const NAMES = ["edges", "faint edges", "smoothed edges", "smoothed edges, wide", "lightly smoothed edges", "brightness", "brightness, inverted", "colour"];
    let best = null;
    let passed = 0;
    for (const [mi, map] of maps.entries()) {
      const work = keep(map.clone());
      const contours = keep(new cv.MatVector());
      const hierarchy = keep(new cv.Mat());
      cv.findContours(work, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
      for (let i = 0; i < contours.size(); i++) {
        const c = contours.get(i);
        const area = cv.contourArea(c);
        if (area < frame * 0.06 || area > frame * 0.9) { c.delete(); continue; }
        const hull = keep(new cv.Mat());
        cv.convexHull(c, hull);
        c.delete();
        const perimeter = cv.arcLength(hull, true);
        let quad = null;
        for (const eps of [0.02, 0.03, 0.045, 0.06]) {
          const poly = keep(new cv.Mat());
          cv.approxPolyDP(hull, poly, eps * perimeter, true);
          if (poly.rows === 4) {
            quad = [0, 1, 2, 3].map((k) => [poly.data32S[k * 2], poly.data32S[k * 2 + 1]]);
            break;
          }
        }
        if (!quad || !convex(quad)) continue;
        const q = order(quad);
        const w = (dist(q[0], q[1]) + dist(q[3], q[2])) / 2;
        const h = (dist(q[1], q[2]) + dist(q[0], q[3])) / 2;
        const ratio = w / h;
        if (ratio < 0.64 || ratio > 0.79) continue; // not a card shape (allows for tilt)
        const quadArea = cv.contourArea(keep(cv.matFromArray(4, 1, cv.CV_32SC2, q.flat())));
        if (quadArea < frame * 0.06) continue;
        if (area / quadArea < 0.82) continue; // a card is a clean rectangle, so the shape should fill its four corners
        // the shape should not touch the picture's edge (that is the table or the hand, not a whole card)
        if (q.some((p) => p[0] < 2 || p[1] < 2 || p[0] > width - 3 || p[1] > height - 3)) continue;
        // a shape that had to be turned upright and is small in the picture is a box inside a card (the attack or art
        // box), not a card held sideways
        if (q.rotated && quadArea < frame * 0.35) continue;
        const score = quadArea * (1 - Math.min(1, Math.abs(ratio - RATIO) * 9)) * (q.rotated ? 0.6 : 1);
        passed++;
        if (!best || score > best.score) best = { score, q, method: NAMES[mi] || `map ${mi}`, ratio, share: quadArea / frame, rotated: q.rotated };
      }
    }
    if (info) Object.assign(info, best ? { method: best.method, ratio: best.ratio, share: best.share, rotated: best.rotated, shapes: passed } : { shapes: passed });
    return best ? best.q.map(([x, y]) => [x, y]) : null;
  } finally {
    garbage.forEach((m) => m.delete && m.delete());
  }
}

// Straightens the card: returns the four corners as a flat array for cv.getPerspectiveTransform
export const flat = (q) => q.flat();
