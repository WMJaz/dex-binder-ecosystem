import { useState } from "react";
import { cn } from "cn";

// Stands in for the PriceCharting page while it loads
export function PageSkeleton() {
  const bar = "animate-pulse rounded-md bg-muted";
  return (
    <div className="absolute inset-0 space-y-3 overflow-hidden bg-card p-3" role="status" aria-label="Loading the card page">
      <div className={cn(bar, "h-8 w-40")} />
      <div className={cn(bar, "h-10 w-full")} />
      <div className={cn(bar, "h-5 w-2/3")} />
      <div className="flex gap-4">
        <div className={cn(bar, "aspect-[63/88] w-32 shrink-0")} />
        <div className="flex-1 space-y-3">
          <div className={cn(bar, "h-8 w-full max-w-56")} />
          <div className={cn(bar, "h-8 w-full max-w-44")} />
          <div className={cn(bar, "h-8 w-full max-w-32")} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3, 4, 5, 6].map((n) => <div key={n} className={cn(bar, "h-14")} />)}
      </div>
      <p className="text-center text-xs text-muted-foreground">Loading PriceCharting…</p>
    </div>
  );
}

// A card's PriceCharting page inside the app. It fills its box; the skeleton shows until the page has drawn.
export function PricePage({ url }) {
  const [loaded, setLoaded] = useState(null);
  return (
    <div className="relative h-full w-full overflow-hidden bg-white">
      <iframe
        key={url}
        title="PriceCharting page of the card"
        src={url}
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        referrerPolicy="no-referrer"
        // the page reports "loaded" a moment before it draws, so hold the skeleton briefly
        onLoad={() => setTimeout(setLoaded, 2000, url)}
        className="absolute inset-0 h-full w-full border-0"
      />
      {loaded !== url && <PageSkeleton />}
    </div>
  );
}
