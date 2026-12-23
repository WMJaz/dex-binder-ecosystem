import { useState } from "react";
import { Info } from "lucide-react";
import { TabLoading } from "./LoadingScreen";
import { useCurrency } from "./rates";

// A card's PriceCharting page inside the app. It fills its box; the binder animation shows until the page has drawn.
// PriceCharting's own page can't be changed, so with a currency picked in the side menu (rates.js) a strip on top
// says it is in US dollars and gives the rate.
export function PricePage({ url }) {
  const [loaded, setLoaded] = useState(null);
  const { rate } = useCurrency();
  const usd = rate("USD");
  return (
    <div className="flex h-full w-full flex-col">
      {usd && (
        <p className="flex shrink-0 items-center gap-1.5 border-b bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <Info className="size-3.5 shrink-0" aria-hidden="true" />
          This page is in US dollars · {usd}
        </p>
      )}
      <div className="relative min-h-0 w-full flex-1 overflow-hidden bg-white">
        <iframe
          key={url}
          title="PriceCharting page of the card"
          src={url}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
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
