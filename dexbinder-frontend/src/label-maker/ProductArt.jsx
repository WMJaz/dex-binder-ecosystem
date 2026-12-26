// Where to find: pictures for products. Bulbapedia doesn't let other sites show its product photos (tested Dec 26),
// so a product named after a Pokémon shows that card's picture (TCGdex, the card from the product's own list) and
// every other product gets our own drawing of its kind: a booster pack, a deck box, a collection box, a tin, a
// blister, a promo card or a Prize Pack. Original drawings, no logos, in the app's colors (light and dark).
import { useEffect, useState } from "react";
import { cn } from "cn";
import { featureImage } from "./where";

// What a product is, by its name, then its kind in the lists (0 deck, 1 box, 2 promo, 3 Prize Pack)
export function artKind(name, kind) {
  const n = String(name).toLowerCase();
  if (kind === 3) return "prize";
  if (/\btins?\b/.test(n)) return "tin";
  if (/blister|hanger|checklane|\b(?:two|three|2|3)[- ]packs?\b/.test(n)) return "blister";
  if (kind === 0 || /\bdecks?\b/.test(n)) return "deck";
  if (kind === 2) return "promo";
  return "box";
}

// A booster pack's outline with crimped (zigzag) top and bottom edges, from x0 to x1 and y0 to y1
function packPath(x0, x1, y0, y1) {
  const n = Math.max(2, Math.round((x1 - x0) / 3));
  const top = [];
  const bottom = [];
  for (let i = 0; i <= n; i++) {
    const x = +(x0 + ((x1 - x0) * i) / n).toFixed(2);
    top.push(`${x} ${i % 2 ? y0 + 2.5 : y0}`);
    bottom.push(`${x} ${i % 2 ? y1 - 2.5 : y1}`);
  }
  return `M${top.join(" L")} L${bottom.reverse().join(" L")} Z`;
}
const line = "stroke-foreground/35";

function Drawing({ kind }) {
  switch (kind) {
    case "pack":
    case "prize": {
      const prize = kind === "prize";
      return (
        <>
          <path d={packPath(5, 39, 2, 54)} className={cn(prize ? "fill-gold/35 stroke-gold" : "fill-primary/20 stroke-primary/70")} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M9 10 L35 10 L35 46 L9 46 Z" className="fill-card/60" />
          <path d="M9 30 L23 10 L29 10 L9 38 Z" className="fill-card/70" />
          {prize ? (
            <path d="M22 19 l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8Z" className="fill-gold stroke-foreground/40" strokeWidth="0.8" strokeLinejoin="round" />
          ) : (
            <circle cx="22" cy="28" r="7" className="fill-primary/60" />
          )}
        </>
      );
    }
    case "deck":
      return (
        <>
          <rect x="7" y="13" width="30" height="40" rx="3" className={cn("fill-muted", line)} strokeWidth="1.2" />
          <path d="M7 19 H37" className={line} strokeWidth="1" />
          <rect x="7" y="5" width="30" height="10" rx="2.5" className={cn("fill-card", line)} strokeWidth="1.2" />
          <path d="M17 15 q5 4 10 0" className={cn("fill-none", line)} strokeWidth="1" />
          <rect x="12" y="24" width="20" height="24" rx="2" className="fill-primary/25" />
          <rect x="15" y="27" width="14" height="10" rx="1" className="fill-card/80" />
        </>
      );
    case "tin":
      return (
        <>
          <rect x="5" y="16" width="34" height="34" rx="6" className={cn("fill-muted", line)} strokeWidth="1.2" />
          <rect x="3" y="10" width="38" height="10" rx="5" className={cn("fill-card", line)} strokeWidth="1.2" />
          <circle cx="22" cy="34" r="8.5" className="fill-gold/45 stroke-gold" strokeWidth="1" />
          <circle cx="22" cy="34" r="3.5" className="fill-card/80" />
        </>
      );
    case "blister":
      return (
        <>
          <rect x="6" y="2" width="32" height="52" rx="3" className={cn("fill-card", line)} strokeWidth="1.2" />
          <rect x="18" y="5.5" width="8" height="3" rx="1.5" className="fill-muted stroke-foreground/25" strokeWidth="0.8" />
          <rect x="10" y="12" width="24" height="38" rx="5" className="fill-primary/5 stroke-foreground/30" strokeWidth="1" strokeDasharray="2 2" />
          <path d={packPath(14, 30, 15, 47)} className="fill-primary/25 stroke-primary/60" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="22" cy="31" r="4" className="fill-primary/55" />
        </>
      );
    case "promo":
      return (
        <>
          <rect x="8" y="3" width="28" height="50" rx="3" className={cn("fill-card", line)} strokeWidth="1.2" />
          <rect x="11.5" y="8" width="21" height="17" rx="1.5" className="fill-primary/20" />
          <path d="M13 31 H31 M13 35 H27" className="stroke-foreground/25" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M22 38.5 l2 4 4.4.6-3.2 3.1.8 4.4-4-2.1-4 2.1.8-4.4-3.2-3.1 4.4-.6Z" className="fill-gold stroke-foreground/40" strokeWidth="0.7" strokeLinejoin="round" />
        </>
      );
    default: // a collection box: a window with a promo card, and packs
      return (
        <>
          <rect x="2" y="12" width="40" height="34" rx="3" className={cn("fill-muted", line)} strokeWidth="1.2" />
          <path d="M2 17 H42" className={line} strokeWidth="1" />
          <rect x="6" y="20" width="14" height="22" rx="2" className={cn("fill-card", line)} strokeWidth="0.8" />
          <rect x="8.5" y="23" width="9" height="7" rx="1" className="fill-primary/25" />
          <path d={packPath(23, 30, 20, 42)} className="fill-primary/25 stroke-primary/55" strokeWidth="0.8" strokeLinejoin="round" />
          <path d={packPath(32, 39, 20, 42)} className="fill-primary/25 stroke-primary/55" strokeWidth="0.8" strokeLinejoin="round" />
        </>
      );
  }
}

// One drawing, sized by className (it keeps its 44×56 shape)
export function ProductDrawing({ kind, className }) {
  return (
    <svg viewBox="0 0 44 56" className={className} aria-hidden="true" data-art={kind}>
      <Drawing kind={kind} />
    </svg>
  );
}

// A product row's picture: the card it is named after when TCGdex has it, else its drawing (also while loading,
// offline, or when the picture fails)
export function ProductThumb({ entry }) {
  const kind = artKind(entry.name, entry.kind);
  const [src, setSrc] = useState("");
  const [bad, setBad] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const f = entry.feature;
  const fkey = f ? f.join("|") : "";
  useEffect(() => {
    if (!f) return;
    let live = true;
    setSrc("");
    setBad(false);
    setLoaded(false);
    featureImage(f).then(
      (s) => live && setSrc(s),
      () => {}
    );
    return () => {
      live = false;
    };
  }, [fkey]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span className="relative flex h-14 w-11 shrink-0 items-center justify-center" data-thumb={src && !bad && loaded ? "card" : kind}>
      {/* the drawing stays until the card's picture has come in, so the row never shows an empty frame */}
      {!(src && !bad && loaded) && <ProductDrawing kind={kind} className="h-14 w-11" />}
      {src && !bad && (
        <img src={src} alt="" decoding="async" draggable={false} onLoad={() => setLoaded(true)} onError={() => setBad(true)} className={cn("h-14 w-10 rounded-[3px] border object-cover", !loaded && "absolute opacity-0")} />
      )}
    </span>
  );
}
