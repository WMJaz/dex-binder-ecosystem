import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { BackupMenuIcon, BinderMenuIcon, CompareMenuIcon, DeckMenuIcon, DexMenuIcon, FinderMenuIcon, NotesMenuIcon, OfflineMenuIcon, SettingsMenuIcon, SlabMenuIcon } from "./menuIcons";
import { useBackLayer } from "./back";

// The guided tour: the screen dims, one part of the app lights up with a short tip beside it.
//
// Who sees it: only a brand-new user (nothing saved in this browser yet). The welcome tour runs on the page the app
// opens on; every other page (and the inside of a set in My Dex) has its own short tour, shown the first time it opens.
// "Skip tour" or "Got it" marks that tour as seen for good. The ? in the header replays the tips for the page on screen.
//
// Saved as { welcome: 1, binder: 1, dex: 1, set: 1, finder: 1, compare: 1, labels: 1 } in this browser.
const KEY = "dexTour";
const TOURS = ["welcome", "binder", "dex", "set", "finder", "compare", "labels", "decks", "deck"];
const USED = ["slabLabels", "dexCollection", "dexView", "slabSheet"]; // anything here means the app was used before

export function loadTourSeen() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === "object" && !Array.isArray(saved)) return saved;
    if (!USED.some((k) => localStorage.getItem(k) != null)) return {}; // a brand-new user
  } catch {}
  // Someone already using the app (or a browser that can't save): no tour pops up by itself. The ? still works.
  return Object.fromEntries(TOURS.map((k) => [k, 1]));
}
export function saveTourSeen(seen) {
  try {
    localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {}
}

const NAMES = { binder: "My Binder", dex: "My Dex", decks: "Deck Builder", finder: "Advance Finder", compare: "Price Compare", labels: "Slab Label Maker" };
const PAGES = [
  [BinderMenuIcon, "My Binder", "your cards in binders"],
  [DexMenuIcon, "My Dex", "every set, and what's missing"],
  [DeckMenuIcon, "Deck Builder", "decks, and the cards you miss"],
  [FinderMenuIcon, "Advance Finder", "search any card"],
  [CompareMenuIcon, "Price Compare", "prices of up to 5 cards"],
  [SlabMenuIcon, "Slab Label Maker", "print slab labels"],
];
const OTHERS = [
  [BackupMenuIcon, "Backup", "save your cards to a file"],
  [SettingsMenuIcon, "Settings", "price pages, dark mode, currency, install"],
  [OfflineMenuIcon, "What works offline?", "a quick guide"],
  [NotesMenuIcon, "Release notes", "what each update brought"],
];

// Each page's tips. "at" is the data-tour name of the part that lights up; a part that isn't on screen is left out.
export const PAGE_TIPS = {
  binder: [
    { at: "add", title: "Add your cards", body: "Tap Find card to search for a card, or the camera to scan one. Every card goes into All collection." },
    { at: "fixed-binders", title: "Favorites and Wishlist", body: "Tap Favorite in a card's window: it shows here, and first in every binder. Cards you want go on your Wishlist, from Find card or a missing card in My Dex." },
    { at: "new-binder", title: "Make binders", body: "Keep binders for trades or sales. Choose For Sale to put a price on each card." },
  ],
  // My Binder with a binder open
  binderOpen: [
    { at: "binder-add", title: "Fill this binder", body: "The My collection button puts cards you own in this binder. Wishlist cards go in as wanted cards, greyed at the bottom, until you get them." },
    { at: "binder-prices", title: "Set prices", body: "In a For Sale binder, Set prices puts a price on each card." },
    { at: "binder-share", title: "Share it", body: "Send friends or buyers a view-only link or QR code." },
    { at: "binder-lock", title: "Lock it", body: "A locked binder can't be changed by accident. Tap it again to unlock." },
    { at: "add", title: "Add new cards", body: "Find card and the camera add new cards to your collection, and to this binder when it's one of yours." },
  ],
  dex: [
    { at: "dex-sets", title: "Your sets", body: "Every card you add shows up here under its set, grouped by era, with how many you have." },
    { at: "add", title: "Add cards here too", body: "Find card and the camera work on this page as well." },
  ],
  set: [{ at: "set-show", title: "All, Have and Missing", body: "Tap Missing to see the cards you still need. Tap any card for its details and prices." }],
  decks: [
    { at: "deck-new", title: "Make a deck", body: "Give it a name and a format, then add cards. A deck never changes your collection." },
    { at: "deck-list", title: "Your decks", body: "Each one shows how many cards it has, and how many of them you have." },
  ],
  // Deck Builder with a deck open
  deck: [
    { at: "deck-add", title: "Add cards", body: "Find card, the camera, or My collection. Cards you don't have can go in too: they show in gray." },
    { at: "deck-share", title: "Share it", body: "As a picture, a list, a link, or text for Pokémon TCG Live." },
    { at: "deck-options", title: "Deck options", body: "Rename or copy the deck, change its format, and choose how basic Energy counts." },
  ],
  finder: [
    { at: "finder-search", title: "Search every card", body: "Type a card name, then use Filters for type, HP, set, rarity and more." },
    { at: "finder-scan", title: "Scan to find", body: "Point your camera at a card to see its matches." },
    { at: "finder-offline", wait: true, title: "Use it offline", body: "Download the card list once to search without internet." },
  ],
  compare: [
    { at: "compare-find", title: "Add cards to compare", body: "Find card or Scan adds a card, and My collection adds cards you own. Up to 5 cards, and the same card can go in twice as two versions." },
    { at: "compare-list", title: "Your compare list", body: "It stays saved. Drag ⋮⋮ to change the order, tap ✕ to take a card out." },
    { at: "compare-go", title: "Compare", body: "See the cards ranked by price, from TCGplayer and Cardmarket, in your currency." },
    // the compare screen
    { at: "compare-shops", title: "Where the prices come from", body: "TCGplayer and Cardmarket rank your cards by price. PriceCharting and Collectr show each card's page there, or your own prices if you turn the page off in Settings." },
    { at: "compare-tabs", title: "Prices and pages", body: "All prices is the table with every card. PriceCharting and Collectr show one card's page there, big, or your own prices if you turn the page off in Settings." },
    { at: "compare-card", title: "A card's every price", body: "Tap a card for all its prices, View details and its PriceCharting and Collectr pages. Tap its picture to see it big." },
    { at: "compare-total", title: "Total", body: "What all the cards cost together at this shop." },
    { at: "compare-chips", title: "One card at a time", body: "Tap a card to see its page. If the page doesn't show, turn it off in Settings: you get your own prices and a link instead." },
    { at: "compare-table", title: "Every price side by side", body: "Each card is a column. In each row the lowest price is green and the highest red. Open page shows a card in the PriceCharting or Collectr tab." },
  ],
  labels: [
    { at: "label-first", title: "Your labels", body: "Each one is a label. Tap it to open it, then use Find card to fill it in for you." },
    { at: "label-views", title: "Edit and Preview", body: "Preview shows how your labels will look before you print." },
    { at: "label-bar", title: "Add and print", body: "Print at 100% (actual size) so the labels fit your slabs." },
  ],
};

// The first tour: hello, the menu (its pages and tools), the page you are on, where the ? is, and (if there is
// none yet) the Trainer name: tapping it opens its window, where the name can be saved or left for later
export function welcomeSteps(page, wide, hasTrainer) {
  return [
    { title: "Hi Trainer, Welcome to Dex-Binder!", body: "Your all-in-one tool for Trainers: track, sort, sell and share your cards. Want a quick look around? It takes under a minute.", button: "Start tour" },
    ...(wide ? [] : [{ at: "menu", tap: true, title: "The Menu", body: "Tap here to open the menu." }]),
    { at: "pages", title: "Our features", list: PAGES },
    { at: "tools", title: "Others", list: OTHERS },
    ...(wide ? [] : [{ at: `nav-${page}`, tap: true, title: `You're on ${NAMES[page]}`, body: "Tap it to close the menu and look around." }]),
    ...PAGE_TIPS[page],
    { at: "help", title: "Need help later?", body: "Tap ? on any page to see its tips again.", button: hasTrainer ? "Got it" : "Next" },
    ...(hasTrainer
      ? []
      : [
          ...(wide ? [] : [{ at: "menu", tap: true, title: "One last thing", body: "Open the menu once more." }]),
          { at: "trainer", tap: true, later: true, title: "Your Trainer name", body: "Tap here to add your name. It goes with your backups, so your collection is yours on any device. You can also do it later." },
        ]),
  ];
}

const PAD = 6; // the lit-up spot is a little bigger than the part
const DIM = "rgba(15, 8, 8, 0.62)";
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const visible = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth;
};

// A see-through hand that keeps tapping the lit-up part: only on steps where you tap something yourself.
// (x, y) is the middle of the part; the fingertip lands there. Near the bottom of the screen the hand comes from above.
function TapHand({ x, y }) {
  const flip = y > innerHeight - 70;
  return (
    <div aria-hidden="true" data-tour-hand={flip ? "down" : "up"} className="pointer-events-none absolute z-10" style={{ left: x, top: y, transform: flip ? "scaleY(-1)" : undefined }}>
      <span className="absolute -top-4 -left-4 size-8 rounded-full border-2 border-white bg-white/25 animate-[tour-ripple_1.4s_ease-out_infinite] motion-reduce:hidden" />
      <svg viewBox="0 0 24 24" className="absolute size-11 opacity-85 drop-shadow-md animate-[tour-tap_1.4s_ease-in-out_infinite] motion-reduce:animate-none" style={{ left: -20, top: -1 }}>
        <path
          fill="#fff"
          stroke="#2a1414"
          strokeWidth="1.1"
          strokeLinejoin="round"
          d="M9 2.5a1.75 1.75 0 0 1 3.5 0V9c0-.9.7-1.5 1.6-1.5s1.6.6 1.6 1.5V10c0-.9.7-1.5 1.6-1.5s1.6.6 1.6 1.5v.8c0-.9.7-1.5 1.5-1.5s1.5.6 1.5 1.5V15c0 4-2.8 7-6.6 7h-1.4c-2.3 0-3.7-.8-5-2.2L3.3 15.4a1.6 1.6 0 0 1 2.3-2.2L9 15.6Z"
        />
      </svg>
    </div>
  );
}

// onDone("done" | "skip")
export function Tour({ steps: all, onDone }) {
  // Only the tips whose part is on this screen (an open binder has no New binder, say). A part that shows up a moment
  // later (in the phone menu, or loaded from the internet) is still in the page, or is marked "wait".
  // A part inside a hidden area (Price Compare's list while its compare screen shows) is not on this screen.
  const [steps] = useState(() => all.filter((s) => !s.at || s.wait || [...document.querySelectorAll(`[data-tour="${s.at}"]`)].some((el) => !el.closest("[hidden]"))));
  const [k, setK] = useState(0);
  const [box, setBox] = useState(null); // where the lit-up part is on screen
  const [tipH, setTipH] = useState(0);
  const [shake, setShake] = useState(0);
  const tip = useRef(null);
  const target = useRef(null);
  const step = steps[k] || {};
  const last = k === steps.length - 1;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useBackLayer(true); // the phone's Back button skips the tour
  useEffect(() => {
    if (!steps.length) doneRef.current("done"); // nothing to show here
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => (k + 1 < steps.length ? setK(k + 1) : doneRef.current("done"));
  const nextRef = useRef(next);
  nextRef.current = next;

  // Find the part to light up (it may still be sliding in), keep the spot on it, and leave the step out if it never shows
  useEffect(() => {
    target.current = null;
    setBox(null);
    if (!step.at) return;
    let frame;
    let scrolled = false;
    const start = performance.now();
    const loop = () => {
      const el = [...document.querySelectorAll(`[data-tour="${step.at}"]`)].find(visible);
      if (!el) {
        if (performance.now() - start > 1500) return nextRef.current();
        frame = requestAnimationFrame(loop);
        return;
      }
      target.current = el;
      let r = el.getBoundingClientRect();
      if (!scrolled && (r.top < 0 || r.bottom > innerHeight)) {
        scrolled = true;
        el.scrollIntoView({ block: "center" });
        r = el.getBoundingClientRect();
      }
      setBox((b) => (b && b.x === r.left && b.y === r.top && b.w === r.width && b.h === r.height ? b : { x: r.left, y: r.top, w: r.width, h: r.height }));
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(frame);
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    setTipH(tip.current?.offsetHeight || 0); // the tip's height, to fit it above or below the part
  }, [k, box]);

  // The tip takes the keyboard: its button, or the tip itself on a "tap it" step (Enter taps the lit-up part)
  useEffect(() => {
    (tip.current?.querySelector("[data-tour-next]") || tip.current)?.focus({ preventScroll: true });
  }, [k]);

  const tapTarget = () => {
    target.current?.click();
    next();
  };
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") doneRef.current("skip");
      else if ((e.key === "Enter" || e.key === " ") && step.tap && target.current && document.activeElement === tip.current) {
        e.preventDefault();
        tapTarget();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onLayer = (e) => {
    if (step.tap && box) {
      const inside = e.clientX >= box.x - PAD && e.clientX <= box.x + box.w + PAD && e.clientY >= box.y - PAD && e.clientY <= box.y + box.h + PAD;
      if (inside) return tapTarget();
    }
    setShake((n) => n + 1); // only the lit-up part (or the tip's buttons) moves the tour on
  };

  // Where the tip goes: beside a part on the left (a computer's sidebar), else below it, or above it when it is low
  const vw = innerWidth;
  const vh = innerHeight;
  const tw = Math.min(320, vw - 24);
  let spot = null;
  let place = { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  if (step.at) {
    if (!box) place = { left: 12, top: 12, visibility: "hidden" };
    else {
      spot = { left: Math.max(4, box.x - PAD), top: Math.max(4, box.y - PAD) };
      spot.width = Math.min(vw - 4, box.x + box.w + PAD) - spot.left;
      spot.height = Math.min(vh - 4, box.y + box.h + PAD) - spot.top;
      const th = tipH || 160;
      const right = spot.left + spot.width + 14;
      if (box.x < vw * 0.3 && right + tw <= vw - 12) place = { left: right, top: clamp(spot.top, 12, vh - th - 12) };
      else {
        const below = spot.top + spot.height + 14;
        const above = spot.top - 14 - th;
        const fitsBelow = below + th <= vh - 12;
        const fitsAbove = above >= 12;
        let top = box.y + box.h / 2 < vh / 2 ? (fitsBelow ? below : above) : fitsAbove ? above : below;
        // neither side fits (a tall part on a small phone): the side with more room, as close as the screen allows,
        // so the tip covers as little of the part as it can
        if (!fitsBelow && !fitsAbove) top = spot.top - 12 >= vh - 12 - (spot.top + spot.height) ? spot.top - 4 - th : spot.top + spot.height + 4;
        place = { left: clamp(box.x + box.w / 2 - tw / 2, 12, vw - tw - 12), top: clamp(top, 12, vh - th - 12) };
      }
    }
  }
  const counted = steps.filter((s) => s.at);
  const n = counted.indexOf(step) + 1;

  if (!steps.length) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60]" data-tour-layer="">
      <div className="absolute inset-0" style={spot ? undefined : { background: DIM }} onClick={onLayer} />
      {spot && step.tap && <TapHand x={box.x + box.w / 2} y={box.y + box.h / 2} />}
      {spot && (
        <div aria-hidden="true" data-tour-spot="" className="pointer-events-none absolute rounded-xl transition-all duration-200 ease-out" style={{ ...spot, boxShadow: `0 0 0 9999px ${DIM}` }}>
          <span className="absolute -inset-1.5 rounded-2xl border-2 border-gold animate-[tour-pulse_1.3s_ease-out_infinite] motion-reduce:animate-none" />
        </div>
      )}
      <div
        ref={tip}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="absolute rounded-2xl border bg-card p-4 text-card-foreground shadow-xl outline-none"
        style={{ width: tw, ...place }}
      >
        <div key={shake} className={shake ? "animate-[tour-shake_.35s_ease-in-out]" : undefined}>
          {n > 0 && counted.length > 1 && <p className="text-xs font-bold text-primary">{n} of {counted.length}</p>}
          <h2 id="tour-title" className="text-base leading-snug font-extrabold">{step.title}</h2>
          <div id="tour-body" className="text-sm text-muted-foreground">
            {step.body && <p className="mt-1">{step.body}</p>}
            {step.list && (
              <ul className="mt-2 space-y-1.5">
                {step.list.map(([Icon, name, what]) => (
                  <li key={name} className="flex gap-2">
                    <Icon className="size-6 shrink-0" />
                    <span><b className="font-bold text-foreground">{name}</b>: {what}</span>
                  </li>
                ))}
              </ul>
            )}
            {step.foot && <p className="mt-2 text-xs">{step.foot}</p>}
            {step.tap && <span className="sr-only">Press Enter to tap it.</span>}
          </div>
          <div className="mt-3 flex min-h-9 items-center justify-between gap-2">
            {last && step.later ? (
              <Button variant="ghost" size="sm" className="-ml-2 h-9 text-muted-foreground" onClick={() => doneRef.current("done")}>
                Maybe later
              </Button>
            ) : last ? <span /> : (
              <Button variant="ghost" size="sm" className="-ml-2 h-9 text-muted-foreground" onClick={() => doneRef.current("skip")}>
                Skip tour
              </Button>
            )}
            {step.tap ? (
              <span className="text-xs font-bold text-primary" aria-hidden="true">Tap the glowing spot</span>
            ) : (
              <Button data-tour-next="" className="h-9 px-4 font-bold" onClick={next}>
                {step.button || (last ? "Got it" : "Next")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
