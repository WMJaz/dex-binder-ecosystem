import { useEffect, useRef, useState } from "react";
import { BookmarkMinus, BookmarkPlus, Check, ExternalLink, Hand, Heart, Loader2, Lock, Minus, Pencil, Plus, RotateCcw, Search, Star, Tag, Trash2, Wifi, WifiOff, X, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogMedia, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "cn";
import { EmptyState } from "./EmptyState";
import { Field } from "./fields";
import { ALL_NAME, byNumber, matchCard } from "./collection";
import { Input } from "@/components/ui/input";
import Lightbox from "./Lightbox";
import { ChartingPage, LinkBox, OwnPricesButton, PricePanel } from "./PricePage";
import { usePricePages } from "./pricepages";
import { CollectrTab } from "./CollectrTab";
import { priceKey } from "./pcprices";
import { TabLoading } from "./LoadingScreen";
import { MarketPrices, loadPricing } from "./MarketPrices";
import { CardText, LegalTags, useCardText } from "./CardText";
import { VersionBadge, VersionChips, VersionPicker } from "./VersionPicker";
import { commonVersion, versionName, versionsOf } from "./versions";
import { eraOf, rarityFromCode, rarityName, savedSetDates } from "./cards";
import { SetLine } from "./SetArt";
import { binderFilters, filterCards, sortCards } from "./SortFilter";
import { PriceBox, TypePicker } from "./ForSale";
import WhereToFind, { TabRow } from "./WhereToFind";
import { TabBar } from "./TabBar";
import { cardLink } from "./label";
import { chartingFix, chartingSearch, chartingSure, chartingURL, clearChartingFix, defaultLink, samePage, setChartingFix, versionLink } from "./pricecharting";
import { SaveButton } from "./SaveButton";
import { Panel } from "./Panel";
import { HoldButton } from "./HoldButton";
import { useSetInfo } from "./cardstore";
import { FoldBar, FoldHandle, FoldRows, Shrink, useFold, usePhone } from "./Fold";
import { useSwipeTabs } from "./Swipe";
import { Preview, usePreview, useSlow } from "./BlurPreview";

// A card's picture with a loading shimmer, or its blurry preview when this device has it (previews.js), which the
// picture fades in over. No picture (or a broken one) shows the name instead, or the preview when there is one
// (offline, a picture not kept yet).
// faded: a card you don't own (My Dex). Only the picture is faded, so its loading spinner still shows clearly
export function CardImage({ src, name, number, plain, faded }) {
  const [state, setState] = useState(src ? "loading" : "none");
  const [under, setUnder] = useState(true); // the preview stays under the picture until it has faded in
  const preview = usePreview(src);
  const slow = useSlow(state === "ok", src);
  const img = useRef(null);
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth) setState("ok");
  }, []);
  useEffect(() => {
    if (state !== "ok") return;
    const t = setTimeout(() => setUnder(false), 350);
    return () => clearTimeout(t);
  }, [state]);
  if (state === "none" && preview) return <Preview src={preview} faded={faded} />;
  if (state === "none") {
    if (plain) return <span className="block size-full bg-primary/20" />; // too small for a name: a plain card
    return (
      <span className={cn("flex size-full flex-col items-center justify-center gap-1 p-1.5 text-center", faded && "opacity-50")}>
        <span className="line-clamp-3 text-[11px] leading-tight font-bold">{name || "Card"}</span>
        {number && <span className="text-[10px] text-muted-foreground">#{number}</span>}
      </span>
    );
  }
  return (
    <>
      {/* Loading: the blurry preview, or the same spinner as in Find card. The tiny pictures on binder covers only get the shimmer */}
      {preview
        ? under && slow && (
            <span className="absolute inset-0" role={plain || state === "ok" ? undefined : "status"} aria-label={plain || state === "ok" ? undefined : "Loading the card picture"}>
              <Preview src={preview} faded={faded} />
            </span>
          )
        : state === "loading" && (
            <span className="absolute inset-0 flex animate-pulse items-center justify-center bg-foreground/10" role={plain ? undefined : "status"} aria-label={plain ? undefined : "Loading the card picture"}>
              {!plain && <Loader2 className="size-6 animate-spin text-muted-foreground" />}
            </span>
          )}
      <img
        ref={img}
        src={src}
        alt=""
        loading="lazy"
        onLoad={() => setState("ok")}
        onError={() => setState("none")}
        className={cn("relative size-full object-contain", (slow || !preview) && "transition-opacity duration-300", state !== "ok" ? "opacity-0" : faded ? "opacity-35 grayscale" : "opacity-100")}
      />
    </>
  );
}

// One card in a grid. Missing cards (My Dex) are greyed out.
// price: in a For Sale binder, the card's price there ("$450"), "" for none yet (a "+ Price" tag), or null for
// none in a locked binder (no tag). owned: Advance Finder's mark for a card in your collection.
// The Favorite (★) and Wishlist (♡) markers: a small round icon in the card picture's bottom-right corner, the one
// corner nothing else uses (price top-left, copies top-right, version bottom-left)
export function Marker({ kind, className }) {
  const fav = kind === "fav";
  return (
    <span
      className={cn("flex size-6 items-center justify-center rounded-full shadow-sm", fav ? "bg-gold text-[#5c3d00]" : "bg-[#f4c0d1] text-[#72243e]", className)}
      title={fav ? "Favorite" : "On your Wishlist"}
      data-marker={kind}
    >
      {fav ? <Star className="size-3.5 fill-current" aria-hidden="true" /> : <Heart className="size-3.5 fill-current" aria-hidden="true" />}
      <span className="sr-only">{fav ? "Favorite" : "On your Wishlist"}</span>
    </span>
  );
}

// wish: a card you don't have that is on your Wishlist (greyed, with the ♡ marker). A card you have marked as a
// Favorite (card.fav) gets the ★ marker.
export function CardTile({ card, onClick, missing, selected, price, owned, wish }) {
  const sale = price !== undefined;
  const marker = !missing && card.fav ? "fav" : wish ? "wish" : null;
  return (
    <button type="button" onClick={onClick} disabled={!onClick} aria-pressed={selected} className="flex min-w-0 flex-col gap-1 text-left disabled:cursor-default">
      <span
        className={cn(
          "relative block aspect-[63/88] w-full overflow-hidden rounded-md border bg-muted",
          missing && "border-dashed border-muted-foreground/40",
          selected && "ring-3 ring-primary"
        )}
      >
        <CardImage key={card.img} src={card.img} name={card.name} number={card.number} faded={missing} />
        {card.qty > 1 && (
          <span className={cn("absolute top-1 right-1 rounded-full px-1.5 text-[11px] font-bold", sale ? "bg-primary text-primary-foreground" : "bg-gold text-[#3a2a00]")}>×{card.qty}</span>
        )}
        {sale &&
          price !== null &&
          (price ? (
            <span className="absolute top-1 left-1 max-w-[calc(100%-2.75rem)] truncate rounded-md bg-gold px-1.5 py-px text-xs font-extrabold text-[#3a2a00] shadow-sm">{price}</span>
          ) : (
            <span className="absolute top-1 left-1 rounded-md border border-dashed border-primary bg-card/95 px-1.5 text-[11px] font-bold text-primary">+ Price</span>
          ))}
        {owned && (
          <span className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-[#3f9b3f] text-xs font-extrabold text-white shadow-sm" title="In your collection">
            ✓<span className="sr-only"> In your collection</span>
          </span>
        )}
        {selected && <span className="absolute inset-0 flex items-start justify-start bg-primary/15 p-1"><span className="rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">✓</span></span>}
        {/* the version of a card you have (versions.js): every version has the same picture. In someone's shared
            binder (no "added"), only a version they set */}
        {!missing && typeof card.version === "string" && (card.version || card.added > 0) && (
          <span className={cn("absolute start-1 bottom-1 flex shadow-sm", marker ? "max-w-[calc(100%-2.25rem)]" : "max-w-[calc(100%-0.5rem)]")}>
            <VersionBadge version={card.version} />
          </span>
        )}
        {marker && <Marker kind={marker} className="absolute right-1 bottom-1" />}
      </span>
      <span className={cn("truncate text-xs font-semibold", missing && "text-muted-foreground")}>{card.name}</span>
      <span className="-mt-1 truncate text-[11px] text-muted-foreground">{missing ? `#${card.number} · ${wish ? "Wishlist" : "Missing"}` : [card.number && `#${card.number}`, card.set].filter(Boolean).join(" · ")}</span>
    </button>
  );
}

// A page's top row (My Dex's "All sets", a binder's back button, name and buttons): where it always was, and once
// the page scrolls past it, held below the top bar and the search bar on a solid strip with a line under it, so going
// back (and a binder's lock, share and edit) is always one tap away on a long page.
// wrap: classes for the strip itself (e.g. room under its last row that the page's spacing gives back)
export function StickyStrip({ className, wrap, children }) {
  const bar = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const check = () => {
      const el = bar.current;
      if (!el) return;
      const css = getComputedStyle(document.documentElement);
      const top = (parseFloat(css.getPropertyValue("--head")) || 0) + (parseFloat(css.getPropertyValue("--search")) || 0);
      // (a hidden page, like Price Compare's compare screen while you edit the list, is never stuck)
      setStuck(el.offsetParent !== null && window.scrollY > 0 && el.getBoundingClientRect().top <= top + 0.5);
    };
    check();
    addEventListener("scroll", check, { passive: true });
    addEventListener("resize", check);
    const ro = typeof ResizeObserver !== "undefined" && new ResizeObserver(check); // shown again, or grew
    if (ro) ro.observe(bar.current);
    return () => {
      removeEventListener("scroll", check);
      removeEventListener("resize", check);
      if (ro) ro.disconnect();
    };
  }, []);
  return (
    <div
      ref={bar}
      className={cn("sticky top-[calc(var(--head,0px)+var(--search,0px))] z-[9] -mx-3 border-b px-3 lg:-mx-6 lg:px-6 transition-[background-color,box-shadow]", stuck ? "bg-card shadow-sm" : "border-transparent bg-background", wrap)}
      data-stuck={stuck || undefined}
    >
      <div className={className}>{children}</div>
    </div>
  );
}

// The search bar of My Collection. It stays pinned under the header while the page scrolls.
// tools: shown beside the search box (the Sort and filter button); below: under it (the filters that are on)
// Its height goes in --search, so a bar pinned under it (My Dex's "All sets") stacks below it instead of on it.
export function SearchBar({ value, onChange, tools, below, label = "Search my cards", placeholder = "Search name, set or number" }) {
  const bar = useRef(null);
  useEffect(() => {
    const el = bar.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement.style;
    const ro = new ResizeObserver(() => root.setProperty("--search", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty("--search");
    };
  }, []);
  return (
    <div ref={bar} className="sticky top-[var(--head,0px)] z-10 -mx-3 mb-3 bg-background/95 px-3 lg:-mx-6 lg:px-6 py-2 backdrop-blur">
      <div className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          enterKeyHint="search"
          className="h-11 pr-11 pl-9 text-base md:text-sm [&::-webkit-search-cancel-button]:hidden"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && value && (e.preventDefault(), onChange(""))}
          placeholder={placeholder}
          aria-label={label}
        />
        {value && (
          <Button variant="ghost" size="icon" className="absolute top-0 right-0 size-11" onClick={() => onChange("")} aria-label="Clear search">
            <X />
          </Button>
        )}
      </div>
      {tools}
      </div>
      {below}
    </div>
  );
}

// Searching from the main list of My Dex or My Binder: every card you own that matches. From My Binder (filters:
// its Sort and filter choices) also when only filters are on, sorted the way chosen; otherwise by name.
export function SearchResults({ cards, query, onOpenCard, filters, onClearSearch, onClearFilters }) {
  const matching = cards.filter((c) => matchCard(c, query));
  const found = filters ? sortCards(filterCards(matching, filters), filters.sort) : matching.sort((a, b) => a.name.localeCompare(b.name) || a.set.localeCompare(b.set) || byNumber(a, b));
  const q = query.trim();
  const filtered = Boolean(filters && binderFilters(filters));
  const what = q ? `“${q}”${filtered ? " and your filters" : ""}` : "your filters";
  if (!found.length)
    return (
      <EmptyState
        title={q ? `No card matches “${q}”` : "No cards match your filters"}
        text={q && filtered ? "in your collection, with your filters on." : q ? "in your collection. Try a name, set or number." : "in your collection. Try fewer filters."}
        data="search"
      >
        <ClearButtons query={q} filtered={filtered} onClearSearch={onClearSearch} onClearFilters={onClearFilters} />
      </EmptyState>
    );
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground" role="status">
        {found.length} {found.length === 1 ? "card matches" : "cards match"} {what}
      </p>
      <GrowingGrid items={found} resetKey={`${query}|${JSON.stringify(filters || "")}`}>
        {(c) => <CardTile key={c.id} card={c} onClick={() => onOpenCard(c.id)} />}
      </GrowingGrid>
    </div>
  );
}

// The ways out of a search that found nothing: Clear search and/or Clear filters (whichever is on)
export function ClearButtons({ query, filtered, onClearSearch, onClearFilters }) {
  return (
    <>
      {query && onClearSearch && (
        <Button variant="outline" className="h-11 font-bold" onClick={onClearSearch}>Clear search</Button>
      )}
      {filtered && onClearFilters && (
        <Button variant="outline" className="h-11 font-bold" onClick={onClearFilters}>Clear filters</Button>
      )}
    </>
  );
}

// Searching inside one set or binder: how many match, and a way to search everything instead. where: "binder" | "set"
export function SearchCount({ shown, total, query, onAll, onClear, where = "binder" }) {
  if (!shown)
    return (
      <EmptyState title={`No card matches “${query.trim()}”`} text={`in this ${where}. Try a name, set or number.`} data="search-here">
        {onClear && (
          <Button variant="outline" className="h-11 font-bold" onClick={onClear}>Clear search</Button>
        )}
        <Button variant="link" className="h-11 font-bold" onClick={onAll}>Search all my cards</Button>
      </EmptyState>
    );
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1" role="status">
      <p className="text-sm text-muted-foreground">{`${shown} of ${total} cards match “${query.trim()}”`}</p>
      <Button variant="link" className="h-9 px-0 font-semibold" onClick={onAll}>Search all my cards</Button>
    </div>
  );
}

// Big lists: the first cards are drawn at once and the rest as you scroll near them, so 3,000 cards open as
// fast as 60. resetKey: when it changes (another binder, another search), it starts again from the top.
function useGrowing(count, resetKey, step = 60) {
  const [state, setState] = useState({ key: resetKey, n: step });
  const n = state.key === resetKey ? state.n : step;
  if (state.key !== resetKey) setState({ key: resetKey, n: step });
  const end = useRef(null);
  useEffect(() => {
    const el = end.current;
    if (!el || n >= count || !window.IntersectionObserver) return;
    const io = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setState((s) => ({ key: s.key, n: Math.min(count, s.n + step * 2) })),
      { rootMargin: "800px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [n, count, step]);
  const shown = window.IntersectionObserver ? Math.min(n, count) : count; // very old browsers: everything at once
  return [shown, shown < count ? <div ref={end} className="h-px" aria-hidden="true" /> : null];
}

// A card grid that draws big lists in batches (see useGrowing)
export function GrowingGrid({ items, resetKey, children: draw }) {
  const [n, end] = useGrowing(items.length, resetKey);
  return (
    <>
      <CardGrid>{items.slice(0, n).map(draw)}</CardGrid>
      {end}
    </>
  );
}

// On a computer, as many cards in a row as fit (V 1.13.2: the page uses the whole width), a little bigger on bigger screens
function CardGrid({ children }) {
  return <div className="grid grid-cols-3 gap-x-2.5 gap-y-3 sm:grid-cols-4 lg:grid-cols-[repeat(auto-fill,minmax(min(60px+5.6vw,200px),1fr))]">{children}</div>;
}

// The details of one card you own, full screen on a phone (like Find card), a big two-column window on a computer.
// Phone: a strip on top (picture, set, copies), a switch Details | PriceCharting | TCGplayer | Cardmarket (Details
// first), and the "Make a label" button at the bottom. Computer: the details on the left; on the right a switch
// PriceCharting | TCGplayer | Cardmarket.
// missing: the card is not in your collection yet (from My Dex's missing cards). Then there are no copies or binders,
//   and the main button adds it: { place, have, ready (its details have loaded), error, onAdd }.
// note: a short message on top, e.g. right after a missing card was added.
// When a card came into your collection: "Dec 21, 2026, 5:36 AM"
const addedAt = (t) => (t > 946684800000 /* after 2000: a real date, not a broken one */ ? new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "");

// The card's info: set, number, year, rarity, language, illustrator and (cards you own) when you added it.
// Cards saved before these were kept get them from the short line ("#238/191 · 2024 · English") and the
// rarity code; rows with nothing to say are left out.
// version: the Version row (a card you have, or one shared with you), or nothing
// raw: TCGdex's card kept on this device (cardstore.js): fills in what the saved card lacks, offline too
function CardFacts({ card, owned, legal, version, raw }) {
  const parts = String(card.s2 || "").split("·").map((p) => p.trim()).filter(Boolean);
  const official = raw?.set?.cardCount?.official || card.official;
  const number = card.number || raw?.localId || "";
  const facts = [
    ["Set", card.set && <SetLine setId={card.setId} lang={card.lang} name={card.set} />],
    ["Era", eraOf(card.setId, card.lang)],
    ["Number", parts.find((p) => p.startsWith("#")) || (number ? `#${number}${official && /^\d+$/.test(number) ? `/${official}` : ""}` : "")],
    ["Version", version],
    ["Year", card.year || parts.find((p) => /^\d{4}$/.test(p)) || (card.setId && savedSetDates()[`${card.lang}:${card.setId}`]?.slice(0, 4))],
    ["Rarity", card.rarityName || rarityFromCode(card.rarity) || (raw?.rarity ? rarityName(raw.rarity) : "")],
    ["Language", parts.find((p) => /^(English|Japanese)$/i.test(p)) || (card.cardId ? (card.lang === "ja" ? "Japanese" : "English") : "")],
    ["Illustrator", card.illustrator || raw?.illustrator],
    ["Legal", legal],
    ["Added", owned ? addedAt(card.added) : ""],
  ].filter(([, v]) => v);
  // Same look as Find card's details: the card's name in big letters, then a plain list, no box
  return (
    <div>
      <p className="text-lg leading-tight font-extrabold break-words">{card.name}</p>
      {facts.length > 0 && (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm" aria-label="Card info">
          {facts.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="min-w-0 font-semibold break-words">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

// The PriceCharting tab without internet: what the page will show once back online
const PC_HAS = [
  ["Ungraded (raw) price", "the card as it is, not graded"],
  ["Graded prices", "PSA, BGS, CGC and more, grade by grade"],
  ["Price history", "a chart of how the price moved"],
  ["POP report", "how many copies were graded at each grade (on cards that have one)"],
  ["Recent sales", "what the card actually sold for"],
];
function PriceChartingOffline() {
  return (
    <div className="m-auto w-full max-w-sm space-y-3 p-5">
      <div className="space-y-1 text-center">
        <WifiOff className="mx-auto size-7 text-muted-foreground" />
        <p className="font-extrabold">PriceCharting needs internet</p>
        <p className="text-sm text-muted-foreground">When you're back online, this tab links the card's PriceCharting page, which has:</p>
      </div>
      <ul className="space-y-2 rounded-lg border bg-card p-3">
        {PC_HAS.map(([what, hint]) => (
          <li key={what} className="flex items-start gap-2.5 text-sm">
            <Wifi className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              <b>{what}</b> <span className="text-muted-foreground">· {hint}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// sale: opened from a For Sale binder: { binder, onPrice(price | null), onCurrency } (its price box, ForSale.jsx).
// lockedHere: opened from a locked binder: no copies buttons, price editing or taking it out.
// viewOnly: someone else's shared binder ({ copies: show the number }): only the card, its price and the price tabs.
// "Open in browser": the card's page, or a PriceCharting search when the app isn't sure of the address
// (a set PriceCharting names in its own way, or one newer than the app's list). A page fixed by hand is sure.
function browserLink(card, link) {
  if (/search-products/.test(link)) return link;
  if (card.lang === "ja" || !card.setId) return link;
  const c = { id: card.cardId, name: card.name, localId: card.number, set: { id: card.setId, name: card.set } };
  return link !== chartingURL(c) || chartingSure(c) ? link : chartingSearch(card.name, card.number, card.set);
}

// The box for a card's right PriceCharting page: search for it there, copy its link, paste it here. Also Find card's
// and Price Compare's "Wrong card? Fix it" (one way to fix a page everywhere). V 1.11.10: "Link to PriceCharting" (LinkBox: the page in
// use, Default or ✎ Modified), the price boxes' Save (a check that draws itself), and "Use default page" (the arrow
// winds back) when it's Modified. current: the page in use; defaultUrl: the app's own page ("" unknown); modified:
// a page fixed by hand is in use; onReset: back to the default page (none when it can't be made)
const quick = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const short = (url) => (url || "").replace(/^https?:\/\/(www\.)?/, "");
// site (V 1.12.7): which site's page is fixed. PriceCharting unless given: { name, check(link) → { url } | { msg },
// search: its search for the card, placeholder, same(a, b) }
const PC_SITE = (card) => ({
  name: "PriceCharting",
  check: cardLink,
  search: chartingSearch(card.name, card.number, card.set),
  placeholder: "https://www.pricecharting.com/game/…",
  same: samePage,
});
export function FixLink({ card, current, defaultUrl, modified, onCancel, onSave, onReset, site: given }) {
  const site = given || PC_SITE(card);
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState("");
  const [step, setStep] = useState(""); // "saved" | "rewind" | "reset": the animation playing
  const [asking, setAsking] = useState(false); // Use default page's question
  // what waits for the animation to finish; closing the window first still saves (or resets) at once
  const pending = useRef(new Map());
  useEffect(
    () => () => {
      const waiting = pending.current;
      waiting.forEach((f, t) => (clearTimeout(t), f()));
      waiting.clear();
    },
    []
  );
  const later = (ms, f) => {
    const t = setTimeout(() => (pending.current.delete(t), f()), quick() ? 0 : ms);
    pending.current.set(t, f);
  };
  const busy = Boolean(step);
  const save = () => {
    if (busy) return;
    const r = site.check(value);
    if (!r.url) return setMsg(r.msg || "Paste the card's link first.");
    setStep("saved");
    later(1000, () => onSave(r.url)); // the check draws itself first
  };
  const reset = () => {
    if (busy) return;
    setStep("rewind");
    later(600, () => setStep("reset")); // the arrow winds back, then: Back to default
    later(1300, onReset);
  };
  const isModified = step === "saved" || (modified && step !== "reset");
  const shown = step === "saved" ? site.check(value).url : step === "reset" ? defaultUrl : current;
  // Use default page (V 1.12.6): a tap asks first; holding 1.5 s switches back at once (HoldButton)
  const resetButton = modified && onReset && step !== "saved" && (
    <div className="mt-2 flex justify-end">
      <HoldButton
        variant="outline"
        size="sm"
        className={cn("h-9 font-bold text-primary", step === "reset" && "bg-muted text-muted-foreground")}
        onTap={() => !busy && setAsking(true)}
        onHold={reset}
        holdText="Keep holding to reset…"
        doneText="Default"
        aria-disabled={busy || undefined}
        data-fix-reset={step || "ready"}
      >
        {step === "reset" ? (
          <>
            <Check /> Back to default
          </>
        ) : (
          <>
            <RotateCcw className={cn(step === "rewind" && "fix-rewind")} /> Use default page
          </>
        )}
      </HoldButton>
      {asking && (
        <ConfirmDialog holdTip icon={<RotateCcw />} title={`Use the default ${site.name} page?`} action="Use default" onClose={() => setAsking(false)} onConfirm={() => (setAsking(false), reset())}>
          Your fixed link is replaced with the app's own page for this card and version. Your copies in My Collection and Price Compare follow.{site.name === "PriceCharting" ? " Labels you made keep their link." : ""}
        </ConfirmDialog>
      )}
    </div>
  );
  // The panel scrolls when it's taller than the space it has (a phone's card window): it starts at the top then,
  // and is centered only when it fits (auto margins in a scrolling column)
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto" data-fix-scroll>
      <div className="mx-auto my-auto w-full max-w-sm space-y-3 p-5 text-sm">
        <p className="text-base font-extrabold">Link the right {site.name} page</p>
        {shown && (
          <LinkBox
            fix
            site={site.name}
            url={shown}
            modified={isModified}
            extra={
              <>
                {isModified && defaultUrl && !site.same(shown, defaultUrl) && <p className="mt-1 font-mono text-[11px] leading-snug break-all text-muted-foreground">Default: {short(defaultUrl)}</p>}
                {resetButton}
              </>
            }
          />
        )}
        <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
          <li>Find your card on {site.name}.</li>
          <li>Open it, copy its link, and paste it here.</li>
        </ol>
        <Button asChild variant="secondary" className="h-11 w-full font-bold">
          <a href={site.search} target="_blank" rel="noreferrer">
            <Search /> Find it on {site.name}
          </a>
        </Button>
        <Field
          label={`The card's ${site.name} link`}
          type="url"
          inputMode="url"
          value={value}
          onChange={(e) => (setValue(e.target.value), setMsg(""))}
          placeholder={site.placeholder}
          error={msg}
          disabled={busy}
        />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-11" onClick={onCancel} disabled={busy}>Cancel</Button>
          <SaveButton mode={step === "saved" ? "done" : value.trim() ? "save" : "idle"} label="Save" savedLabel=" " className="h-11" onClick={save} />
        </div>
      </div>
    </div>
  );
}

export function CardSheet({ card, binders = [], binderId, lockedHere, viewOnly, online = true, missing, sale, onClose, onQty, onBinder, onLabel, onRemove, onLeaveBinder, onInfo, onLink, onResetLink, onVersion, onFav }) {
  const [confirm, setConfirm] = useState(false);
  const [leaving, setLeaving] = useState(false); // Remove from this binder asks first (V 1.12.0)
  // "Wrong card? Fix it": the right PriceCharting page, pasted by hand (kept for this card in this browser)
  const [fixing, setFixing] = useState(false);
  const [fixed, setFixed] = useState("");
  const [zoom, setZoom] = useState(false);
  // A card saved before rarity names and illustrators were kept: look them up once (the same answer the
  // TCGplayer and Cardmarket tabs use) and save them with the card
  useEffect(() => {
    if (missing || !onInfo || !card.cardId || (card.illustrator && card.rarityName && card.category)) return;
    let live = true;
    loadPricing(card.cardId, card.lang)
      .then(({ info = {} }) => {
        const patch = {};
        if (!card.illustrator && info.illustrator) patch.illustrator = info.illustrator;
        if (!card.rarityName && info.rarityName) patch.rarityName = info.rarityName;
        if (!card.category && info.category) Object.assign(patch, { category: info.category, types: info.types || [] });
        if (live && Object.keys(patch).length) onInfo(patch);
      })
      .catch(() => {}); // offline or not found: the info shows what is already known
    return () => {
      live = false;
    };
  }, [card.id, online]); // eslint-disable-line react-hooks/exhaustive-deps
  // What's printed on the card and its legality, from the same TCGdex answer (CardText.jsx)
  const cardInfo = useCardText(card.cardId, card.lang, online);
  // Before the card's own copy is here (never opened, or offline): what its set's small file knows (cardstore.js)
  const setInfo = useSetInfo(card.setId, card.lang, online);
  const fromSet = setInfo?.cards?.[card.number];
  const shown = fromSet
    ? {
        ...card,
        official: setInfo.official || 0, // the printed set size, for "#050/191" (setCount counts secret rares too)
        rarityName: card.rarityName || rarityFromCode(card.rarity) || rarityName(fromSet[0] || ""),
        illustrator: card.illustrator || fromSet[1] || "",
      }
    : card;
  const legalState =
    cardInfo.status !== "done" && fromSet && (fromSet[2] || card.lang !== "ja") && (card.lang === "ja" || fromSet[3] === 2 || cardInfo.status !== "loading") // not Standard: waits for the card, a newer print may make it legal
      ? { status: "done", data: { mark: fromSet[2] || "", legal: card.lang === "ja" ? null : { standard: fromSet[3] === 2, expanded: fromSet[3] >= 1 } } }
      : cardInfo;
  // A card you don't own: the version to add (versions.js), the most common one until another is picked
  const [pickedVersion, setPickedVersion] = useState(null);
  const addVersion = pickedVersion ?? (cardInfo.raw ? commonVersion(versionsOf(cardInfo.raw)) : "");
  // a card you don't own yet: the page of the version picked to add (PriceCharting has reverse holo pages)
  const link = fixed || (missing ? chartingFix(card.cardId, addVersion) || versionLink(card.link, addVersion) : card.link);
  // Wrong card? Fix it: the default page of this card and version, and whether a page fixed by hand is in use
  const pageVersion = missing ? addVersion : card.version || "";
  const pageDefault = defaultLink({ ...card, version: pageVersion });
  const pageModified = pageDefault ? Boolean(link) && !samePage(link, pageDefault) : Boolean(chartingFix(card.cardId, pageVersion));
  // A card you have: its Version row, tapped to change it (not in a locked binder, nor a shared one)
  const [choosing, setChoosing] = useState(false);
  const canChange = !missing && !viewOnly && !lockedHere && onVersion;
  const versionRow = !missing && (card.version || canChange) && (
    <span className="flex flex-wrap items-center gap-1.5">
      <VersionBadge version={card.version} />
      {card.version && <span>{versionName(card.version)}</span>}
      {canChange && (
        <button type="button" onClick={() => setChoosing(true)} className="inline-flex items-center gap-1 rounded text-sm font-bold text-primary underline-offset-2 hover:underline">
          <Pencil className="size-3.5" /> {card.version ? "Change" : "Pick the version"}
        </button>
      )}
    </span>
  );
  const [view, setView] = useState("details"); // phone: which tab is on screen (details | where | a price page)
  const [side, setSide] = useState("details"); // computer: the left side's tab (details | where)
  const [market, setMarket] = useState("price"); // the price page on screen: price (PriceCharting) | tcg | cm
  const pages = usePricePages();
  const wideSheet = !usePhone(); // both sides on screen
  const [ownView, setOwnView] = useState(false); // a shared binder: the owner's prices instead of PriceCharting's page
  const hasOwn = Boolean(viewOnly && card.pc && Object.keys(card.pc).length);
  const inside = binders.find((b) => b.id === binderId);
  const MARKETS = [["price", "PriceCharting"], ["collectr", "Collectr"], ["tcg", "TCGplayer"], ["cm", "Cardmarket"]];
  const isPrice = MARKETS.some(([v]) => v === view);
  // V 1.12.7 (phones): the top folds, by the handle on any tab, and by itself on the price tabs until you tap the handle (Fold.jsx)
  const sheet = useRef(null);
  const bigPic = useRef(null);
  const smallPic = useRef(null);
  const fold = useFold({ big: bigPic, small: smallPic, box: sheet });
  const show = (v) => {
    setView(v);
    if (MARKETS.some(([m]) => m === v)) setMarket(v);
    fold.auto(MARKETS.some(([m]) => m === v)); // not after you tapped the handle in this window
  };
  const badge = !missing && (!viewOnly || viewOnly.copies) ? card.qty : null; // copies, on the small picture
  // V 1.12.7 (phones): swipe sideways on a tab's content for the next or previous tab (Swipe.jsx)
  const phoneTabs = [["details", "Details"], ["where", "Where to find"], ...MARKETS];
  const [swipeBox, setSwipeBox] = useState(null);
  useSwipeTabs(swipeBox, { tabs: phoneTabs, value: view, onChange: show });

  const locks = binders.filter((b) => b.locked && b.cards.includes(card.id)); // locked binders this card is in
  const copies = lockedHere ? (
    <span className="px-2 text-lg font-bold tabular-nums">{card.qty}</span>
  ) : (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" className="size-10" disabled={card.qty <= 1} onClick={() => onQty(card.qty - 1)} aria-label="One copy less">
        <Minus />
      </Button>
      <span className="w-9 text-center text-lg font-bold tabular-nums" aria-live="polite">{card.qty}</span>
      <Button variant="outline" size="icon" className="size-10" disabled={card.qty >= 999} onClick={() => onQty(card.qty + 1)} aria-label="One copy more">
        <Plus />
      </Button>
    </div>
  );
  const label = (
    <Button className="h-12 w-full text-base font-bold" onClick={() => onLabel()}>
      <Tag /> Make a label for this card
    </Button>
  );
  // A card you don't own: add it (once its details have loaded, which needs internet), or make a label
  const addButtons = missing && (
    <>
      <Button className="h-12 w-full text-base font-bold" disabled={!missing.ready} onClick={() => missing.onAdd(addVersion)}>
        {missing.ready || !online ? <BookmarkPlus /> : <Loader2 className="animate-spin" />} Add to My Collection
      </Button>
      {!online && !missing.ready && <p className="-mt-1 text-center text-xs text-muted-foreground">Adding needs internet.</p>}
      {missing.wish &&
        (missing.wish.version !== null ? (
          <Button variant="outline" className="h-11 w-full border-[#ed93b1] bg-[#fbeaf0] text-[#72243e] hover:bg-[#f4c0d1] hover:text-[#72243e] dark:border-[#ed93b1] dark:bg-[#72243e]/40 dark:text-[#f4c0d1] dark:hover:bg-[#72243e]/60 dark:hover:text-[#f4c0d1] font-bold" onClick={() => missing.wish.onUnwish()} aria-pressed="true" data-wish="on">
            <Heart className="fill-current text-[#993556] dark:text-[#ed93b1]" /> On your Wishlist{missing.wish.version ? ` (${versionName(missing.wish.version)})` : ""} · Remove
          </Button>
        ) : (
          <Button variant="outline" className="h-11 w-full font-bold" onClick={() => missing.wish.onWish(addVersion)} aria-pressed="false" data-wish="off">
            <Heart /> Add to Wishlist{addVersion ? ` (${versionName(addVersion)})` : ""}
          </Button>
        ))}
      <Button variant="secondary" className="h-11 w-full font-bold" disabled={!missing.ready} onClick={() => onLabel(addVersion)}>
        <Tag /> Make a label for this card
      </Button>
      {/* a wanted card opened from one of your binders: out of that binder only (it stays on your Wishlist) */}
      {missing.inBinder && (
        <Button variant="ghost" className="h-11 w-full font-semibold text-destructive hover:text-destructive" onClick={() => missing.inBinder.onRemove()} data-wanted-out>
          <BookmarkMinus /> Remove from “{missing.inBinder.name}”
        </Button>
      )}
    </>
  );

  // Phone: the buttons at the bottom; folded, one row with Add (or the label) wide and the rest as icons
  const folded = fold.folded;
  const wishOn = missing?.wish && missing.wish.version !== null;
  const barItems = viewOnly
    ? []
    : !missing
      ? [{ key: "label", h: 48, el: (f) => (
          <Button className="size-full text-base font-bold" onClick={() => onLabel()}>
            <Tag /> <span>Make a label<Shrink folded={f}>&nbsp;for this card</Shrink></span>
          </Button>
        ) }]
      : [
          { key: "add", h: 48, el: (f) => (
            <Button className="size-full text-base font-bold" disabled={!missing.ready} onClick={() => missing.onAdd(addVersion)}>
              {missing.ready || !online ? <BookmarkPlus /> : <Loader2 className="animate-spin" />} <span>Add<Shrink folded={f}>&nbsp;to My Collection</Shrink></span>
            </Button>
          ) },
          !online && !missing.ready && { key: "net", h: 16, out: true, el: () => <p className="w-full text-center text-xs text-muted-foreground">Adding needs internet.</p> },
          missing.wish && { key: "wish", h: 44, el: (f) =>
            wishOn ? (
              <Button variant="outline" className="size-full gap-0 border-[#ed93b1] bg-[#fbeaf0] px-0 text-[#72243e] hover:bg-[#f4c0d1] hover:text-[#72243e] dark:border-[#ed93b1] dark:bg-[#72243e]/40 dark:text-[#f4c0d1] dark:hover:bg-[#72243e]/60 dark:hover:text-[#f4c0d1] font-bold" onClick={() => missing.wish.onUnwish()} aria-pressed="true" data-wish="on">
                <Heart className="fill-current text-[#993556] dark:text-[#ed93b1]" />
                <Shrink folded={f} gap>On your Wishlist{missing.wish.version ? ` (${versionName(missing.wish.version)})` : ""} · Remove</Shrink>
              </Button>
            ) : (
              <Button variant="outline" className="size-full gap-0 px-0 font-bold" onClick={() => missing.wish.onWish(addVersion)} aria-pressed="false" data-wish="off">
                <Heart />
                <Shrink folded={f} gap>Add to Wishlist{addVersion ? ` (${versionName(addVersion)})` : ""}</Shrink>
              </Button>
            ) },
          { key: "label", h: 44, el: (f) => (
            <Button variant="secondary" className="size-full gap-0 px-0 font-bold" disabled={!missing.ready} onClick={() => onLabel(addVersion)}>
              <Tag /> <Shrink folded={f} gap>Make a label for this card</Shrink>
            </Button>
          ) },
          missing.inBinder && { key: "out", h: 44, out: true, el: () => (
            <Button variant="ghost" className="size-full font-semibold text-destructive hover:text-destructive" onClick={() => missing.inBinder.onRemove()} data-wanted-out>
              <BookmarkMinus /> Remove from “{missing.inBinder.name}”
            </Button>
          ) },
        ].filter(Boolean);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        ref={sheet}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="inset-0 m-auto flex h-dvh max-h-dvh w-full max-w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:h-[92vh] sm:max-w-5xl sm:rounded-xl"
      >
        <div className="flex shrink-0 items-center gap-2 px-4 pt-3 pb-2 pr-12">
          {/* folded (phone): the card's picture, small, with your copies on it */}
          <span
            ref={smallPic}
            aria-hidden="true"
            data-fold-small
            className={cn("relative shrink-0 transition-[width,height,margin] duration-300 ease-[cubic-bezier(.3,.7,.2,1)] motion-reduce:transition-none sm:hidden", folded ? "h-[50px] w-9" : "-mr-2 h-0 w-0")}
          >
            <span className="absolute inset-0 overflow-hidden rounded-[5px] border bg-muted">
              <CardImage key={card.img || "none"} src={card.img || ""} name={card.name} number={card.number} />
            </span>
            {badge != null && folded && (
              <span className="absolute -right-2 -bottom-1.5 rounded-full border-2 border-background bg-primary px-1.5 py-0.5 text-[11px] leading-none font-extrabold text-primary-foreground tabular-nums" data-fold-qty>
                ×{badge}
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-lg leading-tight font-extrabold">{card.name}</DialogTitle>
            <DialogDescription className="truncate text-sm">{[card.set || "No set", card.s2].filter(Boolean).join(" · ")}</DialogDescription>
          </div>
          {/* a card you have: Favorite on or off (Favorites binder, first in every binder) */}
          {!missing && !viewOnly && onFav && (
            <Button
              type="button"
              variant="outline"
              className={cn("h-9 shrink-0 gap-1.5 rounded-full px-3 font-bold", card.fav && "border-gold bg-gold text-[#3a2a00] hover:bg-gold/85 hover:text-[#3a2a00] dark:border-gold dark:bg-gold dark:hover:bg-gold/85")}
              aria-pressed={Boolean(card.fav)}
              onClick={() => onFav(!card.fav)}
              data-tour="card-fav"
            >
              <Star className={cn("size-4", card.fav && "fill-current")} /> Favorite
            </Button>
          )}
        </div>

        <div ref={setSwipeBox} className="relative flex min-h-0 flex-1 flex-col sm:grid sm:grid-cols-[300px_minmax(0,1fr)] sm:border-t">
          {/* Left: the card and what you do with it */}
          <div className={cn("flex min-h-0 flex-col gap-3 px-4 pb-3 sm:overflow-y-auto sm:border-r sm:pt-4", isPrice ? "shrink-0" : "flex-1 overflow-y-auto", view === "where" && "max-sm:pb-0", side === "where" && "sm:pb-0")}>
            <FoldRows folded={folded}>
            <div className="flex items-center gap-3 sm:flex-col sm:items-stretch">
              {card.img ? (
                <button
                  ref={bigPic}
                  data-fold-pic
                  type="button"
                  onClick={() => setZoom(true)}
                  className="relative block aspect-[63/88] w-20 shrink-0 cursor-zoom-in overflow-hidden rounded-md border bg-muted sm:mx-auto sm:w-full sm:max-w-[220px]"
                  aria-label={`View the picture of ${card.name} bigger`}
                >
                  <CardImage key={card.img} src={card.img} name={card.name} number={card.number} />
                  <span className="absolute right-1 bottom-1 rounded-full bg-black/60 p-1 text-white">
                    <ZoomIn className="size-3.5" />
                  </span>
                </button>
              ) : (
                <span ref={bigPic} data-fold-pic className="relative block aspect-[63/88] w-20 shrink-0 overflow-hidden rounded-md border bg-muted sm:mx-auto sm:w-full sm:max-w-[220px]">
                  <CardImage src="" name={card.name} number={card.number} />
                </span>
              )}
              {viewOnly ? (
                viewOnly.copies && (
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:rounded-lg sm:border sm:p-2 sm:pl-3">
                    <span className="text-sm font-semibold">Copies</span>
                    {copies}
                  </div>
                )
              ) : missing ? (
                <span className="self-center rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground sm:mx-auto">Not in your collection</span>
              ) : (
                <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:rounded-lg sm:border sm:p-2 sm:pl-3">
                  <span className="text-sm font-semibold">Copies</span>
                  {copies}
                </div>
              )}
            </div>
            </FoldRows>

            {/* Phone only: the handle that folds the top (V 1.12.7), then Details, Where to find and the price pages */}
            <FoldHandle folded={folded} onToggle={fold.toggle} className="-mx-4 mt-1 mb-1" />
            <div className="-mx-4 shrink-0 border-b px-4 pb-3 sm:hidden">
              <TabRow tabs={phoneTabs} value={view} onChange={show} />
            </div>
            {/* Computer only: the left side's two tabs */}
            <TabBar label="Card" className="hidden sm:grid" tabs={[["details", "Details"], ["where", "Where to find"]]} value={side} onChange={setSide} />

            {/* Where to find: the phone's second tab; on a computer the left side's second tab */}
            <div data-swipe-move className={cn("flex flex-1 flex-col", view !== "where" && "max-sm:hidden", side !== "where" && "sm:hidden")}>
              {(view === "where" || side === "where") && <WhereToFind card={card} raw={cardInfo.raw} online={online} footerClass="-mx-5 -mb-1 px-5" loadingClass="-mx-4 max-sm:-mt-3 sm:min-h-40" />}
            </div>

            <div data-swipe-move className={cn("space-y-4", view !== "details" && "max-sm:hidden", side !== "details" && "sm:hidden")}>
              {lockedHere && !viewOnly && (
                <p className="flex items-center gap-2 rounded-lg border border-gold bg-gold/20 px-3 py-2 text-sm font-semibold">
                  <Lock className="size-4 shrink-0" /> “{binders.find((b) => b.id === binderId)?.name}” is locked. Unlock it to change this card there.
                </p>
              )}
              {sale && <PriceBox card={card} binder={sale.binder} locked={lockedHere} onPrice={sale.onPrice} onCurrency={sale.onCurrency} />}
              <CardFacts card={shown} owned={!missing && !viewOnly} raw={cardInfo.raw} version={versionRow} legal={card.cardId && <LegalTags state={legalState} lang={card.lang} />} />
              {canChange && <VersionPicker open={choosing} onOpenChange={setChoosing} card={cardInfo.raw} name={card.name} value={card.version || ""} onPick={onVersion} allowUnset />}
              <CardText state={cardInfo} />
              {viewOnly ? null : missing ? (
                <div className="space-y-3">
                  <div className="space-y-0.5 text-sm">
                    <p className="font-semibold">{missing.place}</p>
                    {missing.have && <p className="text-muted-foreground">{missing.have}</p>}
                  </div>
                  {missing.error && <p className="text-sm text-destructive" role="alert">{missing.error}</p>}
                  {cardInfo.raw && <VersionChips card={cardInfo.raw} name={card.name} value={addVersion} onChange={setPickedVersion} />}
                  <div className="grid gap-2 max-sm:hidden">{addButtons}</div>
                </div>
              ) : (
              <>
              <BinderChips card={card} binders={binders} onBinder={onBinder} />

              <div className="grid gap-2">
                <div className="max-sm:hidden">{label}</div>
                {inside && !lockedHere && (
                  <HoldButton variant="secondary" className="h-11" onTap={() => setLeaving(true)} onHold={onLeaveBinder}>
                    Remove from “{inside.name}”
                  </HoldButton>
                )}
                {/* a red outline (V 1.12.0); in a locked binder it stays, greyed out with a lock, with a short note under it */}
                <HoldButton
                  variant="outline"
                  className="h-11 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive disabled:border-border disabled:text-muted-foreground disabled:opacity-100 dark:border-destructive/50 dark:disabled:border-border"
                  disabled={locks.length > 0}
                  data-remove-locked={locks.length > 0 || undefined}
                  title={locks.length ? `Locked: it's in ${locks.map((b) => `“${b.name}”`).join(", ")}` : undefined}
                  aria-label={locks.length ? `Remove from collection (locked: it's in ${locks.map((b) => `“${b.name}”`).join(", ")})` : undefined}
                  onTap={() => setConfirm(true)}
                  onHold={onRemove}
                >
                  {locks.length ? <Lock /> : <Trash2 />} Remove from collection
                </HoldButton>
                {locks.length > 0 && (
                  <p className="-mt-1 text-center text-xs text-muted-foreground" data-locked-note>
                    {lockedIn(locks)}
                  </p>
                )}
                {leaving && inside && (
                  <ConfirmDialog holdTip title={`Remove “${card.name}” from “${inside.name}”?`} action="Remove" onClose={() => setLeaving(false)} onConfirm={() => (setLeaving(false), onLeaveBinder())}>
                    It stays in your collection{binders.filter((b) => b.id !== inside.id && b.cards.includes(card.id)).length ? " and its other binders" : ""}. You can undo it for a few seconds.
                  </ConfirmDialog>
                )}
                {confirm && (
                  <ConfirmDialog holdTip title={`Remove “${card.name}”?`} action="Remove" onClose={() => setConfirm(false)} onConfirm={() => (setConfirm(false), onRemove())}>
                    It also leaves every binder and My Dex{card.qty > 1 ? `, with all ${card.qty} copies` : ""}. You can undo it for a few seconds.
                  </ConfirmDialog>
                )}
              </div>
              </>
              )}
            </div>
          </div>

          {/* Right (phone: the price tabs): PriceCharting's page, or TCGplayer's or Cardmarket's prices */}
          <div data-swipe-move className={cn("min-h-0 flex-1 flex-col sm:flex", isPrice ? "flex" : "max-sm:hidden")}>
            {/* Computer only: switch between the price pages */}
            <div className="hidden shrink-0 border-b p-2 sm:block">
              <TabBar label="Prices" className="max-w-2xl" tabs={MARKETS} value={market} onChange={show} />
            </div>
            {/* Collectr (V 1.12.7): its page in a frame, loaded the first time the tab is on screen and kept */}
            <CollectrTab
              card={{ cardId: card.cardId, lang: card.lang, version: pageVersion, name: card.name, number: card.number, set: card.set }}
              online={online}
              active={market === "collectr"}
              viewOnly={Boolean(viewOnly)}
              shared={viewOnly ? { prices: card.cl, by: viewOnly.by } : undefined}
              link={link}
              className={market !== "collectr" ? "hidden" : undefined}
            />
            {(market === "tcg" || market === "cm") && (
              <div className="min-h-0 flex-1">
                <MarketPrices key={market} site={market} card={missing ? { ...card, version: addVersion } : card} online={online} />
              </div>
            )}
            {/* PriceCharting: its page in a frame, or (Settings, V 1.13.0) the prices you noted from it (PricePage.jsx) */}
            <div className={cn("flex min-h-0 flex-1 flex-col", market !== "price" && "hidden")}>
            {missing && !missing.ready && !missing.error && online ? (
              <div className="relative min-h-0 flex-1"><TabLoading /></div>
            ) : !online && missing && !link ? (
              <PriceChartingOffline />
            ) : fixing ? (
              <FixLink
                card={card}
                current={link}
                defaultUrl={pageDefault}
                modified={pageModified}
                onCancel={() => setFixing(false)}
                onSave={(url) => {
                  if (card.cardId) setChartingFix(card.cardId, url, pageVersion);
                  setFixed(url);
                  onLink?.(url);
                  setFixing(false);
                }}
                onReset={
                  pageDefault
                    ? () => {
                        // forgets the fix; your copies of this card and version (and Price Compare's) follow (App)
                        if (onResetLink) onResetLink(card.cardId, pageVersion, pageDefault);
                        else clearChartingFix(card.cardId, pageVersion);
                        setFixed(pageDefault);
                        onLink?.(pageDefault);
                        setFixing(false);
                      }
                    : undefined
                }
              />
            ) : !link ? (
              <div className="m-auto max-w-xs space-y-3 p-6 text-center text-sm text-muted-foreground">
                <p>{missing || viewOnly ? "No PriceCharting page for this card." : "No PriceCharting page for this card. Cards found with Find card get one."}</p>
                {!viewOnly && card.name && (
                  <Button variant="secondary" className="h-11 font-bold" onClick={() => setFixing(true)}>
                    Add its PriceCharting page
                  </Button>
                )}
              </div>
            ) : (
              <>
                <ChartingPage url={link} online={online} active={market === "price" && (isPrice || wideSheet)} own={ownView}>
                  <PricePanel
                    url={link}
                    sub={[card.set, card.number && `#${card.number}`, pageVersion && versionName(pageVersion)].filter(Boolean).join(" · ")}
                    noteKey={viewOnly ? null : priceKey({ lang: card.lang, cardId: card.cardId, version: pageVersion, link })}
                    modified={pageModified}
                    shared={viewOnly ? { prices: card.pc, by: viewOnly.by } : undefined}
                  />
                </ChartingPage>
                <div className="flex min-h-10 shrink-0 items-center justify-between gap-3 border-t px-4">
                  {viewOnly ? (hasOwn && pages.pc && online ? <OwnPricesButton by={viewOnly.by} own={ownView} onChange={setOwnView} /> : <span />) : (
                    <button type="button" onClick={() => setFixing(true)} className="py-2 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                      Wrong card? Fix it
                    </button>
                  )}
                  <a
                    href={browserLink(card, link)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 py-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Open in browser <ExternalLink className="size-3.5" />
                  </a>
                </div>
              </>
            )}
            </div>
          </div>
        </div>

        {/* Phone: the main action stays at the bottom */}
        {barItems.length > 0 && <FoldBar folded={folded} items={barItems} className="sm:hidden" />}

        {zoom && <Lightbox src={card.img} name={card.name} caption={[card.set, card.s2].filter(Boolean).join(" · ")} onClose={() => setZoom(false)} />}
      </DialogContent>
    </Dialog>
  );
}

// Asks for a binder name (new binder, or rename)
// type: also choose the binder's type (Collection or For Sale); onSave(name, type)
// noun: "binder", or "deck" (Deck Builder: no type to pick)
// top: tabs under the title; body: shown instead of the form (New deck's Import tab)
export function NameDialog({ title, initial = "", action, taken, onSave, onClose, type: startType, typeNote, noun = "binder", placeholder = "e.g. Eeveelutions, Card show", Picker = TypePicker, top, body }) {
  const [name, setName] = useState(initial);
  const [type, setType] = useState(startType);
  const [tried, setTried] = useState(false);
  const clean = name.trim();
  const error = !clean ? "Type a name." : clean.length > 40 ? "Keep it to 40 letters or fewer." : taken(clean) ? `You already have a ${noun} with that name.` : "";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn("gap-4 p-4 sm:p-6", !startType && "top-[30%]")}>
        <DialogTitle className="font-extrabold">{title}</DialogTitle>
        <DialogDescription className="sr-only">Type the {noun}'s name{startType && `, and pick its ${noun === "deck" ? "format" : "type"}`}.</DialogDescription>
        {top}
        {body || <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            if (!error) onSave(clean, type);
          }}
        >
          <Field label={noun === "deck" ? "Deck name" : "Binder name"} value={name} autoFocus={!startType} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={placeholder} error={tried ? error : ""} />
          {startType && <Picker value={type} onChange={setType} />}
          {typeNote && type !== startType && <p className="text-xs text-muted-foreground">{typeNote(type)}</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="h-11" onClick={onClose}>Cancel</Button>
            <Button className="h-11 font-bold">{action}</Button>
          </div>
        </form>}
      </DialogContent>
    </Dialog>
  );
}

// Under a greyed-out Remove from collection: Locked in “A” / “A” and “B” / “A” and 2 more (one line)
const lockedIn = (locks) =>
  `Locked in “${locks[0].name}”${locks.length === 2 ? ` and “${locks[1].name}”` : locks.length > 2 ? ` and ${locks.length - 1} more` : ""}`;

// The card's binders (V 1.12.0): which ones it's in, as chips, and ✎ Edit, which opens a drawer to tick binders
// (Panel.jsx: a Dialog on wide screens). A tick puts it in or takes it out at once; locked binders can't change.
function BinderChips({ card, binders, onBinder }) {
  const [editing, setEditing] = useState(false);
  const inside = binders.filter((b) => b.cards.includes(card.id));
  return (
    <section aria-label="Binders" className="space-y-2 border-t pt-3" data-card-binders>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-extrabold">Binders</h3>
        {binders.length > 0 && (
          <Button variant="ghost" size="sm" className="-my-1 -mr-2 h-9 font-bold text-primary hover:text-primary" onClick={() => setEditing(true)}>
            <Pencil /> Edit
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">{ALL_NAME}</span>
        {inside.map((b) => (
          <span key={b.id} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            {b.locked && <Lock className="size-3" aria-label="locked" />}
            {b.name}
          </span>
        ))}
      </div>
      {!binders.length && <p className="text-xs text-muted-foreground">Make a binder in My Binder to sort your cards.</p>}
      {editing && (
        <Panel
          title={`Put “${card.name}” in binders`}
          description="Tick the binders it belongs in."
          onClose={() => setEditing(false)}
          data="binders"
          footer={
            <Button className="h-11 w-full font-bold" onClick={() => setEditing(false)}>
              Done
            </Button>
          }
        >
          <div className="grid gap-2">
            {/* every card you have is in All collection: shown ticked and locked, so the list matches the tags */}
            <div
              role="checkbox"
              aria-checked="true"
              aria-disabled="true"
              aria-label={`${ALL_NAME}, always`}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 px-3 py-2 text-left text-sm opacity-60"
              data-all-row
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-md border-2 border-primary bg-primary text-primary-foreground">
                <Check className="size-3.5" strokeWidth={3} />
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold">{ALL_NAME}</span>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                <Lock className="size-3" /> Always
              </span>
            </div>
            {binders.map((b) => {
              const on = b.cards.includes(card.id);
              return (
                <button
                  key={b.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={b.locked}
                  onClick={() => onBinder(b.id, !on)}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                    on ? "border-primary/40 bg-primary/5" : "hover:bg-muted",
                    b.locked && "opacity-60"
                  )}
                >
                  <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-md border-2", on ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40")}>
                    {on && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{b.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {b.locked ? (
                      <span className="inline-flex items-center gap-1">
                        <Lock className="size-3" /> Locked
                      </span>
                    ) : (
                      `${b.type === "sale" ? "For Sale · " : ""}${b.cards.length} card${b.cards.length === 1 ? "" : "s"}`
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </Panel>
      )}
    </section>
  );
}

// Asking before something is lost (V 1.12.0: shadcn Alert Dialog). The red button says what happens; Cancel, the
// phone's Back or Escape keep everything. icon: shown at the top (a trash can by default)
// holdTip: the button that opened it can be held instead (HoldButton.jsx), so say so
export function ConfirmDialog({ title, children, action, onConfirm, onClose, icon, cancel = "Cancel", holdTip }) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent size="sm" className="gap-4 p-5" data-confirm>
        <AlertDialogHeader>
          <AlertDialogMedia className="size-12 rounded-xl bg-destructive/10 text-destructive">{icon || <Trash2 />}</AlertDialogMedia>
          <AlertDialogTitle className="font-extrabold">{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-sm text-muted-foreground">{children}</div>
          </AlertDialogDescription>
          {holdTip && (
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground sm:justify-start" data-hold-tip>
              <Hand className="size-3.5 shrink-0" /> Tip: hold the button to skip this question.
            </p>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-auto min-h-11 whitespace-normal">{cancel}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" className="h-auto min-h-11 font-bold whitespace-normal" onClick={onConfirm}>
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// A thin bar showing how much of a set you have
// A set's progress: the percentage, then the bar. Rounded down, so 100% means really complete,
// and a set with a card or two shows "<1%" instead of 0%.
// gold: the master set's bar (versions), told apart from the cards' red one
export function Progress({ have, total, gold }) {
  const exact = total ? Math.min(100, (have / total) * 100) : 0;
  const pct = Math.floor(exact);
  const label = have > 0 && pct === 0 ? "<1%" : `${pct}%`;
  return (
    <span className="flex items-center gap-2">
      <span className={cn("w-9 shrink-0 text-xs font-bold tabular-nums", pct === 100 ? "text-primary" : "text-muted-foreground")} aria-hidden="true">
        {label}
      </span>
      <span
        className="block h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={have}
        aria-valuetext={`${label} complete, ${have} of ${total} ${gold ? "versions" : "cards"}`}
      >
        <span className={cn("block h-full rounded-full", gold ? "bg-gold" : "bg-primary")} style={{ width: `${exact}%` }} />
      </span>
    </span>
  );
}
