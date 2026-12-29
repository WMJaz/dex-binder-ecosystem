import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, List, Plus, ScanLine } from "lucide-react";
import { TipOver, TipsTag } from "./ScanTip";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

// "Fit the card": a chosen photo with four corners the user can drag onto the card's corners before it is scanned,
// and a middle dot that moves the whole box (as on Check the cards).
// photo: an ImageBitmap; start: four corners [[x, y] x 4] in the photo's pixels (top-left, top-right, bottom-right,
// bottom-left); found: whether the corners came from the automatic outline.
// onScan(corners, moved) scans with the fitted corners; onAnother opens the photo chooser; onCamera goes back.
// unsure: the picture is the camera's, after a scan that was not sure: onShow shows that scan's closest cards instead.
// onAddBox(corners) (optional, where several cards can be scanned): another card in the picture, so on to Check the
// cards with this box and a new one.

const HIT = 36; // how close (in screen pixels) a finger must land to pick up a corner
const LENS = 56; // magnifier radius
const ZOOM = 2.5;

export default function FitCard({ photo, start, found, unsure = false, onScan, onAnother, onShow, onAddBox, onCamera }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const [corners, setCorners] = useState(() => start.map((p) => [...p]));
  const [moved, setMoved] = useState(false);
  // the note on what causes unsure answers, on the photo with an X. It starts closed when the photo is short (it would
  // cover the corners) and goes away as soon as you touch the photo; the Tips tag brings it back
  const [tip, setTip] = useState(true);
  const shortChecked = useRef(false);
  const drag = useRef(null); // while a dot is held: { i: corner 0-3, dx, dy } or { i: "m", start, orig } for the middle
  const view = useRef(null); // where the photo sits in the box: { s, ox, oy, w, h }
  const [size, setSize] = useState(null);

  // start again when another photo comes in
  useEffect(() => {
    setCorners(start.map((p) => [...p]));
    setMoved(false);
  }, [photo, start]);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
      if (!shortChecked.current && el.clientHeight) {
        shortChecked.current = true;
        if (el.clientHeight < 340) setTip(false);
      }
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  const draw = () => {
    const c = canvas.current;
    if (!c || !size || !photo) return;
    const dpr = window.devicePixelRatio || 1;
    const W = size.w, H = size.h;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const pad = 18; // room for the corner handles at the photo's edges
    const s = Math.min((W - pad * 2) / photo.width, (H - pad * 2) / photo.height);
    const w = photo.width * s, h = photo.height * s;
    const ox = (W - w) / 2, oy = (H - h) / 2;
    view.current = { s, ox, oy, w, h };
    ctx.drawImage(photo, ox, oy, w, h);
    const pts = corners.map(([x, y]) => [ox + x * s, oy + y * s]);

    // darken everything outside the card
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.moveTo(...pts[0]);
    pts.slice(1).forEach((p) => ctx.lineTo(...p));
    ctx.closePath();
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fill("evenodd");
    ctx.restore();

    const primary = getComputedStyle(c).getPropertyValue("--primary").trim() || "#dc2626";
    const outline = (g, width) => {
      g.beginPath();
      g.moveTo(...pts[0]);
      pts.slice(1).forEach((p) => g.lineTo(...p));
      g.closePath();
      g.lineWidth = width + 2;
      g.strokeStyle = "rgba(0,0,0,0.55)";
      g.stroke();
      g.lineWidth = width;
      g.strokeStyle = "#ffffff";
      g.stroke();
    };
    outline(ctx, 2);
    pts.forEach(([x, y], i) => {
      ctx.beginPath();
      ctx.arc(x, y, drag.current?.i === i ? 13 : 11, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    });
    // the middle dot, with four-way arrows: drag it to move the whole box
    const [mx, my] = [pts.reduce((a, p) => a + p[0], 0) / 4, pts.reduce((a, p) => a + p[1], 0) / 4];
    ctx.beginPath();
    ctx.arc(mx, my, drag.current?.i === "m" ? 16 : 14, 0, Math.PI * 2);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + dx * 8, my + dy * 8);
      ctx.moveTo(mx + dx * 8 - dy * 3 - dx * 3, my + dy * 8 + dx * 3 - dy * 3);
      ctx.lineTo(mx + dx * 8, my + dy * 8);
      ctx.lineTo(mx + dx * 8 + dy * 3 - dx * 3, my + dy * 8 - dx * 3 - dy * 3);
    }
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // the magnifier: the photo around the corner being dragged, away from the finger
    const d = drag.current;
    if (d && d.i !== "m") {
      const [px, py] = pts[d.i];
      // in the part of the picture on screen (the page may be scrolled), away from the finger: the other side, and
      // the bottom when the finger is in the top half of what shows
      const lx = px < W / 2 ? W - LENS - 10 : LENS + 10;
      const r = c.getBoundingClientRect();
      // what shows: the screen, cut down to any scrolling box the picture sits in (Find card's window scrolls inside)
      let viewTop = 0, viewBottom = window.visualViewport?.height ?? window.innerHeight;
      for (let el = c.parentElement; el; el = el.parentElement) {
        const oy = getComputedStyle(el).overflowY;
        if (oy === "auto" || oy === "scroll" || oy === "hidden") {
          const pr = el.getBoundingClientRect();
          viewTop = Math.max(viewTop, pr.top);
          viewBottom = Math.min(viewBottom, pr.bottom);
        }
      }
      const shown = [Math.max(0, viewTop - r.top), Math.min(H, viewBottom - r.top)];
      const top = Math.min(H - LENS - 10, shown[0] + LENS + 10), bottom = Math.max(LENS + 10, shown[1] - LENS - 10);
      const ly = shown[1] - shown[0] < LENS * 2 + 20 ? top : py < (shown[0] + shown[1]) / 2 ? bottom : top;
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, ly, LENS, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#000";
      ctx.fillRect(lx - LENS, ly - LENS, LENS * 2, LENS * 2);
      ctx.translate(lx - px * ZOOM, ly - py * ZOOM);
      ctx.scale(ZOOM, ZOOM);
      ctx.drawImage(photo, ox, oy, w, h);
      outline(ctx, 1);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(lx, ly, LENS, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      // cross hair on the corner
      ctx.beginPath();
      ctx.moveTo(lx - 10, ly);
      ctx.lineTo(lx + 10, ly);
      ctx.moveTo(lx, ly - 10);
      ctx.lineTo(lx, ly + 10);
      ctx.lineWidth = 2;
      ctx.strokeStyle = primary;
      ctx.stroke();
    }
  };

  useEffect(draw); // every render: corners, size or the drag changed

  const local = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  const down = (e) => {
    setTip(false);
    const v = view.current;
    if (!v) return;
    const [x, y] = local(e);
    // the middle dot first (it moves the whole box), then the nearest corner
    const mid = [corners.reduce((a, p) => a + p[0], 0) / 4, corners.reduce((a, p) => a + p[1], 0) / 4];
    let best = -1, bestD = HIT;
    if (Math.hypot(v.ox + mid[0] * v.s - x, v.oy + mid[1] * v.s - y) < HIT) { best = "m"; bestD = 0; }
    corners.forEach(([cx, cy], i) => {
      const dd = Math.hypot(v.ox + cx * v.s - x, v.oy + cy * v.s - y);
      if (dd < bestD) { bestD = dd; best = i; }
    });
    if (best === -1) return;
    e.preventDefault();
    canvas.current.setPointerCapture?.(e.pointerId);
    drag.current = best === "m"
      ? { i: "m", start: [(x - v.ox) / v.s, (y - v.oy) / v.s], orig: corners.map((p) => [...p]) }
      : { i: best, dx: v.ox + corners[best][0] * v.s - x, dy: v.oy + corners[best][1] * v.s - y };
    draw();
  };

  const move = (e) => {
    const d = drag.current, v = view.current;
    if (!d || !v) return;
    e.preventDefault();
    const [x, y] = local(e);
    if (d.i === "m") {
      // the whole box, kept inside the photo
      const xs = d.orig.map((p) => p[0]), ys = d.orig.map((p) => p[1]);
      const ddx = Math.min(photo.width - Math.max(...xs), Math.max(-Math.min(...xs), (x - v.ox) / v.s - d.start[0]));
      const ddy = Math.min(photo.height - Math.max(...ys), Math.max(-Math.min(...ys), (y - v.oy) / v.s - d.start[1]));
      setCorners(d.orig.map(([px, py]) => [px + ddx, py + ddy]));
      setMoved(true);
      return;
    }
    const px = Math.min(photo.width, Math.max(0, (x + d.dx - v.ox) / v.s));
    const py = Math.min(photo.height, Math.max(0, (y + d.dy - v.oy) / v.s));
    setCorners((c) => c.map((p, i) => (i === d.i ? [px, py] : p)));
    setMoved(true);
  };

  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    draw();
  };

  const small = "h-10 min-w-0 px-1 font-bold text-primary hover:text-primary";
  return (
    // V 1.12.3: fills the space it is given like the camera screen: the photo grows or shrinks, and the buttons stay
    // pinned at the bottom (Scan big; Camera, Results or Choose another, and Add box in one row under it)
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-fit>
      <div ref={box} className="relative min-h-52 w-full flex-1 overflow-hidden rounded-xl bg-black">
        <canvas
          ref={canvas}
          className="absolute inset-0 h-full w-full touch-none select-none"
          role="img"
          aria-label="Your photo with the card's outline. Drag the four corners onto the card's corners."
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
        {unsure && <TipsTag open={tip} onToggle={() => setTip((t) => !t)} className="absolute top-2 right-2 z-10" />}
        {unsure && tip && <TipOver when="unsure" onClose={() => setTip(false)} />}
      </div>
      <div className="min-h-11 shrink-0 text-center" role="status">
        <p className="text-sm font-bold">{unsure ? "Not sure which card this is" : "Fit the card"}</p>
        <p className="text-xs text-muted-foreground">
          {unsure
            ? "Drag the corners onto the card, then tap Scan."
            : found
              ? "Move the corners onto the card's corners if they're off, then tap Scan."
              : "Couldn't find the card's edges. Drag the middle dot onto the card, fit the corners, then tap Scan."}
        </p>
      </div>
      <div className="flex shrink-0 flex-col gap-1.5" data-fit-buttons>
        <Button type="button" className="h-14 font-bold" onClick={() => onScan(corners.map((p) => [...p]), moved)}>
          <ScanLine /> Scan
        </Button>
        <div className={cn("grid gap-1.5", onAddBox ? "grid-cols-3" : "grid-cols-2")}>
          <Button type="button" variant="outline" className={small} onClick={onCamera} aria-label="Back to the camera">
            <Camera /> Camera
          </Button>
          {unsure ? (
            <Button type="button" variant="outline" className={small} onClick={onShow} aria-label="Show results">
              <List /> Results
            </Button>
          ) : (
            <Button type="button" variant="outline" className={small} onClick={onAnother} aria-label="Choose another photo">
              <ImageUp /> Another
            </Button>
          )}
          {onAddBox && (
            <Button type="button" variant="outline" className={small} onClick={() => onAddBox(corners.map((p) => [...p]))}>
              <Plus /> Add box
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// where the corners start when no outline was found: the whole photo when it is card-shaped (a close-up of the
// card), else a card-shaped box in the middle
export function startCorners(w, h) {
  const r = w / h;
  if (r >= 0.64 && r <= 0.8) {
    const ix = w * 0.02, iy = h * 0.02;
    return [[ix, iy], [w - ix, iy], [w - ix, h - iy], [ix, h - iy]];
  }
  let ch = h * 0.8, cw = ch * (63 / 88);
  if (cw > w * 0.8) { cw = w * 0.8; ch = cw / (63 / 88); }
  const x = (w - cw) / 2, y = (h - ch) / 2;
  return [[x, y], [x + cw, y], [x + cw, y + ch], [x, y + ch]];
}
