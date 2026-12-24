import { useEffect, useRef, useState } from "react";
import { Check, LayoutGrid, Plus, ScanLine, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { ScanTip } from "./ScanTip";
import { order, overlapping } from "./outline";

// "Check the cards": several cards in one picture (a chosen photo, or the camera's picture after Capture Now), a box on
// each. Every box is read on its own. While any box is not sure, every box shows its four corner dots (drag to fit
// the card's corners) and a middle dot (drag to move the whole box); Scan all reads every box again. Add box puts a
// new box beside the others for a card that was missed. Boxes can be ticked (tap a box or its row): the ones moved,
// added or not sure are ticked for you after each reading; Scan N selected then reads only those (Scan all when none
// is ticked), and Remove takes away the ticked ones. View results (the big button,
// always there) sends every box's cards to the page, sure or not: there each is checked and added on its own, and a
// card that is not sure offers its closest matches. A box moved and not read yet is read first.
//
// photo: an ImageBitmap or canvas. start: the boxes, [[x, y] x 4] each, in the photo's pixels, in reading order.
// known (optional): what is already known about each box ({ matches, clear, read }, or null to read it).
// read(quad) -> Promise<{ matches, clear, read }>: one box read (picture, number, name, details).
// label: "photo 1 of 2" when there are several photos. onDone(results): View results, every box sure, in box order.
// onCamera: back to the camera.
// extraBox: start with one more box beside the others, not read yet (Add box on the one-card Fit the card screen).
// origins (optional): how each start box came about, for the debug report ("found by the card finder" by default).
// onReport(boxes) (optional): after each reading, every box ({ quad, st, origin, moved, why, result }) for the report.

const HIT = 30; // how close (screen pixels) a finger must land on a dot
const LENS = 56;
const ZOOM = 2.5;
const COLOUR = { sure: "#639922", unsure: "#BA7517", new: "#378ADD", reading: "#ffffff", waiting: "#ffffff" };
const RATIO = 63 / 88;
let nextId = 1;

// a new box the size of the others (else about a fifth of the photo), beside them where there is room: right of the
// last box, left of the first, below or above it, else in the middle
function newBox(photo, quads) {
  const sizes = quads.map((q) => Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1])).sort((a, b) => a - b);
  const bw = sizes.length ? sizes[sizes.length >> 1] : Math.min(photo.width * 0.22, photo.height * 0.3 * RATIO);
  const bh = bw / RATIO;
  const at = (cx, cy) => [[cx - bw / 2, cy - bh / 2], [cx + bw / 2, cy - bh / 2], [cx + bw / 2, cy + bh / 2], [cx - bw / 2, cy + bh / 2]];
  const fits = (q) => q.every(([x, y]) => x >= 0 && y >= 0 && x <= photo.width && y <= photo.height) && !quads.some((o) => overlapping(o, q));
  const tries = [];
  const last = quads[quads.length - 1], first = quads[0];
  const gap = bw * 0.12;
  if (last) {
    const [lx, ly] = middle(last);
    tries.push(at(lx + bw + gap, ly), at(lx, ly + bh + gap));
  }
  if (first) {
    const [fx, fy] = middle(first);
    tries.push(at(fx - bw - gap, fy), at(fx, fy - bh - gap));
  }
  tries.push(at(photo.width / 2, photo.height / 2));
  const free = tries.find(fits);
  if (free) return free;
  // no free spot (big boxes): inside the photo, as far from the other boxes' middles as it can be
  const xs = [bw / 2, photo.width / 2, photo.width - bw / 2], ys = [bh / 2, photo.height / 2, photo.height - bh / 2];
  const mids = quads.map(middle);
  let best = null, bestD = -1;
  for (const cx of xs) for (const cy of ys) {
    const d = Math.min(...mids.map(([mx, my]) => Math.hypot(mx - cx, my - cy)), Infinity);
    if (d > bestD) { bestD = d; best = at(cx, cy); }
  }
  return best;
}

const middle = (q) => [q.reduce((s, p) => s + p[0], 0) / 4, q.reduce((s, p) => s + p[1], 0) / 4];
const inside = ([x, y], q) => {
  let c = false;
  for (let i = 0, j = 3; i < 4; j = i++) {
    const [xi, yi] = q[i], [xj, yj] = q[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const nameOf = (m) => (m ? (m.lang === "ja" && m.en && m.en !== m.name ? `${m.name} (${m.en})` : m.name) : "");

export default function MultiCheck({ photo, start, known = null, read, label = "", extraBox = false, origins = null, onReport, onDone, onCamera }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const [boxes, setBoxes] = useState(() => {
    const list = start.map((q, i) => {
      const k = known?.[i];
      return { id: nextId++, quad: q.map((p) => [...p]), st: k ? (k.clear ? "sure" : "unsure") : "waiting", result: k || null, why: "", origin: origins?.[i] || "found by the card finder" };
    });
    if (extraBox) list.push({ id: nextId++, quad: newBox(photo, start), st: "new", fresh: true, result: null, why: "", origin: "added by hand" });
    return list;
  });
  // the ticked boxes: those worth reading again (moved, added, not sure) start ticked
  const [ticked, setTicked] = useState(() => new Set(boxes.filter((b) => b.st === "new" || b.st === "unsure").map((b) => b.id)));
  const tick = (id, on) => setTicked((t) => {
    const n = new Set(t);
    if (on ?? !n.has(id)) n.add(id);
    else n.delete(id);
    return n;
  });
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [msg, setMsg] = useState("");
  const [size, setSize] = useState(null);
  const drag = useRef(null); // { id, h: corner 0-3 or "m", start, orig, dx, dy }
  const view = useRef(null);
  const alive = useRef(true);
  const boxesRef = useRef(boxes);
  boxesRef.current = boxes;

  const editing = !busy && boxes.some((b) => b.st !== "sure");

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  // read the boxes given (all of them for Scan all), one after another, then flag two boxes on one card.
  // Returns what was read, by box id.
  const readAll = async (ids) => {
    const got = {};
    if (!ids.length) return got;
    setBusy(true);
    setMsg("");
    setBoxes((bs) => bs.map((b) => (ids.includes(b.id) ? { ...b, st: "waiting", result: null, why: "" } : b)));
    for (const [n, id] of ids.entries()) {
      if (!alive.current) return got;
      setProgress(ids.length > 1 ? `Reading card ${n + 1} of ${ids.length}…` : "Reading the card…");
      setBoxes((bs) => bs.map((b) => (b.id === id ? { ...b, st: "reading" } : b)));
      const b = boxesRef.current.find((x) => x.id === id);
      let result = null;
      try {
        result = b ? await read(order(b.quad.map((p) => [...p])), { origin: b.origin, moved: Boolean(b.moved) }) : null;
      } catch {
        result = null;
      }
      if (!alive.current) return got;
      got[id] = result;
      setBoxes((bs) => bs.map((x) => (x.id === id ? { ...x, st: result?.clear ? "sure" : "unsure", result, why: result ? "" : "This box couldn't be read." } : x)));
    }
    // every box as it now stands (nothing can be moved while reading), two boxes on one card flagged
    const final = boxesRef.current
      .map((b) => (b.id in got ? { ...b, result: got[b.id], st: got[b.id]?.clear ? "sure" : "unsure", why: got[b.id] ? "" : "This box couldn't be read." } : b))
      .map((b, i, bs) => {
        const on = bs.findIndex((o, j) => j < i && overlapping(o.quad, b.quad));
        return on >= 0 ? { ...b, st: "unsure", why: `Sits on the same card as box ${on + 1}.` } : b;
      });
    boxesRef.current = final;
    setBoxes(final);
    // ticked from now: the boxes still not sure (and any not read), so the next scan reads just those
    setTicked(new Set(final.filter((b) => b.st !== "sure").map((b) => b.id)));
    setProgress("");
    setBusy(false);
    onReport?.(final);
    return got;
  };

  // first look: read every box not known yet
  useEffect(() => {
    readAll(boxes.filter((b) => !b.result && b.st !== "new").map((b) => b.id)); // an added box waits to be placed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (busy) return;
    const notSure = boxes.filter((b) => b.st === "unsure").length;
    const waiting = boxes.filter((b) => b.st === "new").length;
    if (!boxes.length) setMsg("No boxes. Tap Add box and drag it onto a card.");
    else if (notSure) setMsg(`${notSure} not sure (ticked): once its dots are on the card, tap Scan selected, or View results to pick it from its closest matches.`);
    else if (waiting) setMsg(`Drag ${waiting === 1 ? "the new box" : "the new boxes"} onto ${waiting === 1 ? "a card" : "the cards"} with the middle dot, fit the corners, then View results.`);
    else setMsg(`All ${boxes.length} sure.`);
  }, [busy, boxes]);

  // ---- drawing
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
    const pad = 18;
    const s = Math.min((W - pad * 2) / photo.width, (H - pad * 2) / photo.height);
    const w = photo.width * s, h = photo.height * s;
    const ox = (W - w) / 2, oy = (H - h) / 2;
    view.current = { s, ox, oy };
    ctx.drawImage(photo, ox, oy, w, h);
    const on = (q) => q.map(([x, y]) => [ox + x * s, oy + y * s]);
    const shape = (g, pts) => {
      g.beginPath();
      g.moveTo(...pts[0]);
      pts.slice(1).forEach((p) => g.lineTo(...p));
      g.closePath();
    };
    boxesRef.current.forEach((b, n) => {
      const pts = on(b.quad);
      const col = COLOUR[b.st];
      const picked = ticked.has(b.id);
      shape(ctx, pts);
      ctx.fillStyle = col + (picked ? "33" : "14");
      if (col !== "#ffffff") ctx.fill();
      ctx.lineWidth = picked ? 4 : 3;
      ctx.strokeStyle = "rgba(0,0,0,0.55)";
      ctx.stroke();
      ctx.lineWidth = picked ? 2.5 : 2;
      ctx.strokeStyle = col;
      if (b.st === "waiting" || b.st === "reading") ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      // its number
      const [bx, by] = pts[0];
      ctx.beginPath();
      ctx.arc(bx + 11, by + 11, 10, 0, Math.PI * 2);
      ctx.fillStyle = col === "#ffffff" ? "#444" : col;
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(n + 1), bx + 11, by + 11.5);
      // ticked: a red check at its top right corner
      if (picked) {
        const [tx, ty] = [pts[1][0] - 12, pts[1][1] + 12];
        ctx.beginPath();
        ctx.arc(tx, ty, 10, 0, Math.PI * 2);
        ctx.fillStyle = "#C62828";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#fff";
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx - 4.5, ty);
        ctx.lineTo(tx - 1.5, ty + 3.5);
        ctx.lineTo(tx + 4.5, ty - 3.5);
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      // its name under it once sure
      if (b.st === "sure" && b.result?.matches?.[0]) {
        const text = b.result.matches[0].en || b.result.matches[0].name;
        const [lx, ly] = [(pts[3][0] + pts[2][0]) / 2, Math.max(pts[3][1], pts[2][1]) + 4];
        ctx.font = "bold 11px system-ui, sans-serif";
        const tw = Math.min(ctx.measureText(text).width + 10, 160);
        ctx.fillStyle = "#3B6D11";
        ctx.fillRect(lx - tw / 2, ly, tw, 16);
        ctx.fillStyle = "#fff";
        ctx.textBaseline = "top";
        ctx.fillText(text, lx, ly + 2, tw - 6);
      }
      if (!editing) return;
      pts.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, drag.current?.id === b.id ? 9 : 7, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = col === "#ffffff" ? "#444" : col;
        ctx.stroke();
      });
      const [mx, my] = middle(pts);
      ctx.beginPath();
      ctx.arc(mx, my, 13, 0, Math.PI * 2);
      ctx.fillStyle = col === "#ffffff" ? "#444" : col;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      // four-way arrows: drag here to move the box
      ctx.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + dx * 7, my + dy * 7);
        ctx.moveTo(mx + dx * 7 - dy * 2.5 - dx * 2.5, my + dy * 7 + dx * 2.5 - dy * 2.5);
        ctx.lineTo(mx + dx * 7, my + dy * 7);
        ctx.lineTo(mx + dx * 7 + dy * 2.5 - dx * 2.5, my + dy * 7 - dx * 2.5 - dy * 2.5);
      }
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });

    // the magnifier while a corner is dragged
    const d = drag.current;
    const db = d && d.h !== "m" && boxesRef.current.find((b) => b.id === d.id);
    if (db) {
      const [px, py] = on(db.quad)[d.h];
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
      shape(ctx, on(db.quad));
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(lx, ly, LENS, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lx - 10, ly);
      ctx.lineTo(lx + 10, ly);
      ctx.moveTo(lx, ly - 10);
      ctx.lineTo(lx, ly + 10);
      ctx.lineWidth = 2;
      ctx.strokeStyle = COLOUR.new;
      ctx.stroke();
    }
  };
  useEffect(draw);

  // ---- touch
  const local = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const down = (e) => {
    const v = view.current;
    if (!v || busy) return;
    const [x, y] = local(e);
    const toPhoto = ([px, py]) => [(px - v.ox) / v.s, (py - v.oy) / v.s];
    let hit = null;
    if (editing) {
      // the middle dot first (it moves the box), then the corners, nearest wins
      let best = HIT;
      for (const b of boxesRef.current) {
        const pts = b.quad.map(([qx, qy]) => [v.ox + qx * v.s, v.oy + qy * v.s]);
        const [mx, my] = middle(pts);
        const dm = Math.hypot(mx - x, my - y);
        if (dm < best) { best = dm; hit = { id: b.id, h: "m" }; }
        pts.forEach(([px, py], i) => {
          const dc = Math.hypot(px - x, py - y);
          if (dc < best - 4) { best = dc; hit = { id: b.id, h: i }; }
        });
      }
    }
    if (hit) {
      e.preventDefault();
      canvas.current.setPointerCapture?.(e.pointerId);
      const b = boxesRef.current.find((q) => q.id === hit.id);
      drag.current = { ...hit, start: toPhoto([x, y]), orig: b.quad.map((p) => [...p]) };
      tick(hit.id, true); // a box being fitted is one to read again
      return;
    }
    // a tap inside a box picks it (for Remove)
    const p = toPhoto([x, y]);
    const tapped = [...boxesRef.current].reverse().find((b) => inside(p, b.quad));
    if (tapped) tick(tapped.id);
  };
  const move = (e) => {
    const d = drag.current, v = view.current;
    if (!d || !v) return;
    e.preventDefault();
    const [x, y] = local(e);
    const px = (x - v.ox) / v.s, py = (y - v.oy) / v.s;
    const W = photo.width, H = photo.height;
    const clamp = (q) => [Math.min(W, Math.max(0, q[0])), Math.min(H, Math.max(0, q[1]))];
    setBoxes((bs) =>
      bs.map((b) => {
        if (b.id !== d.id) return b;
        let quad;
        if (d.h === "m") {
          // the whole box, kept inside the photo
          let dx = px - d.start[0], dy = py - d.start[1];
          const xs = d.orig.map((q) => q[0]), ys = d.orig.map((q) => q[1]);
          dx = Math.min(W - Math.max(...xs), Math.max(-Math.min(...xs), dx));
          dy = Math.min(H - Math.max(...ys), Math.max(-Math.min(...ys), dy));
          quad = d.orig.map(([qx, qy]) => [qx + dx, qy + dy]);
        } else quad = b.quad.map((q, i) => (i === d.h ? clamp([px, py]) : q));
        return { ...b, quad, st: "new", fresh: false, moved: true, result: null, why: "" };
      }),
    );
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    draw();
  };

  // ---- buttons
  const addBox = () => {
    if (busy) return;
    const b = { id: nextId++, quad: newBox(photo, boxes.map((x) => x.quad)), st: "new", fresh: true, result: null, why: "", origin: "added by hand" };
    setBoxes((bs) => [...bs, b]);
    tick(b.id, true);
  };
  const removeBox = () => {
    if (busy) return;
    if (!ticked.size) return setMsg("Tick the boxes to remove first (tap a box or its row).");
    setBoxes((bs) => bs.filter((b) => !ticked.has(b.id)));
    setTicked(new Set());
  };
  const scanAll = () => {
    if (busy) return;
    if (!boxes.length) return setMsg("Tap Add box and drag it onto a card first.");
    // the ticked boxes only, or every box when none is ticked
    const some = boxes.filter((b) => ticked.has(b.id));
    readAll((some.length ? some : boxes).map((b) => b.id));
  };
  const viewAll = async () => {
    if (busy) return;
    if (!boxes.length) return setMsg("There are no cards to show.");
    // boxes moved or added and not read yet are read first
    const got = await readAll(boxes.filter((b) => !b.result).map((b) => b.id));
    if (!alive.current) return;
    const results = boxesRef.current.map((b) => got[b.id] ?? b.result).filter((r) => r?.matches?.length);
    if (!results.length) return setMsg("These boxes couldn't be read. Fit the dots on the cards and try again.");
    onDone(results);
  };

  const allSure = boxes.length > 0 && boxes.every((b) => b.st === "sure");
  const summary = `${boxes.length} box${boxes.length === 1 ? "" : "es"}: ${boxes.map((b, i) => `${i + 1} ${b.st === "sure" ? nameOf(b.result?.matches?.[0]) : b.st === "unsure" ? "not sure" : b.st === "new" ? "moved, not read" : "reading"}`).join(", ")}`;

  return (
    <div className="flex flex-col gap-2">
      {/* the photo's own shape (a landscape photo is not lost in a tall box), at most about half the screen high */}
      <div ref={box} className="relative max-h-[min(56dvh,32rem)] w-full overflow-hidden rounded-xl bg-black" style={{ aspectRatio: `${photo.width + 36} / ${photo.height + 36}` }}>
        <canvas
          ref={canvas}
          className="absolute inset-0 h-full w-full touch-none select-none"
          role="img"
          aria-label={`Your picture with a box on each card. ${summary}.`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
      </div>
      <div className="min-h-11 text-center">
        <p className="text-sm font-bold">
          {busy ? progress : allSure ? "Check the cards" : "Set every box, then scan"}
          {label && <span className="font-normal text-muted-foreground"> · {label}</span>}
        </p>
        <p className="text-xs text-muted-foreground" aria-live="polite" aria-atomic="true">
          {busy ? "Each card is read on its own." : editing ? "The scanner may not find each card's edges exactly. Move each box's corner dots onto its card's corners (the middle dot moves the box) to help it identify your cards. " + msg : msg}
        </p>
      </div>
      {!busy && boxes.some((b) => b.st === "unsure") && <ScanTip when="unsure" />}

      {/* the boxes, in order */}
      <ul className="divide-y rounded-lg border text-sm">
        {boxes.map((b, i) => {
          const m = b.result?.matches?.[0];
          const chip = { sure: ["Sure", "bg-green-600/15 text-green-700 dark:text-green-400"], unsure: ["Not sure", "bg-amber-500/15 text-amber-700 dark:text-amber-400"], new: ["Scan to check", "bg-blue-500/15 text-blue-700 dark:text-blue-400"], reading: ["Reading…", "bg-muted text-muted-foreground"], waiting: ["Waiting", "bg-muted text-muted-foreground"] }[b.st];
          return (
            <li key={b.id}>
              <button type="button" className={cn("flex w-full items-center gap-2 px-3 py-2 text-left", ticked.has(b.id) && "bg-muted/60")} aria-pressed={ticked.has(b.id)} onClick={() => !busy && tick(b.id)}>
                <span className={cn("grid size-5 flex-none place-items-center rounded-md border-2", ticked.has(b.id) ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/50")} aria-hidden="true">
                  {ticked.has(b.id) && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span className="grid size-6 flex-none place-items-center rounded-full text-xs font-bold text-white" style={{ background: COLOUR[b.st] === "#ffffff" ? "#666" : COLOUR[b.st] }}>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{b.st === "sure" ? nameOf(m) : b.st === "unsure" && m ? `${nameOf(m)}?` : b.st === "new" ? (b.fresh ? "New box" : "Box moved") : "Card " + (i + 1)}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {b.why || (m && (b.st === "sure" || b.st === "unsure") ? `${m.setName} #${m.localId}${b.st === "unsure" ? " · fit the dots, then scan it" : ""}` : b.st === "new" ? (b.fresh ? "Drag it onto a card (middle dot), fit the corners" : "Read on Scan or View results") : "")}
                  </span>
                </span>
                <span className={cn("flex-none rounded-md px-2 py-0.5 text-xs font-bold", chip[1])}>{chip[0]}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-1">
        {/* View results is always the big button; Scan all (read every box again) under it */}
        <Button type="button" className="h-[60px] font-bold" onClick={viewAll} disabled={busy || !boxes.length}>
          <LayoutGrid /> {busy ? progress : boxes.length === 1 ? "View result" : `View ${boxes.length} results`}
        </Button>
        <Button type="button" variant="secondary" className="h-11 font-bold" onClick={scanAll} disabled={busy}>
          <ScanLine /> {(() => {
            const k = boxes.filter((b) => ticked.has(b.id)).length;
            return k && k < boxes.length ? `Scan ${k} selected` : "Scan all";
          })()}
        </Button>
        <div className="grid grid-cols-2 gap-1">
          <Button type="button" variant="ghost" className="h-10 font-bold text-primary hover:text-primary" onClick={addBox} disabled={busy}>
            <Plus /> Add box
          </Button>
          <Button type="button" variant="ghost" className="h-10 font-bold text-primary hover:text-primary" onClick={removeBox} disabled={busy}>
            <Trash2 /> {ticked.size ? `Remove ${ticked.size}` : "Remove"}
          </Button>
        </div>
      </div>
      <button type="button" className="mx-auto text-xs font-bold text-muted-foreground underline underline-offset-2" onClick={onCamera}>
        Back to the camera
      </button>
    </div>
  );
}
