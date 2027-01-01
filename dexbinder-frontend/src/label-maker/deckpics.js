// A deck as one picture (V 1.14.0), drawn in the browser with the same look as a shared binder's pictures (pictures.js).
// "pic": the cards with their copies, under Pokémon, Trainer and Energy; "list": one line per card.
import { FOOT, FONT, GOLD, HEAD, INK, M, MUTED, PAPER, RED, W, drawCover, fit, fontsReady, footer, header, picture, pill, pillWidth, placeholder, round } from "./pictures";
import { CARDS_ICON, MINE_ICON, SECTIONS, sectionOf } from "./decks";
import { versionBadge } from "./versions";
import { setCode } from "./setcodes";

const TITLE = 62;
const print = (c) => {
  const b = versionBadge(c.version || "");
  return b.tone === "unset" ? null : b;
};
const groups = (cards) => SECTIONS.map(([k, title]) => [title, cards.filter((c) => sectionOf(c) === k)]).filter(([, list]) => list.length);
const count = (list) => list.reduce((n, c) => n + c.qty, 0);
function canvasOf(h, paper) {
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: Math.round(h) });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, h);
  return [canvas, ctx];
}
function title(ctx, text, n, y) {
  ctx.fillStyle = INK;
  ctx.font = `800 32px ${FONT}`;
  ctx.fillText(text, M, y + 42);
  ctx.textAlign = "right";
  ctx.fillStyle = MUTED;
  ctx.fillText(String(n), W - M, y + 42);
  ctx.textAlign = "left";
}

// A card's count as in the app (V 1.14.6): yours | the deck's, with their icons; without yours when that isn't shown
function counts(ctx, c, showHave, right, y) {
  const short = showHave && c.have < c.qty;
  const SIZE = 24, ICON = 22, H = 36, PAD = 9, GAP = 3;
  ctx.font = `800 ${SIZE}px ${FONT}`;
  const wide = (n) => ICON + GAP + ctx.measureText(String(n)).width;
  const w = PAD * 2 + (showHave ? wide(c.have) + 14 : 0) + wide(c.qty);
  let x = right - w;
  round(ctx, x, y, w, H, H / 2);
  ctx.fillStyle = short ? GOLD : RED;
  ctx.fill();
  const ink = short ? "#3a2a00" : "#fff";
  const part = (icon, n) => {
    ctx.save();
    ctx.translate(x, y + (H - ICON) / 2);
    ctx.scale(ICON / 24, ICON / 24);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.lineCap = ctx.lineJoin = "round";
    for (const d of icon) ctx.stroke(new Path2D(d));
    ctx.restore();
    ctx.fillStyle = ink;
    ctx.textBaseline = "middle";
    ctx.fillText(String(n), x + ICON + GAP, y + H / 2 + 1);
    ctx.textBaseline = "alphabetic";
    x += wide(n);
  };
  x += PAD;
  if (showHave) {
    part(MINE_ICON, c.have);
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x + 6, y + 9, 2, H - 18);
    ctx.globalAlpha = 1;
    x += 14;
  }
  part(CARDS_ICON, c.qty);
}

async function grid(info, cards, showHave) {
  const cols = 6;
  const gap = 14;
  const cw = (W - 2 * M - (cols - 1) * gap) / cols;
  const ch = cw * (88 / 63);
  const cell = ch + 40;
  const parts = groups(cards);
  const top = HEAD - 30;
  const h = top + 20 + parts.reduce((s, [, l]) => s + TITLE + Math.ceil(l.length / cols) * cell, 0) + FOOT;
  const [canvas, ctx] = canvasOf(h, PAPER);
  header(ctx, info, 1, 1);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, top, W, HEAD - top);
  const imgs = new Map(await Promise.all(cards.map(async (c) => [c.id, await picture(c.img)])));
  let y = top + 12;
  for (const [name, list] of parts) {
    title(ctx, name, count(list), y);
    y += TITLE;
    list.forEach((c, i) => {
      const x = M + (i % cols) * (cw + gap);
      const at = y + Math.floor(i / cols) * cell;
      const none = showHave && !c.have;
      if (imgs.get(c.id)) drawCover(ctx, imgs.get(c.id), x, at, cw, ch);
      else placeholder(ctx, c, x, at, cw, ch, 20);
      if (none) {
        // gray, then paler (not every browser has canvas filters)
        ctx.save();
        round(ctx, x, at, cw, ch, 12);
        ctx.clip();
        ctx.globalCompositeOperation = "saturation";
        ctx.fillStyle = "#808080";
        ctx.fillRect(x, at, cw, ch);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = PAPER;
        ctx.fillRect(x, at, cw, ch);
        ctx.restore();
      }
      counts(ctx, c, showHave, x + cw - 6, at + 6);
      const p = print(c);
      if (p) pill(ctx, p, x + 6, at + ch - 36, 20, cw - 12);
      ctx.fillStyle = none ? MUTED : INK;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText(fit(ctx, c.name, cw), x, at + ch + 25);
    });
    y += Math.ceil(list.length / cols) * cell;
  }
  footer(ctx, info, 1, 1, canvas.height);
  return canvas;
}

function list(info, cards, showHave) {
  const ROW = 54;
  const parts = groups(cards);
  const top = HEAD - 30;
  const h = top + 20 + parts.reduce((s, [, l]) => s + TITLE + 6 + l.length * ROW, 0) + FOOT;
  const [canvas, ctx] = canvasOf(h, "#fff");
  header(ctx, info, 1, 1);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, top, W, HEAD - top);
  let y = top + 12;
  for (const [name, cardsHere] of parts) {
    title(ctx, name, count(cardsHere), y);
    y += TITLE + 6;
    for (const c of cardsHere) {
      const none = showHave && !c.have;
      ctx.globalAlpha = none ? 0.5 : 1;
      ctx.fillStyle = RED;
      ctx.font = `800 32px ${FONT}`;
      ctx.textAlign = "right";
      ctx.fillText(String(c.qty), M + 40, y + 36);
      ctx.fillStyle = MUTED;
      ctx.font = `600 26px ${FONT}`;
      const place = `${setCode(c.lang, c.setId) || c.set} ${c.number}`.trim();
      const right = `${showHave && c.have < c.qty ? `have ${c.have} · ` : ""}${fit(ctx, place, 330)}`;
      ctx.fillText(right, W - M, y + 36);
      const room = W - M - ctx.measureText(right).width - 20 - (M + 62);
      ctx.textAlign = "left";
      const p = print(c);
      const pw = p ? pillWidth(ctx, p.text, 20, 180) + 12 : 0;
      ctx.fillStyle = INK;
      ctx.font = `700 30px ${FONT}`;
      const text = fit(ctx, c.name, room - pw);
      ctx.fillText(text, M + 62, y + 36);
      const wide = ctx.measureText(text).width;
      if (p) pill(ctx, p, M + 62 + wide + 12, y + 12, 20, 180);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#f0d8d4";
      ctx.fillRect(M, y + ROW - 2, W - 2 * M, 2);
      y += ROW;
    }
  }
  footer(ctx, info, 1, 1, canvas.height);
  return canvas;
}

// info: { name, format, trainer, count, total, date }; cards in deck order, with have; showHave: missing cards greyed
export async function deckPicture(info, cards, style, showHave) {
  await fontsReady();
  const canvas = style === "list" ? list(info, cards, showHave) : await grid(info, cards, showHave);
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.92));
}
