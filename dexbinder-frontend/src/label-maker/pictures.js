// A shared binder as pictures, for posting in groups or Marketplace: 1080 px wide pages, drawn in the browser.
// "grid": the cards with price tags (9, 20 or 30 per picture); "list": a price list with small pictures (15 rows).
// More cards than fit: more pictures, each with the same header and "1 of 6".
export const W = 1080;
export const M = 40; // page margin
export const HEAD = 230;
export const FOOT = 80;
export const FONT = "Archivo, system-ui, sans-serif";
export const RED = "#cc3333";
export const GOLD = "#ffc93c";
export const INK = "#2a1414";
export const MUTED = "#8a6a66";
export const PAPER = "#fff6f4";
export const SIZES = { 9: { cols: 3, gap: 26, price: 38, name: 30 }, 20: { cols: 4, gap: 20, price: 32, name: 26 }, 30: { cols: 5, gap: 16, price: 26, name: 22 } };
export const LIST_ROWS = 15;

// A card picture, ready to draw (null when it can't load: a placeholder is drawn). Asked for as a readable copy;
// if the browser only has a copy it may not draw, it asks once more for a fresh one.
const pictures = new Map();
const load = (src) =>
  new Promise((done) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
export function picture(src) {
  if (!src) return Promise.resolve(null);
  if (!pictures.has(src)) pictures.set(src, load(src).then((img) => img || (/^https:/.test(src) ? load(`${src}${src.includes("?") ? "&" : "?"}draw=1`) : null)));
  return pictures.get(src);
}
// TCGdex pictures come in two sizes: the big one for the Big layout
const sized = (src, big) => (big && /assets\.tcgdex\.net/.test(src) ? src.replace(/\/low\.webp$/, "/high.webp") : src);

export function fit(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
export function round(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
export function tag(ctx, text, x, y, size, bg, fg, alignRight) {
  ctx.font = `800 ${size}px ${FONT}`;
  const w = ctx.measureText(text).width + size * 0.7;
  const h = size * 1.35;
  const left = alignRight ? x - w : x;
  round(ctx, left, y, w, h, size * 0.3);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + size * 0.35, y + h / 2 + 1);
  ctx.textBaseline = "alphabetic";
  return w;
}
// The card's print (Normal, Holo, Reverse, Stamped…; versions.js versionBadge), as a pill in the app's badge colors
const TONES = { plain: ["#f5f5f4", "#292524"], holo: ["#ede9fe", "#4c1d95"], reverse: ["#e0f2fe", "#0c4a6e"], stamp: ["#fef3c7", "#78350f"], prize: ["#fee2e2", "#7f1d1d"] };
export function pillWidth(ctx, text, size, max) {
  ctx.font = `800 ${size}px ${FONT}`;
  return Math.min(max, ctx.measureText(text).width + size * 1.1);
}
export function pill(ctx, print, x, y, size, max) {
  const [bg, fg] = TONES[print.tone] || TONES.plain;
  const w = pillWidth(ctx, print.text, size, max);
  const h = size * 1.4;
  round(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = "rgba(42,20,20,.18)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textBaseline = "middle";
  ctx.fillText(fit(ctx, print.text, w - size * 1.1), x + size * 0.55, y + h / 2 + 1);
  ctx.textBaseline = "alphabetic";
  return w;
}
export function placeholder(ctx, card, x, y, w, h, size) {
  ctx.fillStyle = "#f3e4e1";
  round(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.fillStyle = MUTED;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(fit(ctx, card.name, w - 20), x + w / 2, y + h / 2);
  if (card.number) ctx.fillText(`#${card.number}`, x + w / 2, y + h / 2 + size * 1.3);
  ctx.textAlign = "left";
}
export function header(ctx, info, page, pages) {
  ctx.fillStyle = RED;
  ctx.fillRect(0, 0, W, HEAD);
  let right = W - M;
  if (info.sale) right -= tag(ctx, "FOR SALE", W - M, 44, 30, GOLD, "#3a2a00", true) + 20;
  ctx.fillStyle = "#fff";
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText(fit(ctx, info.name, right - M), M, 100);
  ctx.font = `600 32px ${FONT}`;
  const line = [info.trainer && `by ${info.trainer}`, `${info.count} card${info.count === 1 ? "" : "s"}`, info.total, info.format].filter(Boolean).join(" · ");
  ctx.fillText(fit(ctx, line, W - 2 * M), M, 152);
  if (info.contact) {
    ctx.font = `700 32px ${FONT}`;
    ctx.fillText(fit(ctx, info.contact, W - 2 * M), M, 200);
  }
}
export function footer(ctx, info, page, pages, h) {
  ctx.fillStyle = MUTED;
  ctx.font = `600 26px ${FONT}`;
  ctx.fillText(fit(ctx, `${info.date} · Made with Dex-Binder`, W - 2 * M - 160), M, h - 32);
  if (pages > 1) {
    ctx.textAlign = "right";
    ctx.font = `800 28px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.fillText(`${page} of ${pages}`, W - M, h - 32);
    ctx.textAlign = "left";
  }
}
export function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s;
  const sh = h / s;
  ctx.save();
  round(ctx, x, y, w, h, 12);
  ctx.clip();
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  ctx.restore();
}

async function gridPage(info, cards, page, pages, per) {
  const { cols, gap, price, name } = SIZES[per];
  const cw = (W - 2 * M - (cols - 1) * gap) / cols;
  const ch = cw * (88 / 63);
  const cell = ch + name * 1.6 + gap;
  const rows = Math.ceil(cards.length / cols);
  const h = Math.round(HEAD + 36 + rows * cell + FOOT);
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: h });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, h);
  header(ctx, info, page, pages);
  const imgs = await Promise.all(cards.map((c) => picture(sized(c.img, per === 9))));
  cards.forEach((c, i) => {
    const x = M + (i % cols) * (cw + gap);
    const y = HEAD + 36 + Math.floor(i / cols) * cell;
    if (imgs[i]) drawCover(ctx, imgs[i], x, y, cw, ch);
    else placeholder(ctx, c, x, y, cw, ch, name);
    ctx.strokeStyle = "rgba(42,20,20,.12)";
    ctx.lineWidth = 2;
    round(ctx, x, y, cw, ch, 12);
    ctx.stroke();
    let room = cw - 16;
    if (c.qty > 1) room -= tag(ctx, `×${c.qty}`, x + cw - 8, y + 8, price * 0.85, RED, "#fff", true) + 8;
    if (c.price) {
      let size = price;
      ctx.font = `800 ${size}px ${FONT}`;
      while (size > 14 && ctx.measureText(c.price).width + size * 0.7 > room) ctx.font = `800 ${(size -= 2)}px ${FONT}`;
      tag(ctx, c.price, x + 8, y + 8, size, GOLD, "#3a2a00");
    }
    if (c.print) {
      const size = Math.round(price * 0.72);
      pill(ctx, c.print, x + 8, y + ch - 8 - size * 1.4, size, cw - 16);
    }
    ctx.fillStyle = INK;
    ctx.font = `700 ${name}px ${FONT}`;
    ctx.fillText(fit(ctx, c.name, cw), x, y + ch + name * 1.25);
  });
  footer(ctx, info, page, pages, h);
  return canvas;
}

async function listPage(info, cards, page, pages) {
  const ROW = 118;
  const h = HEAD + 24 + cards.length * ROW + FOOT;
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: h });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, h);
  header(ctx, info, page, pages);
  const imgs = await Promise.all(cards.map((c) => picture(c.img)));
  cards.forEach((c, i) => {
    const y = HEAD + 24 + i * ROW;
    const tw = 72;
    const th = 100;
    if (imgs[i]) drawCover(ctx, imgs[i], M, y + 6, tw, th);
    else {
      ctx.fillStyle = "#f3e4e1";
      round(ctx, M, y + 6, tw, th, 8);
      ctx.fill();
    }
    let right = W - M;
    ctx.textAlign = "right";
    if (c.price) {
      ctx.fillStyle = INK;
      ctx.font = `800 40px ${FONT}`;
      ctx.fillText(c.price, right, y + 58);
      right -= ctx.measureText(c.price).width + 24;
    }
    if (c.qty > 1) {
      ctx.fillStyle = RED;
      ctx.font = `800 28px ${FONT}`;
      ctx.fillText(`×${c.qty}`, right, y + 56);
      right -= ctx.measureText(`×${c.qty}`).width + 20;
    }
    ctx.textAlign = "left";
    const left = M + tw + 22;
    ctx.fillStyle = INK;
    ctx.font = `700 34px ${FONT}`;
    // the print sits right after the name (the name gives way first)
    const pw = c.print ? pillWidth(ctx, c.print.text, 24, 260) : 0;
    ctx.font = `700 34px ${FONT}`;
    const nameText = fit(ctx, c.name, right - left - (pw ? pw + 14 : 0));
    ctx.fillText(nameText, left, y + 50);
    if (c.print) pill(ctx, c.print, left + ctx.measureText(nameText).width + 14, y + 22, 24, 260);
    ctx.fillStyle = MUTED;
    ctx.font = `600 26px ${FONT}`;
    ctx.fillText(fit(ctx, [c.number && `#${c.number}`, c.set].filter(Boolean).join(" · "), right - left), left, y + 88);
    ctx.fillStyle = "#f0d8d4";
    ctx.fillRect(M, y + ROW - 2, W - 2 * M, 2);
  });
  footer(ctx, info, page, pages, h);
  return canvas;
}

export async function fontsReady() {
  await document.fonts?.ready;
  await Promise.all(["600", "700", "800"].map((w) => document.fonts?.load(`${w} 32px Archivo`).catch(() => {})));
}

// info: { name, trainer, sale, total, contact, count, date }
// cards: [{ name, number, set, img, price ("$450" | ""), qty, print ({ text, tone } | null: version not set) }]
// Returns one JPEG per page. onPage(done, of) reports progress.
export async function makePictures(info, cards, { style = "grid", per = 20 } = {}, onPage) {
  await fontsReady();
  const size = style === "list" ? LIST_ROWS : per;
  const pages = Math.max(1, Math.ceil(cards.length / size));
  const out = [];
  for (let p = 0; p < pages; p++) {
    const part = cards.slice(p * size, (p + 1) * size);
    const canvas = style === "list" ? await listPage(info, part, p + 1, pages) : await gridPage(info, part, p + 1, pages, per);
    out.push(await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.9)));
    onPage?.(p + 1, pages);
  }
  return out;
}
export const pageCount = (n, { style, per }) => Math.max(1, Math.ceil(n / (style === "list" ? LIST_ROWS : per)));
