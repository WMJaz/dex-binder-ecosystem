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

// A tab's own loading screen (PriceCharting, TCGplayer, Cardmarket, Find card's preview): a moving skeleton of the
// page that is coming, under a dark see-through layer (like the photo viewer), with the binder animation and
// "Fetching data…" on top. It covers its box. kind: "page" (a web page: PriceCharting) or "prices" (TCGplayer, Cardmarket).
const Bar = ({ className }) => <div className={`dex-shimmer rounded-md ${className}`} />;
function PageBones() {
  return (
    <div className="space-y-3 p-4">
      <Bar className="h-8 w-40" />
      <Bar className="h-10 w-full" />
      <Bar className="h-5 w-2/3" />
      <div className="flex gap-4">
        <Bar className="aspect-[63/88] w-32 shrink-0" />
        <div className="flex-1 space-y-3">
          <Bar className="h-8 w-full max-w-56" />
          <Bar className="h-8 w-full max-w-44" />
          <Bar className="h-8 w-full max-w-32" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3, 4, 5, 6].map((n) => <Bar key={n} className="h-14" />)}
      </div>
    </div>
  );
}
function PriceBones() {
  return (
    <div className="mx-auto max-w-md space-y-4 p-4 sm:max-w-none sm:px-6">
      <div className="flex justify-between gap-4">
        <Bar className="h-6 w-32" />
        <Bar className="h-4 w-36" />
      </div>
      <div className="space-y-2">
        <Bar className="h-4 w-28" />
        <Bar className="h-9 w-44" />
        <Bar className="h-3 w-52" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3].map((n) => <Bar key={n} className="h-14" />)}
      </div>
      <Bar className="h-3 w-56" />
      <Bar className="h-11 w-full" />
    </div>
  );
}
// Where to find: the booster pack box, then a group of product rows, and the footer bar
function WhereBones() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 p-4">
        <Bar className="h-3 w-24" />
        <div className="flex items-center gap-3 rounded-lg border p-3">
          <Bar className="h-10 w-16 shrink-0" />
          <div className="flex-1 space-y-2">
            <Bar className="h-4 w-44" />
            <Bar className="h-4 w-32" />
            <Bar className="h-3 w-full max-w-60" />
          </div>
        </div>
        <Bar className="h-3 w-36" />
        <div className="divide-y rounded-lg border">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex items-center gap-3 p-3">
              <Bar className="size-9 shrink-0" />
              <div className="flex-1 space-y-2">
                <Bar className="h-4 w-full max-w-52" />
                <Bar className="h-3 w-28" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex min-h-10 items-center justify-between gap-3 border-t px-4">
        <Bar className="h-3 w-40" />
        <Bar className="h-4 w-28" />
      </div>
    </div>
  );
}
// Debug mode's Updates card: a row per item (name, how it updates, a status badge and a date)
function UpdatesBones() {
  return (
    <div className="space-y-0 px-3 pt-9">
      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
        <div key={n} className="flex items-start gap-2 border-t py-2 first:border-t-0">
          <div className="flex-1 space-y-1.5">
            <Bar className="h-3.5 w-28" />
            <Bar className="h-3 w-40" />
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <Bar className="h-4 w-16 rounded-full" />
            <Bar className="h-3 w-10" />
          </div>
        </div>
      ))}
    </div>
  );
}
// A card being read (Scan): a card-shaped bar with a few lines under it
function CardBones() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-4">
      <Bar className="aspect-[63/88] h-3/5 max-h-80" />
      <Bar className="h-4 w-40" />
      <Bar className="h-3 w-28" />
    </div>
  );
}
// kind: "page", "prices", "where", "updates" or "card". label: the words under the binder. note: a smaller line under them.
export function TabLoading({ kind = "page", label = "Fetching data", note }) {
  return (
    <div role="status" aria-label={`${label}…`} className="absolute inset-0 z-10 overflow-hidden bg-card">
      {kind === "prices" ? <PriceBones /> : kind === "where" ? <WhereBones /> : kind === "updates" ? <UpdatesBones /> : kind === "card" ? <CardBones /> : <PageBones />}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/60 px-6 text-center">
        <Binder />
        <div className="space-y-1" aria-hidden="true">
          <p className="dex-dots text-sm font-bold text-white">{label}</p>
          {note && <p className="text-xs text-white/80">{note}</p>}
        </div>
      </div>
    </div>
  );
}
