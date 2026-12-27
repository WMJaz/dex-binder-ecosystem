// Scanner debug mode: a report of what the scanner did with each scan (live camera, a tap on Capture Now, or a chosen
// photo): the outline it found, the crops it used, what it read, every candidate with how its score was made, the
// picture's quality, the live frames and the time each step took. Turned on and off by tapping the version in the side
// menu five times. "Share report" saves it all as one web page, pictures included.
import { useSyncExternalStore } from "react";

const FLAG = "dexScanDebug";
let on = (() => {
  try {
    return localStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
})();
// The last scan's reports: one, or one per photo when several photos were chosen at once (traces with the same group,
// in photo order: trace.part). at: the one shown.
let state = { list: [], at: 0 };
const listeners = new Set();
const notify = () => listeners.forEach((f) => f());
const subscribe = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

export function setScanDebug(value) {
  on = Boolean(value);
  try {
    if (on) localStorage.setItem(FLAG, "1");
    else localStorage.removeItem(FLAG);
  } catch {
    /* for this visit only */
  }
  if (!on) state = { list: [], at: 0 };
  notify();
}
export const useScanDebug = () => useSyncExternalStore(subscribe, () => on);

// Debug mode's own switches (the Debug mode window), each kept in the browser; they only count while debug mode is on.
// report: the scanner report shows (on unless turned off); shiny: the Dark mode switch is always shiny.
const SETTINGS = { report: ["dexDebugReport", true], shiny: ["dexDebugShiny", false] };
const settings = Object.fromEntries(
  Object.entries(SETTINGS).map(([k, [key, dflt]]) => {
    try {
      const v = localStorage.getItem(key);
      return [k, v === null ? dflt : v === "1"];
    } catch {
      return [k, dflt];
    }
  }),
);
export function setDebugSetting(name, value) {
  settings[name] = Boolean(value);
  try {
    localStorage.setItem(SETTINGS[name][0], value ? "1" : "0");
  } catch {
    /* for this visit only */
  }
  if (name === "report" && !value) state = { list: [], at: 0 };
  notify();
}
export const useDebugSetting = (name) => useSyncExternalStore(subscribe, () => settings[name]);
const reporting = () => on && settings.report;
// the scanner report shows: debug mode on and its Scanner report switch on
export const useScanReportOn = () => useSyncExternalStore(subscribe, reporting);
// the Dark mode switch is always shiny: debug mode on and its Always shiny switch on
export const useAlwaysShiny = () => useSyncExternalStore(subscribe, () => on && settings.shiny);
export const useScanReports = () => useSyncExternalStore(subscribe, () => state);
export function publishReport(trace) {
  if (!reporting() || !trace) return;
  trace.total = Math.round(performance.now() - trace.t0);
  const t = { ...trace };
  const same = t.group && state.list[0]?.group === t.group;
  const list = same ? state.list.filter((x) => x.part !== t.part).concat(t).sort((a, b) => a.part - b.part) : [t];
  state = { list, at: list.indexOf(t) };
  notify();
}
// shows another photo's report (several photos chosen at once)
export function showReport(at) {
  if (at < 0 || at >= state.list.length || at === state.at) return;
  state = { ...state, at };
  notify();
}
// for automated tests: show a made-up report (it only shows when debug mode is on)
if (typeof window !== "undefined") window.__dexScanDebugPublish = (t) => publishReport({ ...newTrace("test"), ...t });

export function clearReport() {
  state = { list: [], at: 0 };
  notify();
}

// A new trace for one scan; null when the report is off (every helper below accepts null and then does nothing)
export function newTrace(kind) {
  if (!reporting()) return null;
  return { kind, at: new Date().toISOString(), t0: performance.now(), steps: [], images: {}, outline: null, quality: null, reads: {}, brought: [], candidates: [], decision: null, frames: [], notes: [] };
}
export const step = (tr, name) => tr && tr.steps.push([name, Math.round(performance.now() - tr.t0)]);
export const note = (tr, text) => tr && tr.notes.push(text);

// A canvas (or bitmap) as a small JPEG for the report
export function snapshot(source, maxW = 360) {
  try {
    const w0 = source.width, h0 = source.height;
    const k = Math.min(1, maxW / w0);
    const c = document.createElement("canvas");
    c.width = Math.round(w0 * k);
    c.height = Math.round(h0 * k);
    c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.8);
  } catch {
    return "";
  }
}

// The whole picture with the shape the scanner used drawn on it: red when it found the card, amber dashes when it fell
// back to the middle of the picture (or the guide frame)
export function outlinePicture(source, sw, sh, quad, found) {
  try {
    const k = Math.min(1, 360 / sw);
    const c = document.createElement("canvas");
    c.width = Math.round(sw * k);
    c.height = Math.round(sh * k);
    const ctx = c.getContext("2d");
    ctx.drawImage(source, 0, 0, sw, sh, 0, 0, c.width, c.height);
    if (quad) {
      ctx.strokeStyle = found ? "#e11d48" : "#f59e0b";
      ctx.lineWidth = 3;
      ctx.setLineDash(found ? [] : [8, 6]);
      ctx.beginPath();
      quad.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)));
      ctx.closePath();
      ctx.stroke();
    }
    return c.toDataURL("image/jpeg", 0.8);
  } catch {
    return "";
  }
}

// Several cards: the picture with every box drawn and numbered (green sure, amber not sure, blue not read yet)
export function manyPicture(source, sw, sh, boxes) {
  try {
    const k = Math.min(1, 480 / sw);
    const c = document.createElement("canvas");
    c.width = Math.round(sw * k);
    c.height = Math.round(sh * k);
    const ctx = c.getContext("2d");
    ctx.drawImage(source, 0, 0, sw, sh, 0, 0, c.width, c.height);
    boxes.forEach((b, n) => {
      const col = b.st === "sure" ? "#639922" : b.st === "unsure" ? "#BA7517" : "#378ADD";
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      b.quad.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)));
      ctx.closePath();
      ctx.stroke();
      const [x, y] = [b.quad[0][0] * k + 11, b.quad[0][1] * k + 11];
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(n + 1), x, y + 1);
    });
    return c.toDataURL("image/jpeg", 0.8);
  } catch {
    return "";
  }
}

// Candidates for the report: each with where it came from and how its score was made
export function candidateRows(list, { picked = [], byNumber = [], byName = [] } = {}) {
  const r = (v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v);
  return list.slice(0, 15).map((m) => ({
    key: m.key,
    name: m.en && m.en !== m.name ? `${m.name} (${m.en})` : m.name,
    set: `${m.setName || ""}${m.abbr ? ` (${m.abbr})` : ""}`,
    number: `${m.localId}${m.total ? `/${m.total}` : ""}`,
    from: [!m.extra || picked.includes(m.key) ? "picture" : "", byNumber.includes(m.key) ? "number" : "", byName.includes(m.key) ? "name" : ""].filter(Boolean),
    pic: r(m.parts?.pic ?? m.score),
    num: r(m.parts?.num ?? 0),
    nameBoost: r(m.parts?.name ?? 0),
    det: r(m.parts?.det ?? 0),
    points: m.points,
    total: r(m.score),
  }));
}

// The decision, in words: "clear (lead 0.28, needs 0.06)"
export function decisionOf(list, clear) {
  if (!list.length) return { clear: false, text: "no candidates" };
  const lead = list.length > 1 ? list[0].score - list[1].score : 1;
  const need = list[0].points !== undefined ? 0.06 : 0.04;
  return { clear, lead: Math.round(lead * 1000) / 1000, need, text: `${clear ? "clear" : "not sure"} (lead ${lead.toFixed(3)}, needs ${need})` };
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// The report as one web page: easy to open on a phone, and every number in it can be read back exactly (the data is
// also in it as JSON)
const img = (src, alt, w = 220) => (src ? `<img src="${src}" alt="${esc(alt)}" style="max-width:${w}px;width:100%;border:1px solid #ddd;border-radius:6px">` : "<i>none</i>");

// one card's sections: what it saw, the crops, what it read, the candidates and the picture's quality
function cardSections(tr) {
  const o = tr.outline || {};
  const reads = tr.reads || {};
  const rows = (tr.candidates || [])
    .map((c) => `<tr><td>${esc(c.name)}<br><small>${esc(c.set)} · #${esc(c.number)} · ${esc(c.from.join(", "))}</small></td><td>${c.pic}</td><td>${c.num ? `+${c.num}` : "—"}</td><td>${c.nameBoost ? `+${c.nameBoost}` : "—"}</td><td>${c.det ? `+${c.det}` : "—"}${c.points !== undefined ? `<br><small>${c.points} pts</small>` : ""}</td><td><b>${c.total}</b></td></tr>`)
    .join("");
  const images = tr.images || {};
  return `<h2>1 · What it saw</h2><div class="row">${img(images.seen, "the picture with the outline", 300)}${images.auto ? img(images.auto, "the corners before they were moved", 300) : ""}<div>Outline: <b>${o.found ? "found" : "not found"}</b>${o.method ? ` (${esc(o.method)})` : ""}<br>${o.fitted ? `Fit the card: ${esc(o.fitted)}<br>` : ""}Shape ${o.ratio ? o.ratio.toFixed(3) : "—"} (a card is 0.716)<br>${o.share ? `${Math.round(o.share * 100)}% of the picture` : ""}<br>Shapes that passed: ${o.shapes ?? "—"}<br>Picture ${o.size ? o.size.join(" × ") : "—"}</div></div>
<h2>2 · Crops it used</h2><div class="row">${img(images.card, "the card", 160)}<div>${img(images.nameBand, "name band", 320)}<br>${(images.numberStrips || []).map((x) => img(x, "number strip", 320)).join("<br>")}</div></div>
<h2>3 · What it read</h2><pre>name read: ${esc(JSON.stringify(reads.nameText ?? null))}
→ ${esc((reads.names || []).map((n) => `${n.core} ${Math.round(n.sim * 100)}%`).join(", ") || "no name")}
number read: ${esc(JSON.stringify(reads.numberText ?? null))}${reads.secondTry ? (reads.thirdTry ? " (read three times: local contrast, then black and white)" : " (read twice: second try with local contrast)") : ""}
→ ${esc(JSON.stringify(reads.numbers ?? null))}
cards brought in by number or name: ${esc((tr.brought || []).join(", ") || "none")}</pre>
<h2>4 · Candidates</h2><table><tr><th>Card</th><th>Picture</th><th>Number</th><th>Name</th><th>Details</th><th>Total</th></tr>${rows}</table>
<p>Decision: <b>${esc(tr.decision?.text || "—")}</b>${tr.why ? ` · ${esc(tr.why)}` : ""}</p>
<h2>5 · Picture quality</h2><pre>${esc(JSON.stringify(tr.quality))}</pre>`;
}

const STATUS = { sure: "Sure", unsure: "Not sure", new: "Not read yet" };

// The report as one web page: easy to open on a phone, and every number in it can be read back exactly (the data is
// also in it as JSON). Several cards: the picture with every box, then each card's sections, not-sure cards open.
export function reportPage(tr, version) {
  const strip = (t) => ({ ...t, images: Object.keys(t.images || {}) });
  const json = JSON.stringify({ ...strip(tr), boxes: tr.boxes?.map(strip) }, null, 1);
  const body = tr.boxes
    ? `<h2>The picture with every box</h2>${img(tr.images.seen, "the picture with every box", 480)}<p>${esc(tr.summary || "")}</p>
${tr.boxes.map((b, i) => `<details ${b.status === "sure" ? "" : "open"} style="border:1px solid #ddd;border-radius:8px;padding:6px 10px;margin:8px 0"><summary style="font-weight:600">Card ${i + 1} · ${esc(b.title || "")} · ${esc(STATUS[b.status] || b.status)}<br><small style="font-weight:400">Box: ${esc(b.origin || "")}</small></summary>${cardSections(b)}</details>`).join("")}`
    : cardSections(tr);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Scan report ${esc(tr.at)}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:16px;color:#222}h2{font-size:15px;margin:18px 0 6px}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border-bottom:1px solid #eee;padding:4px;text-align:left;vertical-align:top}code,pre{background:#f5f5f5;border-radius:4px;padding:2px 4px;white-space:pre-wrap;word-break:break-word}.row{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start}</style></head><body>
<h1 style="font-size:18px">Dex-Binder scan report</h1>
<p>${esc(tr.kind)} · ${esc(tr.at)} · V ${esc(version)} · ${tr.total ?? "?"} ms · ${esc(navigator.userAgent)}</p>
${body}
${tr.frames.length ? `<h2>Live frames (last ${tr.frames.length})</h2><table><tr><th>ms</th><th>Outline</th><th>Used</th><th>Top match</th></tr>${tr.frames.map((f) => `<tr><td>${f.t}</td><td>${f.outline ? "yes" : "no"}</td><td>${esc(f.used)}</td><td>${esc(f.top || "")}</td></tr>`).join("")}</table>` : ""}
<h2>Steps (ms from start)</h2><pre>${esc(tr.steps.map(([n, t]) => `${t} ms  ${n}`).join("\n"))}${tr.notes.length ? `\n\nNotes:\n${esc(tr.notes.join("\n"))}` : ""}</pre>
<h2>Data</h2><pre>${esc(json)}</pre>
<script type="application/json" id="scan-data">${json.replace(/</g, "\\u003c")}</script></body></html>`;
}

// Saves the report: the phone's share sheet when it can share files, otherwise a download
export async function shareReport(tr, version) {
  const stamp = tr.at.replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
  const file = new File([reportPage(tr, version)], `scan-report-${stamp}.html`, { type: "text/html" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "Dex-Binder scan report" });
      return "shared";
    }
  } catch (e) {
    if (e?.name === "AbortError") return "cancelled";
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return "downloaded";
}
