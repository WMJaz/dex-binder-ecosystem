import { useState } from "react";
import { ArrowLeftRight, ArrowRight, Info, X } from "lucide-react";
import { TabLoading } from "./LoadingScreen";
import { formatMoney, rateDay, useCurrency } from "./rates";

// A card's Collectr or PriceCharting page inside the app (PriceCharting refuses this since Dec 2026: the browser's own
// message shows in its place; Settings turns either page off). It fills its box; the binder animation shows until the page has drawn. The
// site's own page can't be changed (another site's page), so with a currency picked in the side menu (rates.js) a
// strip on top says its prices are in US dollars, gives the rate, and has a small converter: type a price from the
// page, see it in your currency. title: what the frame is, for screen readers.
export function FramePage({ url, title = "Collectr page of the card" }) {
  const [loaded, setLoaded] = useState(null);
  return (
    <div className="flex h-full w-full flex-col">
      <DollarStrip />
      <div className="relative min-h-0 w-full flex-1 overflow-hidden bg-white">
        <iframe
          key={url}
          title={title}
          src={url}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="no-referrer"
          // the page reports "loaded" a moment before it draws, so hold the loading screen briefly
          onLoad={() => setTimeout(setLoaded, 2000, url)}
          className="absolute inset-0 h-full w-full border-0"
        />
        {loaded !== url && <TabLoading />}
      </div>
    </div>
  );
}

// "1,208.16", "$208.16", "208,16"? → 208.16 (a comma before exactly two last digits is a decimal comma)
const readDollars = (t) => {
  let s = String(t).replace(/[\s$]/g, "");
  s = /,\d{2}$/.test(s) && !s.includes(".") ? s.replace(",", ".") : s.replace(/,/g, "");
  return /^\d*\.?\d+$/.test(s) ? Number(s) : NaN;
};

function DollarStrip() {
  const { rate, convert, code, kept } = useCurrency();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const usd = rate("USD");
  if (!usd) return null;
  const value = readDollars(typed);
  const result = typed.trim() && Number.isFinite(value) && value > 0 ? convert(value, "USD") : null;
  const tone = "border-b bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100";
  if (!open)
    return (
      <div className={`flex shrink-0 items-center gap-1.5 px-3 py-1 text-xs font-semibold ${tone}`}>
        <Info className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">Prices in US dollars · {usd}</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-8 shrink-0 items-center gap-1 rounded-full border border-amber-400/70 px-3 font-bold hover:bg-amber-100 dark:border-amber-700 dark:hover:bg-amber-900"
        >
          <ArrowLeftRight className="size-3.5" aria-hidden="true" /> Convert
        </button>
      </div>
    );
  return (
    <div className={`shrink-0 space-y-2 px-3 py-2 text-xs font-semibold ${tone}`} role="group" aria-label="Convert a price from the page">
      <div className="flex items-center gap-1.5">
        <Info className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">Prices in US dollars · {usd}</span>
        <button type="button" aria-label="Close the converter" onClick={() => (setOpen(false), setTyped(""))} className="-mr-1 flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-amber-100 dark:hover:bg-amber-900">
          <X className="size-4" />
        </button>
      </div>
      <div className="flex items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Price in US dollars</span>
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm font-bold text-muted-foreground" aria-hidden="true">$</span>
          <input
            autoFocus
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="208.16"
            className="h-10 w-full rounded-md border bg-background pr-2 pl-6 text-base font-semibold text-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        <output aria-live="polite" className="min-w-0 flex-1 text-right text-lg font-extrabold break-words text-foreground tabular-nums">
          {result !== null ? formatMoney(result, code) : "—"}
        </output>
      </div>
      <p className="text-[11px] font-medium">Type a price from the page. Rates of {rateDay(kept) || "your last time online"}, kept for offline.</p>
    </div>
  );
}
