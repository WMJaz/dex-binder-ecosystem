import { useEffect, useState } from "react";
import "./loading.css";

// The loading screen: the red binder opening and closing in a loop, over the page dimmed like the lightbox.
//   <LoadingScreen show={busy} message="Loading your collection…" />
// delay: it only appears if the work takes longer than this (ms), so quick work never flashes it.
// While it shows, the page behind can't be tapped. It fades in and out.
// Used for: restoring a backup. The opening screen is the same drawing, in index.html.

// The opening screen (in index.html) fades out once the app is on screen. It stays at least 0.7 s from the
// start, so a fast open doesn't just flash it.
export function hideSplash() {
  const el = document.getElementById("splash");
  if (!el || el.dataset.hiding) return;
  el.dataset.hiding = "1";
  setTimeout(() => {
    el.classList.remove("on");
    setTimeout(() => el.remove(), 250);
  }, Math.max(0, 700 - performance.now()));
}

const pocketPage = (holo) => Array.from({ length: 9 }, (_, i) => <span key={i} className={i === holo ? "h" : undefined} />);
const holes = (
  <>
    <i style={{ top: 24 }} />
    <i style={{ top: 78 }} />
    <i style={{ top: 132 }} />
  </>
);
const Leaf = ({ className, front, back }) => (
  <div className={`leaf ${className}`}>
    <div className="face pk">
      {holes}
      {pocketPage(front)}
    </div>
    <div className="face pk back">{pocketPage(back)}</div>
  </div>
);

export function Binder() {
  return (
    <div className="dex-anim" aria-hidden="true">
      <div className="wrap">
        <div className="book">
          <div className="face pk">
            {holes}
            {pocketPage(4)}
          </div>
          <Leaf className="p3" front={1} back={6} />
          <Leaf className="p2" front={8} back={0} />
          <Leaf className="p1" front={0} back={2} />
          <div className="leaf cover">
            <div className="face">
              <svg viewBox="0 0 120 164" width="120" height="164">
                <rect x="2" y="2" width="116" height="160" rx="10" fill="#A32D2D" stroke="#FCEBEB" strokeWidth="4" />
                <rect x="-4" y="30" width="18" height="8" rx="4" fill="#FAC775" />
                <rect x="-4" y="78" width="18" height="8" rx="4" fill="#FAC775" />
                <rect x="-4" y="126" width="18" height="8" rx="4" fill="#FAC775" />
                <circle cx="30" cy="24" r="8" fill="#85B7EB" stroke="#FFFFFF" strokeWidth="3" />
                <circle cx="47" cy="24" r="4" fill="#FAC775" />
                <circle cx="59" cy="24" r="4" fill="#FFFFFF" />
                <circle cx="62" cy="84" r="30" fill="#FAC775" />
                <circle cx="62" cy="84" r="21" fill="#A32D2D" />
                <rect x="52" y="69" width="20" height="29" rx="3" fill="#FFFFFF" />
                <rect x="55" y="72" width="14" height="12" rx="1.5" fill="#EF9F27" />
                <rect x="34" y="134" width="56" height="7" rx="3.5" fill="#FAC775" />
              </svg>
            </div>
            <div className="face inside back" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoadingScreen({ show, message = "Loading…", delay = 300 }) {
  const [mounted, setMounted] = useState(false); // in the page
  const [on, setOn] = useState(false); // faded in
  useEffect(() => {
    if (show) {
      const t = setTimeout(() => {
        setMounted(true);
        requestAnimationFrame(() => setOn(true));
      }, delay);
      return () => clearTimeout(t);
    }
    setOn(false);
    const t = setTimeout(() => setMounted(false), 200); // after the fade-out
    return () => clearTimeout(t);
  }, [show, delay]);
  if (!mounted) return null;
  return (
    <div className={`dex-loading${on ? " on" : ""}`} role="status" aria-live="polite" aria-label={message}>
      <Binder />
      <p className="name">Dex-Binder</p>
      <p className="msg">{message}</p>
    </div>
  );
}

// A tab's own loading screen (PriceCharting, TCGplayer, Cardmarket, Find card's preview): the binder animation
// with "Fetching data…" under it. overlay: covers its box (over a page that is still loading) instead of taking room.
export function TabLoading({ overlay = false, label = "Fetching data…" }) {
  return (
    <div
      role="status"
      aria-label={label}
      className={overlay ? "absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-card" : "flex min-h-72 flex-col items-center justify-center gap-4 py-6"}
    >
      <Binder />
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
    </div>
  );
}
