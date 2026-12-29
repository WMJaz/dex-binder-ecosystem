import { useState } from "react";
import { ExternalLink, Wifi, WifiOff } from "lucide-react";
import { cn } from "cn";
import { FixLink } from "./Collection";
import { FramePage } from "./FramePage";
import { TabLoading } from "./LoadingScreen";
import { clearCollectrFix, collectrLink, collectrSearch, sameCollectr, setCollectrFix, useCollectr } from "./collectr";

// The Collectr tab (V 1.12.7) of the card window and Find card: Collectr's page of the card in a frame (collectr.js),
// the same way the PriceCharting tab worked until V 1.12.5. It loads the first time the tab is on screen (active)
// and stays loaded behind the other tabs. Under it: Wrong card? Fix it | Open in browser. card: { cardId, lang,
// version, name, number, set }; viewOnly: someone else's shared binder (no Fix it).
export const collectrSite = (card) => ({
  name: "Collectr",
  check: collectrLink,
  search: collectrSearch(card.name),
  placeholder: "https://app.getcollectr.com/explore/product/…",
  same: sameCollectr,
});

// What Collectr's page has, for the screen without internet
const HAS = [
  ["Ungraded price", "the card as it is, not graded"],
  ["Graded prices", "PSA, BGS and CGC, grade by grade"],
  ["Price history", "a chart of how the price moved"],
];
export function CollectrOffline() {
  return (
    <div className="m-auto w-full max-w-sm space-y-3 p-5" data-collectr-offline>
      <div className="space-y-1 text-center">
        <WifiOff className="mx-auto size-7 text-muted-foreground" />
        <p className="font-extrabold">Collectr needs internet</p>
        <p className="text-sm text-muted-foreground">When you're back online, this tab shows the card's Collectr page with:</p>
      </div>
      <ul className="space-y-2 rounded-lg border bg-card p-3">
        {HAS.map(([what, hint]) => (
          <li key={what} className="flex items-start gap-2.5 text-sm">
            <Wifi className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              <b>{what}</b> <span className="text-muted-foreground">· {hint}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-center text-xs text-muted-foreground">It opens here by itself once you're online.</p>
    </div>
  );
}

// The gold note over a search (a card with no TCGplayer number)
// (fix: false where there's no Fix it, as in someone else's shared binder)
export const SearchNote = ({ fix = true }) => (
  <p className="shrink-0 border-b bg-[var(--gold)]/20 px-3 py-2 text-xs text-foreground" data-collectr-search>
    {fix ? "This is a Collectr search. Find your card there, then use “Wrong card? Fix it” below to keep its page." : "This is a Collectr search. Find the card there."}
  </p>
);

// Wrong card? Fix it | Open in browser
export function FixRow({ url, onFix, className }) {
  return (
    <div className={cn("flex min-h-10 shrink-0 items-center justify-between gap-3", className)} data-collectr-fixrow>
      {onFix ? (
        <button type="button" onClick={onFix} className="py-2 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Wrong card? Fix it
        </button>
      ) : (
        <span />
      )}
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-1 py-2 text-sm font-semibold text-primary underline-offset-4 hover:underline" data-collectr-open>
          Open in browser <ExternalLink className="size-3.5" />
        </a>
      )}
    </div>
  );
}

export function CollectrTab({ card, online = true, active, viewOnly, className }) {
  const c = useCollectr(card, online);
  const [seen, setSeen] = useState(Boolean(active));
  const [fixing, setFixing] = useState(false);
  if (active && !seen) setSeen(true);
  const fixable = !viewOnly && card.cardId;
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)} data-collectr-tab>
      {fixing ? (
        <div className="flex min-h-0 flex-1 flex-col bg-background" data-collectr-fix>
          <FixLink
            card={card}
            site={collectrSite(card)}
            current={c.url}
            defaultUrl={c.defaultUrl}
            modified={c.modified}
            onCancel={() => setFixing(false)}
            onSave={(url) => (setCollectrFix(card, url), setFixing(false))}
            onReset={c.defaultUrl ? () => (clearCollectrFix(card), setFixing(false)) : undefined}
          />
        </div>
      ) : (
        <>
          {c.search && <SearchNote fix={Boolean(fixable)} />}
          <div className="relative min-h-40 flex-1 bg-white">
            {!online ? (
              <div className="absolute inset-0 flex overflow-y-auto bg-background">
                <CollectrOffline />
              </div>
            ) : c.status === "loading" ? (
              <TabLoading />
            ) : !c.url ? (
              <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-neutral-500">No Collectr page for this card.</p>
            ) : (
              seen && (
                <div className="absolute inset-0">
                  <FramePage key={c.url} url={c.url} title="Collectr page of the card" />
                </div>
              )
            )}
          </div>
          <FixRow className="border-t px-4" url={c.url} onFix={fixable ? () => setFixing(true) : undefined} />
        </>
      )}
    </div>
  );
}
