import { useState } from "react";
import { TabLoading } from "./LoadingScreen";

// A card's PriceCharting page inside the app. It fills its box; the binder animation shows until the page has drawn.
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
        // the page reports "loaded" a moment before it draws, so hold the loading screen briefly
        onLoad={() => setTimeout(setLoaded, 2000, url)}
        className="absolute inset-0 h-full w-full border-0"
      />
      {loaded !== url && <TabLoading overlay />}
    </div>
  );
}
