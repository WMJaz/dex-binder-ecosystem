// V 1.12.7: folding the top of a card window on phones, so a price page gets more room.
// A small handle on the line under the top part folds it (and opens it again); the buttons at the bottom
// shrink into one row at the same time. Everything glides there together.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FoldVertical, UnfoldVertical } from "lucide-react";
import { cn } from "cn";

const PHONE = "(max-width: 639px)";
const isPhone = () => typeof matchMedia === "function" && matchMedia(PHONE).matches;
const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(.3,.7,.2,1)";
const MOVE = "duration-300 ease-[cubic-bezier(.3,.7,.2,1)] motion-reduce:transition-none";

export function usePhone() {
  const [phone, setPhone] = useState(isPhone);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const m = matchMedia(PHONE);
    const on = () => setPhone(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return phone;
}

// Where an element ends up once the transitions now running inside box are over
function finalRect(box, el) {
  box.getBoundingClientRect(); // starts the transitions of what just changed
  const runs = box.getAnimations ? box.getAnimations({ subtree: true }) : [];
  const at = runs.map((a) => a.currentTime);
  runs.forEach((a) => {
    try {
      a.currentTime = a.effect.getComputedTiming().endTime;
    } catch {
      /* not one that can be moved */
    }
  });
  const end = el.getBoundingClientRect();
  runs.forEach((a, i) => {
    try {
      a.currentTime = at[i];
    } catch {
      /* as above */
    }
  });
  return end;
}

// The card picture flies from where it was (rect) to where it goes (to): a copy moves while both are hidden
function glide(from, rect, to, box) {
  const end = finalRect(box, to);
  if (!rect.width || !end.width) return;
  const b = box.getBoundingClientRect();
  const at = (r) => ({ left: `${r.left - b.left}px`, top: `${r.top - b.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  const ghost = from.cloneNode(true);
  ghost.setAttribute("aria-hidden", "true");
  ghost.removeAttribute("data-fold-pic");
  ghost.setAttribute("data-fold-ghost", "");
  Object.assign(ghost.style, { position: "absolute", margin: "0", zIndex: "60", pointerEvents: "none", boxSizing: "border-box", visibility: "visible" });
  box.appendChild(ghost);
  from.style.visibility = "hidden";
  to.style.visibility = "hidden";
  const done = () => {
    ghost.remove();
    from.style.visibility = "";
    to.style.visibility = "";
  };
  const run = ghost.animate([at(rect), at(end)], { duration: 320, easing: EASE, fill: "forwards" });
  run.onfinish = done;
  run.oncancel = done;
}

// folded (phones only), set(on), toggle() and auto(on); with big, small and box (refs), the picture glides between them.
// auto(on) is the tab's own fold: it stops once you tap the handle in this window (your tap wins until it closes)
export function useFold({ big, small, box } = {}) {
  const phone = usePhone();
  const [folded, setFolded] = useState(false);
  const from = useRef(null);
  const touched = useRef(false);
  const set = (on) => {
    if (on === folded || !isPhone()) return;
    const el = (folded ? small : big)?.current;
    from.current = el && box?.current && !still() ? { el, rect: el.getBoundingClientRect() } : null;
    setFolded(on);
  };
  useLayoutEffect(() => {
    const f = from.current;
    from.current = null;
    const to = (folded ? small : big)?.current;
    if (f && to && box?.current) glide(f.el, f.rect, to, box.current);
  }, [folded]); // eslint-disable-line react-hooks/exhaustive-deps
  const on = phone && folded;
  return {
    folded: on,
    set,
    auto: (next) => !touched.current && set(next),
    // a window that stays on the page while closed (Price Compare's) starts again when it opens
    fresh: (next) => {
      touched.current = false;
      from.current = null;
      setFolded(next);
    },
    toggle: () => {
      touched.current = true;
      set(!folded);
    },
  };
}

// What folds away: it slides up to nothing (phones only; a computer always shows it)
export function FoldRows({ folded, children, className }) {
  return (
    <div className={cn("grid grid-rows-[1fr] transition-[grid-template-rows,opacity]", MOVE, folded && "max-sm:grid-rows-[0fr] max-sm:opacity-0", className)} inert={folded || undefined} aria-hidden={folded || undefined} data-fold-rows={folded ? "folded" : "open"}>
      <div className="min-h-0 max-sm:overflow-hidden">{children}</div>
    </div>
  );
}

// The handle: a small round button sitting on a line (line: draws that line; otherwise it sits on one already there).
// It sticks out 14px above the line, so whatever is above needs that much room, or a scrolling area cuts it
export function FoldHandle({ folded, onToggle, line = true, className }) {
  return (
    <div className={cn("relative h-0 shrink-0 sm:hidden", line && "border-t", className)}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!folded}
        aria-label={folded ? "Show the top again" : "Fold the top"}
        data-fold={folded ? "folded" : "open"}
        className="absolute top-0 left-1/2 z-10 grid h-7 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border bg-background text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {/* arrows to the line: fold; arrows away from it: open again */}
        {folded ? <UnfoldVertical className="size-4" /> : <FoldVertical className="size-4" />}
      </button>
    </div>
  );
}

// Words that shrink away when folded (they stay in the button's name). gap: a space before them, as after an icon
export function Shrink({ folded, gap, children }) {
  return (
    <span className={cn("inline-block overflow-hidden align-top whitespace-nowrap transition-[max-width,opacity,margin]", MOVE, folded ? "max-w-0 opacity-0" : "max-w-[20rem] opacity-100", gap && (folded ? "ml-0" : "ml-2"))}>
      {children}
    </span>
  );
}

// The buttons at the bottom. Open: one under another. Folded: one row, the first one wide, the others square
// items: [{ key, h (open height), fh (folded height, default 44), w (a set folded width), out (gone when folded), el }]
// el(folded, style, className) gives the button
export function FoldBar({ folded, items, className }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [moving, setMoving] = useState(false); // no gliding until the first measure is done
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setMoving(true)));
    return () => {
      ro?.disconnect();
      cancelAnimationFrame(t);
    };
  }, []);
  const place = {};
  let height = 0;
  if (folded) {
    const row = items.filter((it) => !it.out);
    const rest = row.slice(1).reduce((n, it) => n + (it.w || it.fh || 44) + 8, 0);
    const h = Math.max(...row.map((it, i) => (i ? it.fh || 44 : it.fh || 44)));
    let x = 0;
    row.forEach((it, i) => {
      const w = i ? it.w || it.fh || 44 : Math.max(0, width - rest);
      place[it.key] = { top: 0, left: x, width: w, height: h };
      x += w + 8;
    });
    items.filter((it) => it.out).forEach((it) => (place[it.key] = { top: 0, left: 0, width, height: it.h, gone: true }));
    height = h;
  } else {
    items.forEach((it, i) => {
      const last = it.beside && place[items[i - 1]?.key]; // beside: shares the row of the one before it, on its right (V 1.14.3)
      if (last) {
        last.width = Math.max(0, width - it.w - 8);
        place[it.key] = { top: last.top, left: last.width + 8, width: it.w, height: last.height };
        return;
      }
      place[it.key] = { top: height, left: 0, width, height: it.h };
      height += it.h + 8;
    });
    height = Math.max(0, height - 8);
  }
  const glide = moving && `transition-[top,left,width,height,opacity]`;
  return (
    <div className={cn("shrink-0 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]", className)} data-foldbar={folded ? "folded" : "open"}>
      <div ref={box} className={cn("relative", glide, MOVE)} style={{ height }}>
        {width > 0 &&
          items.map((it) => {
            const p = place[it.key];
            const style = { position: "absolute", top: p.top, left: p.left, width: p.width, height: p.height, opacity: p.gone ? 0 : 1 };
            return (
              <div key={it.key} style={style} className={cn("flex", glide, MOVE, p.gone && "pointer-events-none")} inert={p.gone || undefined} aria-hidden={p.gone || undefined}>
                {it.el(folded)}
              </div>
            );
          })}
      </div>
    </div>
  );
}
