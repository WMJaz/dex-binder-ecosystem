import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, ImageUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { cropToCanvas, getScanner, isClear, makeVoter, numberText, scannerStatus } from "./scan";
import { Binder, TabLoading } from "./LoadingScreen";
import FitCard, { startCorners } from "./FitCard";
import { order } from "./outline";
import { candidateRows, clearReport, decisionOf, newTrace, note, outlinePicture, publishReport, snapshot, step } from "./scandebug";

const CARD = 63 / 88; // a card is 63 mm wide and 88 mm tall
const MESSAGE = {
  looking: { title: () => "Align the card inside the frame", text: "Flat, with good light and no glare." },
  detected: { title: () => "Card detected", text: "Hold it steady." },
  scanning: { title: () => "Scanning…", text: "Keep still for a moment." },
  matched: { title: (name) => `Found it: ${name}`, text: "Opening the price page." },
};
const mb = (bytes) => (bytes / 1e6).toFixed(1);

// Plain words for what went wrong. The browser's own wording stays as small grey "detail".
function friendly(e, during) {
  const raw = String(e?.message || e || "");
  const detail = raw.replace(/\s+/g, " ").slice(0, 160);
  console.warn("Scanner problem:", detail); // for whoever is fixing it; not shown on screen
  if (e?.name === "QuotaExceededError" || /quota|storage|space/i.test(raw)) {
    return { text: "Your phone has no room left to keep the scanner. Free up some space, then try again.", detail };
  }
  if (during === "photo") return { text: "Sorry, that picture could not be read. Try another photo, or use the camera.", detail };
  return { text: "The scanner could not be downloaded. Check that you are online, then try again. If it keeps happening, try Wi-Fi.", detail };
}

// Checks whether the scanner is downloaded (it downloads it if not), then shows the camera.
// onResult(matches, clear, read) is called with the closest cards, best first, and the card number read from the
// card ("122/086", or "" when none could be read).
// Quality numbers for the debug report: sharpness (higher is sharper), glare (share of washed-out pixels)
const roundQuality = (q) => ({ sharp: Math.round(q.sharp), glare: Math.round(q.glare * 1000) / 1000 });

export default function Scanner({ onResult }) {
  const [phase, setPhase] = useState("checking"); // checking | downloading | starting | ready | looking | error
  const [progress, setProgress] = useState(null);
  const [updating, setUpdating] = useState(false); // only a newer card list is downloading
  const [error, setError] = useState(null); // { text, detail }
  const [cameraNote, setCameraNote] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [working, setWorking] = useState(false); // Scan or Choose a photo was pressed: both buttons wait until it is done
  const [photo, setPhoto] = useState(false); // a photo is being read: the camera is closed and a loading screen shows
  const [fit, setFit] = useState(null); // a chosen photo waiting on the Fit the card screen: { bitmap, quad, found, info, tr }
  const fitPhoto = useRef(null); // that photo, let go if the scanner closes while it waits
  useEffect(() => {
    fitPhoto.current = fit?.bitmap || null;
  }, [fit]);
  useEffect(() => () => fitPhoto.current?.close?.(), []);
  const [hint, setHint] = useState("");
  const busy = useRef(false);
  const liveFrames = useRef([]); // the debug report's log of live frames
  useEffect(() => clearReport(), []); // a new scan: the last report goes
  const [stage, setStageState] = useState("looking"); // looking | detected | scanning | matched
  const [found, setFound] = useState("");
  const stageRef = useRef("looking");
  const setStage = (next) => {
    stageRef.current = next;
    setStageState(next);
  };
  const overlay = useRef(null);
  const outline = useRef({ video: null, box: null, shown: null }); // the card's corners: in video pixels, in box pixels, as drawn
  const scanner = useRef(null);
  const video = useRef(null);
  const stream = useRef(null);
  const fileInput = useRef(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    (async () => {
      try {
        const status = await scannerStatus();
        if (!alive.current) return;
        if (!status.supported) {
          setError({ text: "This browser cannot keep the scanner on your phone. Open the site from its normal web address, or try another browser." });
          return setPhase("error");
        }
        setUpdating(Boolean(status.update));
        setPhase(status.ready ? "starting" : "downloading");
        scanner.current = await getScanner((p) => alive.current && setProgress(p));
        if (alive.current) setPhase("ready");
      } catch (e) {
        if (!alive.current) return;
        setError(friendly(e));
        setPhase("error");
      }
    })();
    return () => {
      alive.current = false;
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  // the camera starts once the scanner is ready
  useEffect(() => {
    if (phase !== "ready" || photo || fit || stream.current) return;
    if (!navigator.mediaDevices?.getUserMedia) return setCameraNote("This browser cannot open the camera here. Choose a photo instead.");
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (!alive.current) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        // keep the picture sharp on its own as the card moves (not every phone allows this)
        s.getVideoTracks()[0]?.applyConstraints?.({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
        if (video.current) {
          video.current.srcObject = s;
          video.current.play?.().catch(() => {});
        }
        setCameraOn(true);
      })
      .catch(() => alive.current && setCameraNote("The camera is not available or was not allowed. Choose a photo instead."));
  }, [phase, photo, fit]);

  // Where the video sits in its box (it fills the box, so some of it is cut off), and the card-shaped guide frame
  const geometry = () => {
    const el = video.current;
    if (!el || !el.videoWidth) return null;
    const boxW = el.clientWidth, boxH = el.clientHeight, vw = el.videoWidth, vh = el.videoHeight;
    const s = Math.max(boxW / vw, boxH / vh);
    const ox = (vw * s - boxW) / 2, oy = (vh * s - boxH) / 2;
    let gh = boxH * 0.86, gw = gh * CARD;
    if (gw > boxW * 0.9) { gw = boxW * 0.9; gh = gw / CARD; }
    const gx = (boxW - gw) / 2, gy = (boxH - gh) / 2;
    return { boxW, boxH, vw, vh, s, ox, oy, gx, gy, gw, gh, guide: [[gx, gy], [gx + gw, gy], [gx + gw, gy + gh], [gx, gy + gh]] };
  };

  // the part of the camera picture inside the guide frame (used when no card outline is found)
  const fixedCrop = () => {
    const g = geometry();
    return g && cropToCanvas(video.current, (g.gx + g.ox) / g.s, (g.gy + g.oy) / g.s, g.gw / g.s, g.gh / g.s);
  };

  // the card, cut out along its outline and straightened, or the guide frame's part when there is no outline
  const cardCrop = () => {
    const g = geometry();
    if (!g) return null;
    if (outline.current.video) {
      try { return scanner.current.straighten(video.current, g.vw, g.vh, outline.current.video); } catch { /* use the frame */ }
    }
    return fixedCrop();
  };

  // The card in video pixels: its outline if one is found, or else the guide frame
  const currentQuad = (g) => outline.current.video || g.guide.map(([x, y]) => [(x + g.ox) / g.s, (y + g.oy) / g.s]);

  // The closest cards, re-ordered by two checks: the card number read from the card, and how many details the
  // photo shares with each candidate's real picture (that needs internet). Either check is skipped if it cannot run.
  // The number and the name also bring in the cards printed with them that the picture alone missed (gold cards
  // look alike to it).
  // tr: the debug report's trace (scandebug.js), or null
  const refine = async (matches, source, sw, sh, quad, tr) => {
    const v = makeVoter();
    let extra = [];
    let names = [];
    const numberInfo = tr ? {} : undefined;
    const nameInfo = tr ? {} : undefined;
    if (!scanner.current.canRead) note(tr, "The number reader isn't available (not downloaded, or it failed to start).");
    const [text, points, extraPoints] = await Promise.all([
      scanner.current.canRead ? scanner.current.read(source, sw, sh, quad, numberInfo).catch(() => "") : "",
      scanner.current.canReadNames ? scanner.current.readName(source, sw, sh, quad, nameInfo).catch(() => "") : "",
      scanner.current.verify(source, sw, sh, quad, matches).catch(() => ({})),
    ]).then(async ([t, nameText, p]) => {
      step(tr, "number, name and details read");
      names = nameText ? scanner.current.namesIn(nameText) : [];
      window.__dexScanName = { text: nameText, names }; // for checking by hand
      if (tr) {
        tr.reads = { numberText: t, numberParts: numberInfo.parts, secondTry: Boolean(numberInfo.secondTry), numbers: scanner.current.numbers(t), nameText, names };
        tr.images.numberStrips = numberInfo.strips || [];
        tr.images.nameBand = nameInfo.band || "";
        if (scanner.current.canRead && !nameInfo.band) note(tr, "The name reader isn't ready yet (its Japanese data may still be downloading).");
      }
      if (!t && !names.length) return [t, p, {}];
      const missing = scanner.current.toBring(scanner.current.numbers(t), names).filter((key) => !matches.some((m) => m.key === key));
      if (tr) tr.brought = missing;
      extra = scanner.current.scoreLast(missing);
      const more = extra.length ? await scanner.current.verify(source, sw, sh, quad, extra).catch(() => ({})) : {};
      step(tr, "brought-in cards checked");
      return [t, p, more];
    });
    v.add([...matches, ...extra]);
    if (text) v.setNumbers(scanner.current.numbers(text));
    v.setNames(names);
    v.setPoints({ ...points, ...extraPoints });
    const list = v.verdict({ minFrames: 1 }).list;
    window.__dexScanLast = { text, list: list.map((m) => [m.key, +m.score.toFixed(3), m.points]) }; // for checking by hand
    if (tr) tr.candidates = candidateRows(v.ranking(), { byNumber: scanner.current.withNumber(scanner.current.numbers(text)), byName: tr.brought.filter((k) => !scanner.current.withNumber(scanner.current.numbers(text)).includes(k)) });
    return { list, read: numberText(text, scanner.current.numbers(text)) };
  };

  // one picture (a tap on Capture Now, or a chosen photo): its closest cards, checked as above
  // unsure (optional): called instead of onResult when the result is not sure, to offer the Fit the card screen
  const look = async (canvas, reading, tr = null, unsure = null) => {
    busy.current = true;
    setWorking(true);
    setPhase("looking");
    setStage("scanning");
    try {
      let matches = await scanner.current.identify(canvas);
      step(tr, "picture matched");
      let read = "";
      if (reading) ({ list: matches, read } = await refine(matches, reading.source, reading.sw, reading.sh, reading.quad, tr));
      if (tr) {
        if (!reading) tr.candidates = candidateRows(matches);
        tr.decision = decisionOf(matches, isClear(matches));
        publishReport(tr);
      }
      if (!alive.current) return;
      if (unsure && !isClear(matches)) {
        setPhase("ready");
        setStage("looking");
        unsure(matches, read);
      } else onResult(matches, isClear(matches), read);
    } catch (e) {
      if (!alive.current) return;
      setHint(friendly(e, "photo").text);
      setPhoto(false);
      setPhase("ready");
      setStage("looking");
    } finally {
      busy.current = false;
      if (alive.current) setWorking(false);
    }
  };

  const snap = () => {
    const canvas = cardCrop();
    const g = geometry();
    if (!canvas || !g || busy.current) return;
    const quad = currentQuad(g);
    const tr = newTrace("tap on Capture Now");
    if (tr) {
      const found = Boolean(outline.current.video);
      tr.outline = { found, size: [g.vw, g.vh], ...(found ? {} : { method: "guide frame" }) };
      tr.images.seen = outlinePicture(video.current, g.vw, g.vh, quad, found);
      tr.images.card = snapshot(canvas, 224);
      try { tr.quality = roundQuality(scanner.current.quality(canvas)); } catch { /* no quality */ }
      tr.frames = liveFrames.current.slice();
      step(tr, "picture taken");
    }
    // a still of the whole frame: read from it (the video moves on), and shown on Fit the card if the result is not sure
    const still = document.createElement("canvas");
    still.width = g.vw;
    still.height = g.vh;
    still.getContext("2d").drawImage(video.current, 0, 0, g.vw, g.vh);
    const found = Boolean(outline.current.video);
    look(canvas, { source: still, sw: g.vw, sh: g.vh, quad }, tr, (matches, read) => {
      stopCamera();
      setCameraOn(false);
      const again = newTrace("tap on Capture Now, fitted after a not-sure result");
      step(again, "not sure: Fit the card shown");
      setFit({ bitmap: still, quad, found, info: {}, tr: again, unsure: { matches, read } });
    });
  };

  // The picture on top of the camera: corner marks that sit on the card when it is found (and on the guide frame
  // when it is not), and a scan line moving up and down.
  useEffect(() => {
    if (phase !== "ready" && phase !== "looking") return;
    const canvas = overlay.current;
    if (!canvas) return;
    let frameId;
    const colour = { looking: "#ffffff", detected: "#f5c842", scanning: "#f5c842", matched: "#5dcaa5" };
    const draw = (now) => {
      frameId = requestAnimationFrame(draw);
      const box = canvas.parentElement;
      const ratio = window.devicePixelRatio || 1;
      const w = box.clientWidth, h = box.clientHeight;
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }
      const g = geometry();
      const ctx = canvas.getContext("2d");
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const goal = outline.current.box || (g ? g.guide : [[w * 0.2, h * 0.07], [w * 0.8, h * 0.07], [w * 0.8, h * 0.93], [w * 0.2, h * 0.93]]);
      const now4 = outline.current.shown;
      if (!now4) outline.current.shown = goal.map((p) => [...p]);
      else for (let i = 0; i < 4; i++) { // glide toward where the card is
        now4[i][0] += (goal[i][0] - now4[i][0]) * 0.3;
        now4[i][1] += (goal[i][1] - now4[i][1]) * 0.3;
      }
      const q = outline.current.shown;
      const st = stageRef.current;
      // darken everything outside the card
      ctx.fillStyle = "rgba(0,0,0,.4)";
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.moveTo(q[0][0], q[0][1]);
      for (let i = 3; i >= 0; i--) ctx.lineTo(q[i][0], q[i][1]);
      ctx.closePath();
      ctx.fill("evenodd");
      // corner marks
      ctx.strokeStyle = colour[st];
      ctx.lineWidth = 4;
      ctx.lineCap = ctx.lineJoin = "round";
      const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      for (let i = 0; i < 4; i++) {
        const c = q[i], a = q[(i + 3) % 4], b = q[(i + 1) % 4];
        const ka = Math.min(0.22, 26 / Math.max(1, len(c, a))), kb = Math.min(0.22, 26 / Math.max(1, len(c, b)));
        ctx.beginPath();
        ctx.moveTo(c[0] + (a[0] - c[0]) * ka * 1.6, c[1] + (a[1] - c[1]) * ka * 1.6);
        ctx.lineTo(c[0], c[1]);
        ctx.lineTo(c[0] + (b[0] - c[0]) * kb * 1.6, c[1] + (b[1] - c[1]) * kb * 1.6);
        ctx.stroke();
      }
      // the scan line, from the top edge to the bottom edge and back
      if (st !== "matched" && st !== "detected") {
        const t = (1 - Math.cos((now / 1600) * Math.PI * 2)) / 2;
        const mix = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const l = mix(q[0], q[3]), r = mix(q[1], q[2]);
        ctx.strokeStyle = "#5dcaa5";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(l[0], l[1]);
        ctx.lineTo(r[0], r[1]);
        ctx.stroke();
      }
    };
    frameId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameId);
  }, [phase, photo]);

  // Automatic scanning. About seven times a second it looks for the card's outline. A steady outline starts a
  // recognition; with no outline it falls back to the guide frame. When the same card is clearly the best match
  // twice in a row it shows "found" for a moment, then opens it. The Scan button still works if it does not catch on.
  useEffect(() => {
    if (phase !== "ready" || !cameraOn) return;
    let stop = false;
    let steady = 0;
    let missed = 0;
    let previous = null;
    let useFrame = false; // the next recognition uses the guide frame (after a straightened one was not clear)
    let timer;
    const started = Date.now();
    outline.current = { video: null, box: null, shown: outline.current.shown };
    stageRef.current = "looking";

    const voter = makeVoter();
    const tr = newTrace("live camera"); // the debug report (scandebug.js), or null
    liveFrames.current = [];
    let lastCrop = null;
    let lastStraight = false;
    let lastQuality = null;
    let brought = { byNumber: [], byName: [] };
    let include = []; // cards printed with the number read from this card: listed in every frame from then on
    let read = ""; // that number, as printed
    let checking = "idle"; // the number and detail checks: idle | running | done
    let checkStarted = 0;
    let rounds = 0;
    const sharpness = []; // recent sharpness of the card picture, to drop frames that are blurred by movement

    // a clear vote opens the card, once the checks have had their chance
    const decide = () => {
      if (stop) return;
      const v = voter.verdict();
      if (!v.clear || (checking === "running" && Date.now() - checkStarted < 4000)) return false;
      stop = true;
      setStage("matched");
      setFound(v.list[0].en || v.list[0].name);
      if (tr) {
        const g = geometry();
        const quad = g && currentQuad(g);
        tr.outline = { ...(tr.outline || {}), found: lastStraight, size: g ? [g.vw, g.vh] : null };
        if (g) tr.images.seen = outlinePicture(video.current, g.vw, g.vh, quad, lastStraight);
        if (lastCrop) tr.images.card = snapshot(lastCrop, 224);
        tr.quality = lastQuality;
        tr.candidates = candidateRows(voter.ranking(), brought);
        tr.decision = { ...decisionOf(v.list, true), frames: voter.count };
        tr.frames = liveFrames.current.slice();
        step(tr, "decided");
        publishReport(tr);
      }
      timer = setTimeout(() => alive.current && onResult(v.list, true, read), 900);
      return true;
    };

    // Two checks in the background: read the card number, and compare the closest cards' real pictures with the card
    const startChecking = (g) => {
      if (checking === "running" || rounds >= 3) return;
      const seen = new Set(voter.checked);
      const cands = voter.ranking().slice(0, 12).filter((c) => !seen.has(c.key));
      const needNumbers = !voter.hasNumbers && scanner.current.canRead && rounds === 0;
      if (!cands.length && !needNumbers) return;
      checking = "running";
      checkStarted = Date.now();
      rounds++;
      const quad = currentQuad(g);
      const numberInfo = tr ? {} : undefined;
      const nameInfo = tr ? {} : undefined;
      Promise.all([
        needNumbers
          ? Promise.all([
              scanner.current.read(video.current, g.vw, g.vh, quad, numberInfo).catch(() => ""),
              scanner.current.canReadNames ? scanner.current.readName(video.current, g.vw, g.vh, quad, nameInfo).catch(() => "") : "",
            ])
              .then(([t, nameText]) => {
                const nums = scanner.current.numbers(t);
                const names = nameText ? scanner.current.namesIn(nameText) : [];
                if (tr) {
                  tr.reads = { numberText: t, numberParts: numberInfo.parts, secondTry: Boolean(numberInfo.secondTry), numbers: nums, nameText, names };
                  tr.images.numberStrips = numberInfo.strips || [];
                  tr.images.nameBand = nameInfo.band || "";
                  step(tr, "number and name read");
                }
                voter.setNumbers(nums);
                voter.setNames(names);
                read = numberText(t, nums);
                // the cards with that number or name join the vote (gold cards look alike: the picture may have
                // missed them), and their real pictures are checked too
                include = scanner.current.toBring(nums, names);
                const byNumber = scanner.current.withNumber(nums);
                brought = { byNumber, byName: include.filter((k) => !byNumber.includes(k)) };
                if (tr) tr.brought = include.slice();
                const extra = scanner.current.scoreLast(include.filter((key) => !seen.has(key) && !cands.some((c) => c.key === key)));
                if (extra.length) voter.addTo(extra);
                return extra.length ? scanner.current.verify(video.current, g.vw, g.vh, quad, extra).then((p) => voter.setPoints(p)) : null;
              })
              .catch(() => {})
          : null,
        cands.length ? scanner.current.verify(video.current, g.vw, g.vh, quad, cands).then((p) => voter.setPoints(p)).catch(() => {}) : null,
      ]).finally(() => {
        checking = "done";
        decide();
      });
    };

    // is this frame good enough to judge? Blurred (moving) and glared frames are skipped
    // (returns "" when usable, else why not)
    const usable = (crop) => {
      try {
        const q = scanner.current.quality(crop);
        lastQuality = roundQuality(q);
        if (q.glare > 0.18) { setHint("Too much glare. Tilt the card a little."); return "skipped: glare"; }
        const best = Math.max(0, ...sharpness);
        sharpness.push(q.sharp);
        if (sharpness.length > 10) sharpness.shift();
        if (sharpness.length >= 3 && q.sharp < best * 0.5) { setHint("Hold the card steady so the picture is sharp."); return "skipped: blurred"; }
        setHint("");
      } catch { /* judge it anyway */ }
      return "";
    };
    // the debug report keeps the last 20 frames
    const logFrame = (f) => {
      if (!tr) return;
      liveFrames.current.push({ t: Math.round(performance.now() - tr.t0), ...f });
      if (liveFrames.current.length > 20) liveFrames.current.shift();
    };

    const recognise = async (crop, straightened, g) => {
      busy.current = true;
      try {
        const why = usable(crop);
        if (why) return logFrame({ outline: straightened, used: why });
        lastCrop = crop;
        lastStraight = straightened;
        const matches = await scanner.current.identify(crop, 12, include);
        if (stop) return;
        logFrame({ outline: straightened, used: "used", top: matches[0] ? `${matches[0].name} ${matches[0].setName} #${matches[0].localId} (${matches[0].score.toFixed(3)})` : "" });
        voter.add(matches);
        if (voter.count === 1) { checking = "idle"; rounds = 0; include = []; read = ""; brought = { byNumber: [], byName: [] }; if (tr) { tr.reads = {}; tr.brought = []; } } // a new card
        if (voter.count >= 3) startChecking(g);
        const done = decide();
        useFrame = straightened && !done && !voter.verdict().clear;
      } catch {
        /* this frame did not work; the next one will */
      } finally {
        busy.current = false;
      }
    };

    const tick = () => {
      if (stop) return;
      const g = geometry();
      if (g) {
        let quad = null;
        const finfo = tr ? {} : undefined;
        try { quad = scanner.current.find(video.current, g.vw, g.vh, finfo); } catch { /* no outline this time */ }
        if (quad && tr) tr.outline = { ...finfo };
        if (quad) {
          missed = 0;
          const moved = previous ? quad.reduce((m, p, i) => m + Math.hypot(p[0] - previous[i][0], p[1] - previous[i][1]), 0) / 4 / g.vw : 1;
          steady = moved < 0.025 ? steady + 1 : 0;
          previous = quad;
          outline.current.video = quad;
          outline.current.box = quad.map(([x, y]) => [x * g.s - g.ox, y * g.s - g.oy]);
        } else {
          missed++;
          if (missed >= 4) {
            steady = 0;
            previous = null;
            outline.current.video = null;
            outline.current.box = null;
          }
        }
        const next = outline.current.box ? (steady >= 3 ? "scanning" : "detected") : busy.current ? "scanning" : "looking";
        if (stageRef.current !== next && !stop) setStage(next);
        if (!busy.current && !stop) {
          if (outline.current.video && steady >= 3 && !useFrame) {
            let crop = null;
            try { crop = scanner.current.straighten(video.current, g.vw, g.vh, outline.current.video); } catch { /* try the frame */ }
            if (crop) recognise(crop, true, g);
          } else if ((!outline.current.video && missed >= 6) || useFrame) {
            const crop = fixedCrop();
            if (crop) { useFrame = false; recognise(crop, false, g); }
          }
        }
        if (Date.now() - started > 12000) setHint("Not catching it? Hold the card flat and steady, avoid glare, or tap Capture Now to see the closest cards.");
      }
      if (!stop) timer = setTimeout(tick, 140);
    };
    timer = setTimeout(tick, 800);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [phase, cameraOn]);

  // a photo from the phone's gallery or camera app: the card's outline is looked for, then the Fit the card screen
  // shows it with four corners to check or move before it is scanned
  const chosenFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || working) return;
    setWorking(true);
    setPhoto(true); // close the camera and show the loading screen while the outline is looked for
    setHint("");
    stopCamera();
    setCameraOn(false);
    try {
      const tr = newTrace("chosen photo");
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      step(tr, "photo opened");
      let quad = null;
      const info = {};
      try {
        quad = scanner.current.find(bitmap, bitmap.width, bitmap.height, info);
      } catch (e) { note(tr, `Outline search failed: ${e?.message || e}`); }
      const found = Boolean(quad);
      if (!found) quad = startCorners(bitmap.width, bitmap.height);
      step(tr, found ? "card outline found" : "no card outline: corners placed for the user to fit");
      fit?.bitmap?.close?.();
      setFit({ bitmap, quad, found, info, tr });
      setPhoto(false);
    } catch {
      setHint(friendly(null, "photo").text);
      setPhoto(false);
    } finally {
      setWorking(false);
    }
  };

  // Scan on the Fit the card screen: the card is cut out along the fitted corners
  const scanFitted = (corners, moved) => {
    const f = fit;
    if (!f || working) return;
    const { bitmap, tr, found, info } = f;
    const quad = order(corners);
    let crop;
    try {
      crop = scanner.current.straighten(bitmap, bitmap.width, bitmap.height, quad);
    } catch {
      setHint(friendly(null, "photo").text);
      return;
    }
    if (tr) {
      const r = bitmap.width / bitmap.height;
      const start = f.unsure ? "guide frame" : r >= 0.64 && r <= 0.8 ? "whole photo" : "box in the middle";
      tr.outline = { found, size: [bitmap.width, bitmap.height], ...info, ...(found ? {} : { method: `corners started on the ${start}` }), fitted: moved ? "corners moved by hand" : "corners kept as placed" };
      if (moved) tr.images.auto = outlinePicture(bitmap, bitmap.width, bitmap.height, f.quad, found);
      tr.images.seen = outlinePicture(bitmap, bitmap.width, bitmap.height, quad, true);
      tr.images.card = snapshot(crop, 224);
      try { tr.quality = roundQuality(scanner.current.quality(crop)); } catch { /* no quality */ }
      step(tr, moved ? "corners fitted by hand, card straightened" : "corners kept, card straightened");
    }
    setFit(null);
    setPhoto(true);
    // the full-size photo is let go once it has been read (a 12 MP photo holds about 48 MB)
    look(crop, { source: bitmap, sw: bitmap.width, sh: bitmap.height, quad }, tr).finally(() => bitmap.close?.());
  };

  // Show results on Fit the card after a not-sure scan: the closest cards from the first try, as before
  const showUnsure = () => {
    const f = fit;
    if (!f?.unsure) return;
    setFit(null); // the page closes the scanner to show the results (if it stays, the camera comes back)
    onResult(f.unsure.matches, false, f.unsure.read);
  };

  const backToCamera = () => {
    fit?.bitmap?.close?.();
    setFit(null);
    setHint("");
  };

  const retry = () => {
    setError(null);
    setProgress(null);
    setPhase("checking");
    alive.current = true;
    scannerStatus().then((status) => {
      setUpdating(Boolean(status.update));
      setPhase(status.ready ? "starting" : "downloading");
      return getScanner((p) => alive.current && setProgress(p));
    }).then((s) => { scanner.current = s; if (alive.current) setPhase("ready"); }).catch((e) => { if (!alive.current) return; setError(friendly(e)); setPhase("error"); });
  };

  const fileButton = (
    <>
      <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={chosenFile} />
      <Button type="button" variant="ghost" className="h-10 font-bold text-primary hover:text-primary" disabled={working} onClick={() => fileInput.current.click()}>
        <ImageUp /> Choose a photo
      </Button>
    </>
  );

  if (phase === "checking") {
    return <Notice icon={<Loader2 className="animate-spin" />} title="Checking the scanner…" />;
  }

  if (phase === "downloading") {
    const pct = progress?.total ? Math.min(100, Math.round((progress.loaded / progress.total) * 100)) : 0;
    return (
      <Notice
        icon={<Binder />}
        title={updating ? "Updating the scanner's card list" : "Downloading the scanner"}
        text={updating ? "New cards were added to the scanner. This takes a moment, then it works without internet again." : "This happens only once, and then it works without downloading again. Keep this window open, and use Wi-Fi if you can."}
      >
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
        {/* the sizes are estimates: the total grows to what has come in, so it never reads "22.7 of 21.1 MB" */}
        <p className="text-xs text-muted-foreground">{progress?.total ? `${mb(progress.loaded)} of ${mb(Math.max(progress.total, progress.loaded))} MB · ${pct}%` : "Starting the download…"}</p>
      </Notice>
    );
  }

  if (phase === "starting") {
    return <Notice icon={<CheckCircle2 className="text-green-600" />} title="Scanner already downloaded" text="Starting it…" />;
  }

  if (phase === "error") {
    return (
      <Notice icon={<Camera />} title="Something went wrong" text={error?.text}>

        <div className="flex gap-2">
          <Button type="button" className="h-11 font-bold" onClick={retry}>Try again</Button>
        </div>
      </Notice>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <CheckCircle2 className="size-4 text-green-600" /> Scanner ready ({scanner.current?.cards.toLocaleString()} cards). Works with English and Japanese cards.
      </p>
      {fit ? (
        <FitCard
          photo={fit.bitmap}
          start={fit.quad}
          found={fit.found}
          unsure={Boolean(fit.unsure)}
          onScan={scanFitted}
          onAnother={() => fileInput.current?.click()}
          onShow={showUnsure}
          onCamera={backToCamera}
        />
      ) : photo ? (
        <div className="relative h-[min(50dvh,30rem)] w-full overflow-hidden rounded-xl border">
          <TabLoading kind="card" label="Reading your photo" note="Finding the card and looking it up. This takes a few seconds." />
        </div>
      ) : (
        <>
          <div className="relative h-[min(50dvh,30rem)] w-full overflow-hidden rounded-xl bg-black">
            <video ref={video} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" />
            <canvas ref={overlay} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
            {cameraNote && <p className="absolute inset-x-3 top-3 rounded-md bg-black/70 p-2 text-center text-xs text-white">{cameraNote}</p>}
          </div>
          <div className="min-h-11 text-center" role="status">
            <p className={cn("text-sm font-bold", stage === "matched" && "text-green-600")}>{MESSAGE[stage].title(found)}</p>
            <p className="text-xs text-muted-foreground">{hint && stage !== "matched" ? hint : cameraOn ? MESSAGE[stage].text : "Fit the whole card inside the frame, flat, with light on it and no glare."}</p>
          </div>
        </>
      )}
      {fit ? (
        <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={chosenFile} />
      ) : (
        // stacked: Capture Now big (the text stays the usual size), Choose a photo as a light button under it
        <div className="flex flex-col gap-1">
          <Button type="button" className="h-[60px] font-bold" disabled={working || !cameraOn} onClick={snap}>
            <Camera /> Capture Now
          </Button>
          {fileButton}
        </div>
      )}
    </div>
  );
}

function Notice({ icon, title, text, children }) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-3 rounded-xl border bg-card p-5 text-center" role="status">
      <span className="[&>svg]:size-8">{icon}</span>
      <h3 className="font-extrabold">{title}</h3>
      {text && <p className="text-sm text-muted-foreground">{text}</p>}
      {children}
    </div>
  );
}
