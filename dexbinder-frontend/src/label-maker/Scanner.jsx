import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Download, ImageUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cropToCanvas, getScanner, isClear, scannerStatus } from "./scan";

const CARD = 63 / 88; // a card is 63 mm wide and 88 mm tall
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
// onResult(matches, clear) is called with the closest cards, best first.
export default function Scanner({ onResult }) {
  const [phase, setPhase] = useState("checking"); // checking | downloading | starting | ready | looking | error
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null); // { text, detail }
  const [cameraNote, setCameraNote] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [hint, setHint] = useState("");
  const busy = useRef(false);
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
    if (phase !== "ready" || stream.current) return;
    if (!navigator.mediaDevices?.getUserMedia) return setCameraNote("This browser cannot open the camera here. Choose a photo instead.");
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (!alive.current) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        if (video.current) {
          video.current.srcObject = s;
          video.current.play?.().catch(() => {});
        }
        setCameraOn(true);
      })
      .catch(() => alive.current && setCameraNote("The camera is not available or was not allowed. Choose a photo instead."));
  }, [phase]);

  const look = async (canvas) => {
    busy.current = true;
    setPhase("looking");
    try {
      const matches = await scanner.current.identify(canvas);
      if (alive.current) onResult(matches, isClear(matches));
    } catch (e) {
      if (!alive.current) return;
      setHint(friendly(e, "photo").text);
      setPhase("ready");
    } finally {
      busy.current = false;
    }
  };

  // the camera picture, cut to the card-shaped frame on screen
  const frame = () => {
    const el = video.current;
    if (!el || !el.videoWidth) return null;
    const boxW = el.clientWidth, boxH = el.clientHeight, vw = el.videoWidth, vh = el.videoHeight;
    const s = Math.max(boxW / vw, boxH / vh); // the video fills its box, so some of it is cut off
    const ox = (vw * s - boxW) / 2, oy = (vh * s - boxH) / 2;
    let gh = boxH * 0.88, gw = gh * CARD;
    if (gw > boxW * 0.92) { gw = boxW * 0.92; gh = gw / CARD; }
    return cropToCanvas(el, ((boxW - gw) / 2 + ox) / s, ((boxH - gh) / 2 + oy) / s, gw / s, gh / s);
  };

  const snap = () => {
    const canvas = frame();
    if (canvas && !busy.current) look(canvas);
  };

  // Automatic scanning: look at the camera about once a second. When the same card is clearly the best
  // match twice in a row, show it. The Scan button still works if it does not catch on.
  useEffect(() => {
    if (phase !== "ready" || !cameraOn) return;
    let stop = false;
    let last = "";
    const started = Date.now();
    const tick = async () => {
      if (stop) return;
      let next = 1000;
      const canvas = !busy.current && frame();
      if (canvas) {
        busy.current = true;
        const t0 = Date.now();
        try {
          const matches = await scanner.current.identify(canvas);
          if (stop) return;
          const key = isClear(matches) ? matches[0].key : "";
          if (key && key === last) return onResult(matches, true);
          last = key;
        } catch {
          last = "";
        } finally {
          busy.current = false;
        }
        next = Math.max(150, 700 - (Date.now() - t0));
        if (Date.now() - started > 12000) setHint("Not catching it? Hold the card flat and steady, avoid glare, or tap Scan to see the closest cards.");
      }
      if (!stop) setTimeout(tick, next);
    };
    const first = setTimeout(tick, 800);
    return () => {
      stop = true;
      clearTimeout(first);
    };
  }, [phase, cameraOn]);

  // a photo from the phone's gallery or camera app: the card is taken from the middle of it
  const chosenFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      let sh = bitmap.height * 0.92, sw = sh * CARD;
      if (sw > bitmap.width * 0.96) { sw = bitmap.width * 0.96; sh = sw / CARD; }
      look(cropToCanvas(bitmap, (bitmap.width - sw) / 2, (bitmap.height - sh) / 2, sw, sh));
    } catch {
      setHint(friendly(null, "photo").text);
    }
  };

  const retry = () => {
    setError(null);
    setProgress(null);
    setPhase("checking");
    alive.current = true;
    scannerStatus().then((status) => {
      setPhase(status.ready ? "starting" : "downloading");
      return getScanner((p) => alive.current && setProgress(p));
    }).then((s) => { scanner.current = s; if (alive.current) setPhase("ready"); }).catch((e) => { if (!alive.current) return; setError(friendly(e)); setPhase("error"); });
  };

  const fileButton = (
    <>
      <input ref={fileInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={chosenFile} />
      <Button type="button" variant="secondary" className="h-12 font-bold" onClick={() => fileInput.current.click()}>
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
      <Notice icon={<Download />} title="Scanner not downloaded yet" text="Downloading it now. This happens only once, and then it works without downloading again. Keep this window open, and use Wi-Fi if you can.">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs text-muted-foreground">{progress?.total ? `${mb(progress.loaded)} of ${mb(progress.total)} MB · ${pct}%` : "Starting the download…"}</p>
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
      <div className="relative h-[min(58dvh,34rem)] w-full overflow-hidden rounded-xl bg-black">
        <video ref={video} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {/* the card-shaped frame: everything outside it is dimmed */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="aspect-[63/88] h-[88%] max-w-[92%] rounded-lg border-2 border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,.5)]" />
        </div>
        {phase === "looking" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-white">
            <Loader2 className="size-8 animate-spin" />
            <span className="text-sm font-semibold">Looking for your card…</span>
          </div>
        )}
        {cameraNote && <p className="absolute inset-x-3 top-3 rounded-md bg-black/70 p-2 text-center text-xs text-white">{cameraNote}</p>}
      </div>
      <p className="text-center text-xs text-muted-foreground" role="status">
        {hint || (cameraOn ? "Fit the whole card inside the frame. It scans by itself, or tap Scan." : "Fit the whole card inside the frame, flat, with light on it and no glare.")}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" className="h-12 font-bold" disabled={phase === "looking" || !cameraOn} onClick={snap}>
          <Camera /> Scan
        </Button>
        {fileButton}
      </div>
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
