// "More below" (V 1.12.3): when a scroll area has something hidden under its bottom edge, a fade with a small
// "More below ⌄" button sits at the bottom until you reach the end; the button slides the rest into view.
// Put <MoreBelow scroller={ref} /> as the LAST child of the scroll area (it sticks to the bottom edge).
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

const SLACK = 8; // px

export function MoreBelow({ scroller }) {
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const check = () => setMore(el.scrollTop + el.clientHeight < el.scrollHeight - SLACK);
    check();
    el.addEventListener("scroll", check, { passive: true });
    el.addEventListener("load", check, true); // pictures that change the height
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(check) : null;
    const watch = () => {
      if (!ro) return;
      ro.disconnect();
      ro.observe(el);
      for (const child of el.children) ro.observe(child);
    };
    watch();
    const mo = typeof MutationObserver === "function" ? new MutationObserver(() => (watch(), check())) : null;
    mo?.observe(el, { childList: true, subtree: true });
    return () => {
      el.removeEventListener("scroll", check);
      el.removeEventListener("load", check, true);
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [scroller]);
  if (!more) return null;
  return (
    <div className="pointer-events-none sticky bottom-0 z-20 -mt-14 flex h-14 shrink-0 items-end justify-center bg-gradient-to-t from-background from-30% to-transparent pb-1" data-more-below>
      <button
        type="button"
        onClick={() => scroller.current?.scrollBy({ top: scroller.current.clientHeight * 0.8, behavior: "smooth" })}
        className="pointer-events-auto inline-flex items-center gap-1 rounded-full border bg-card px-3 py-1 text-xs font-semibold text-foreground shadow-sm"
      >
        More below <ChevronDown className="size-3.5" />
      </button>
    </div>
  );
}
