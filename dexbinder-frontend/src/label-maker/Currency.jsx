import { useEffect } from "react";
import { Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "cn";
import { CURRENCIES, dollarIn, pickCurrency, rateDay, refreshRates, useCurrency } from "./rates";

// The currency's sign: "₱", "¥", "€", "$" (narrow: CA$, A$, S$ and MX$ are "$"; the name tells them apart)
export const currencySign = (code) => {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value || code;
  } catch {
    return code;
  }
};

// Side menu › Currency: show the market prices in another currency (rates.js). Default converts nothing.
export function CurrencyPicker({ online, onClose }) {
  const cur = useCurrency();
  // the rates for each row, even on Default (at most twice a day, rates.js)
  useEffect(() => {
    if (online) refreshRates(false, true);
  }, [online]);
  // closes at once when there is nothing to wait for; the first time, it stays to show the rates coming in
  const pick = (code) => {
    pickCurrency(code);
    if (!code || cur.kept) onClose();
  };
  const row = (code, title, sub, sign, worth) => (
    <button
      key={code || "default"}
      type="button"
      aria-pressed={cur.code === code}
      onClick={() => pick(code)}
      className={cn("flex min-h-12 w-full items-center gap-3 rounded-lg border bg-card px-3 py-2 text-left transition-colors hover:bg-muted", cur.code === code && "border-primary ring-1 ring-primary")}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-extrabold" aria-hidden="true">
        {sign}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{title}</span>
        <span className="block text-xs text-muted-foreground">{sub}</span>
      </span>
      {worth && <span className={cn("shrink-0 text-sm tabular-nums", worth === "base" ? "text-xs text-muted-foreground" : "font-bold")}>{worth}</span>}
      {cur.code === code && <Check className="size-4 shrink-0 text-primary" />}
    </button>
  );
  const day = rateDay(cur.kept);
  let status;
  if (cur.kept) status = `Rates from ${day || "earlier"} · ${cur.kept.source || "Frankfurter"}. Kept on this device, so converting works offline too.`;
  else if (cur.asking) status = "Getting today's rates…";
  else if (!online) status = "Converting needs internet once, to get the rates.";
  else if (cur.failed) status = "The rates couldn't load.";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] gap-3 overflow-y-auto p-4 sm:max-w-md sm:p-6">
        <div className="space-y-1.5 pr-6">
          <DialogTitle className="text-lg font-extrabold">Show prices in</DialogTitle>
          <DialogDescription>
            TCGplayer and Cardmarket prices are converted, with the shop's own price small under it. Prices you type in For Sale binders are never converted.
          </DialogDescription>
        </div>
        <div className="space-y-1.5" role="group" aria-label="Currency">
          {cur.kept && (
            <p className="flex justify-between px-1 text-[11px] font-semibold text-muted-foreground">
              <span>Currency</span>
              <span>$1 is worth{day && ` · ${day}`}</span>
            </p>
          )}
          {row("", "Default", "No converting: TCGplayer in US dollars, Cardmarket in euros", "—")}
          {CURRENCIES.map((c) => row(c.code, c.name, c.code, currencySign(c.code), c.code === "USD" ? (cur.kept ? "base" : "") : dollarIn(cur.kept, c.code)))}
        </div>
        {status && (
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {status}
            {cur.failed && !cur.kept && online && (
              <button type="button" onClick={() => refreshRates(true)} className="ml-1 inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                <RefreshCw className="size-3" /> Try again
              </button>
            )}
          </p>
        )}
        <p className="text-xs text-muted-foreground">Rates are a guide (the mid-market rate): banks, wallets and cards charge their own.</p>
        <Button variant="outline" className="h-11 font-bold" onClick={onClose}>
          Done
        </Button>
      </DialogContent>
    </Dialog>
  );
}
