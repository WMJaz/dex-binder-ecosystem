// V 1.12.7 (phones): a sideways swipe on a tab's content goes to the next or the previous tab.
// The content follows the finger (the next tab's name shows in the space it leaves), and slides back when let go
// before a quarter of the way (unless it was a quick flick). Only a clearly sideways swipe counts, so scrolling up and
// down is as before. Not from the screen's edges (the phone's Back gesture), not on things that scroll sideways
// themselves (the tab row, chip rows), on fields, or on another site's page (its frame keeps the finger anyway).
// The root (an element, from a ref callback, as it can mount later) holds the content: each part marked
// data-swipe-move (only the one on screen moves); the root itself can be that part. A finger held still first
// (holding to drag a label, say) is not a swipe.
import { useEffect, useLayoutEffect, useRef } from "react";

const PHONE = "(max-width: 639px)";
const EASE = "cubic-bezier(.3,.7,.2,1)";
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const shown = (el) => el.getClientRects().length > 0;

function sideways(el, root) {
  for (let n = el; n && n !== root; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
  }
  return false;
}

// tabs: [[value, name]] in the tab row's order; value; onChange(value). anySize: on bigger touch screens too. Price
// Compare's card window uses it for its cards (V 1.13.0): each card is a "tab".
export function useSwipeTabs(box, { tabs, value, onChange, anySize }) {
  const live = useRef({ tabs, value, onChange, anySize });
  live.current = { tabs, value, onChange, anySize };
  const entering = useRef(0); // after a swipe: the side the new tab comes in from (1 right, -1 left)

  useEffect(() => {
    if (!box) return;
    let s = null;
    let peek = null;
    const movers = () => [box, ...box.querySelectorAll("[data-swipe-move]")].filter((el) => el.matches("[data-swipe-move]") && shown(el));
    const at = () => live.current.tabs.findIndex(([v]) => v === live.current.value);
    const put = (els, x) => els.forEach((el) => (el.style.transform = x ? `translateX(${x}px)` : ""));
    const label = (dx, next) => {
      if (!peek) {
        peek = document.createElement("div");
        peek.setAttribute("aria-hidden", "true");
        peek.dataset.swipePeek = "";
        peek.className = "pointer-events-none absolute z-20 flex -translate-y-1/2 items-center gap-1 rounded-full border bg-background px-3 py-1.5 text-sm font-bold text-foreground shadow-sm whitespace-nowrap";
        box.appendChild(peek);
      }
      const name = live.current.tabs[next]?.[1];
      peek.hidden = !name;
      if (!name) return;
      peek.textContent = dx < 0 ? `${name} ›` : `‹ ${name}`;
      // the middle of what's on screen of the content (the root can be taller than the screen, or scroll)
      const b = box.getBoundingClientRect();
      const r = s.els[0]?.getBoundingClientRect() || b;
      const top = Math.max(r.top, b.top, 0);
      const bottom = Math.min(r.bottom, b.bottom, innerHeight);
      peek.style.top = `${(top + bottom) / 2 - b.top + box.scrollTop}px`;
      peek.style.left = dx < 0 ? "" : "12px";
      peek.style.right = dx < 0 ? "12px" : "";
      peek.style.opacity = String(Math.min(1, Math.abs(dx) / 90));
    };
    const dropPeek = () => {
      peek?.remove();
      peek = null;
    };
    // keep: stay where it ended (off the side, until the new tab comes in)
    const glide = (els, from, to, ms, then, keep) => {
      if (!els.length || still()) {
        put(els, 0);
        then?.();
        return;
      }
      let left = els.length;
      els.forEach((el) => {
        el.style.transform = "";
        const a = el.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration: ms, easing: EASE, fill: "forwards" });
        const done = () => {
          if (!keep) a.cancel();
          if (--left === 0) then?.();
        };
        a.onfinish = done;
        a.oncancel = () => {};
      });
    };

    const start = (e) => {
      s = null;
      if (e.touches.length !== 1 || !(live.current.anySize || matchMedia(PHONE).matches)) return;
      const t = e.touches[0];
      const el = e.target;
      if (t.clientX < 24 || t.clientX > innerWidth - 24) return; // the phone's Back gesture
      if (el.closest?.("input, textarea, select, [contenteditable], iframe, [data-noswipe]")) return;
      const els = movers();
      if (!els.some((m) => m.contains(el)) || sideways(el, box)) return;
      s = { x: t.clientX, y: t.clientY, dx: 0, t: performance.now(), dir: null, w: box.clientWidth, els };
    };
    const move = (e) => {
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (!s.dir) {
        if (Math.hypot(dx, dy) < 10) return;
        if (performance.now() - s.t > 350) return void (s = null); // held still first: a hold, not a swipe
        s.dir = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
      }
      if (s.dir !== "x") return;
      if (e.cancelable) e.preventDefault(); // this swipe is ours: the page doesn't scroll or go back
      const i = at();
      const next = i + (dx < 0 ? 1 : -1);
      const end = next < 0 || next >= live.current.tabs.length;
      s.dx = dx;
      put(s.els, end ? dx / 4 : dx); // at the first and last tab: a little stretch
      label(dx, end ? -1 : next);
    };
    const finish = (cancel) => {
      const st = s;
      s = null;
      if (!st || st.dir !== "x") return;
      const { dx, els } = st;
      const i = at();
      const fast = Math.abs(dx) / (performance.now() - st.t) > 0.5;
      const next = i + (dx < 0 ? 1 : -1);
      const go = !cancel && next >= 0 && next < live.current.tabs.length && (Math.abs(dx) > st.w * 0.25 || (fast && Math.abs(dx) > 30));
      dropPeek();
      const from = next < 0 || next >= live.current.tabs.length ? dx / 4 : dx;
      if (!go) return glide(els, from, 0, 200);
      const out = dx < 0 ? -st.w : st.w;
      glide(
        els,
        from,
        out,
        160,
        () => {
          entering.current = dx < 0 ? 1 : -1;
          live.current.onChange(live.current.tabs[next][0]);
          // if the tab didn't change after all, bring the content back
          setTimeout(() => {
            if (!entering.current) return;
            entering.current = 0;
            els.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
          }, 400);
        },
        true,
      );
    };
    const end = () => finish(false);
    const cancel = () => finish(true);
    box.addEventListener("touchstart", start, { passive: true });
    box.addEventListener("touchmove", move, { passive: false });
    box.addEventListener("touchend", end);
    box.addEventListener("touchcancel", cancel);
    return () => {
      box.removeEventListener("touchstart", start);
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", end);
      box.removeEventListener("touchcancel", cancel);
      dropPeek();
    };
  }, [box]);

  // the new tab slides in from the side the swipe came from
  useLayoutEffect(() => {
    const side = entering.current;
    entering.current = 0;
    if (!side || !box) return;
    const all = [box, ...box.querySelectorAll("[data-swipe-move]")].filter((el) => el.matches("[data-swipe-move]"));
    all.forEach((el) => el.getAnimations().forEach((a) => a.cancel())); // the old tab's slide out
    if (still()) return;
    const w = box.clientWidth;
    all.filter(shown).forEach((el) => {
      el.animate([{ transform: `translateX(${side * w * 0.5}px)`, opacity: 0.4 }, { transform: "translateX(0)", opacity: 1 }], { duration: 220, easing: EASE });
    });
  }, [value, box]);
}
