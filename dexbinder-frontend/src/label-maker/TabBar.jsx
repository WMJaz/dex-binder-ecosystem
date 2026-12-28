// One row of tabs (V 1.12.x): shadcn Tabs underneath, in the app's red-pill look (components/ui/tabs.jsx).
// tabs: [[value, name], …] (name can hold an icon). scroll: one row that slides sideways when it doesn't fit, and
// keeps the chosen tab in view. Only the row: what each tab shows stays where it is in the page.
// A sliding row shows that there is more (V 1.12.2): the edge with hidden tabs fades out and holds a small arrow;
// the arrow slides the row along. Each side shows only while there are tabs hidden that way.
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "cn";

const EDGE = 4; // px of slack before an edge counts as having more

function Edge({ side, onClick }) {
  const right = side === "right";
  const Icon = right ? ChevronRight : ChevronLeft;
  return (
    <div
      aria-hidden="true"
      data-tab-more={side}
      className={cn(
        "pointer-events-none absolute inset-y-px z-10 flex w-14 items-center",
        right ? "right-px justify-end rounded-r-full bg-gradient-to-l pr-1" : "left-px justify-start rounded-l-full bg-gradient-to-r pl-1",
        "from-card from-40% to-transparent"
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        onClick={onClick}
        className="pointer-events-auto flex size-8 items-center justify-center rounded-full bg-muted text-foreground shadow-sm transition-colors hover:bg-accent active:scale-95"
      >
        <Icon className="size-4" />
      </button>
    </div>
  );
}

export function TabBar({ tabs, value, onChange, label, scroll = false, className, triggerClassName, ...props }) {
  const row = useRef(null);
  const [more, setMore] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = row.current;
    if (!el || !scroll) return;
    const left = el.scrollLeft > EDGE;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - EDGE;
    setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
  }, [scroll]);

  // keep the chosen tab in view, sliding only the row (never the page)
  useEffect(() => {
    const el = row.current;
    if (!scroll || !el) return;
    const tab = el.querySelector('[data-state="active"]');
    if (tab) {
      const pad = 48; // clear of the fade
      const a = tab.offsetLeft - el.offsetLeft;
      if (a - pad < el.scrollLeft) el.scrollTo({ left: Math.max(0, a - pad), behavior: "smooth" });
      else if (a + tab.offsetWidth + pad > el.scrollLeft + el.clientWidth) el.scrollTo({ left: a + tab.offsetWidth + pad - el.clientWidth, behavior: "smooth" });
    }
    measure();
  }, [value, scroll, measure]);

  useEffect(() => {
    const el = row.current;
    if (!scroll || !el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      ro?.disconnect();
    };
  }, [scroll, measure]);

  const slide = (dir) => {
    const el = row.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: "smooth" });
  };

  const list = (
    <TabsList ref={row} aria-label={label} scroll={scroll} {...props}>
      {tabs.map(([v, name]) => (
        <TabsTrigger key={v} value={v} className={scroll ? `shrink-0 px-3 ${triggerClassName || ""}` : triggerClassName}>
          {name}
        </TabsTrigger>
      ))}
    </TabsList>
  );
  return (
    // className places the whole bar (margins, width, hidden on phones…); it is a normal block, so the spacing of the
    // column it sits in (space-y-*) still applies
    <Tabs value={value} onValueChange={onChange} className={cn("block min-w-0", className)}>
      {scroll ? (
        <div className="relative">
          {list}
          {more.left && <Edge side="left" onClick={() => slide(-1)} />}
          {more.right && <Edge side="right" onClick={() => slide(1)} />}
        </div>
      ) : (
        list
      )}
    </Tabs>
  );
}
