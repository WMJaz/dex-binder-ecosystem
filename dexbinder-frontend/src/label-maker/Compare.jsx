import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BookmarkCheck, Camera, ChevronLeft, ChevronRight, ExternalLink, Eye, GripVertical, Info, Loader2, Plus, RefreshCw, Scale, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { CardImage, ConfirmDialog, FixLink, StickyStrip } from "./Collection";
import { HoldButton } from "./HoldButton";
import { TabBar } from "./TabBar";
import { chartingFix, defaultLink, samePage } from "./pricecharting";
import { CollectionPicker } from "./Picker";
import { VersionBadge } from "./VersionPicker";
import { versionName } from "./versions";
import { shopPrices } from "./MarketPrices";
import { getCard } from "./cardstore";
import { formatMoney, rateDay, refreshRates, useCurrency } from "./rates";
import { MAX, fromCollection, inList } from "./compare";
import Lightbox from "./Lightbox";
import SortableLabels from "./SortableLabels";
import { PricePanel } from "./PricePage";
import { priceKey } from "./pcprices";
import { useBackLayer } from "./back";
import { CompareMenuIcon } from "./menuIcons";
import { FramePage } from "./FramePage";
import { usePricePages } from "./pricepages";
import { FixRow as CollectrFixRow, collectrSite } from "./CollectrTab";
import { useSwipeTabs } from "./Swipe";
import { FoldHandle, FoldRows, useFold } from "./Fold";
import { clearCollectrFix, collectrOf, setCollectrFix, useCollectrFixes } from "./collectr";

// Price Compare: up to five cards, side by side. The list is filled like the Slab Label Maker's: Find card, Scan, or
// cards from your collection. Compare shows them ranked by price (phone) or as columns (computer), with TCGplayer's
// and Cardmarket's prices (from TCGdex) in the currency picked in the side menu. PriceCharting's prices can't be read
// by the app (another site's page, its API is paid), and its pages no longer open inside other apps (V 1.12.5): the
// PriceCharting tab and a card's window show its address, a button to it and the prices you noted from it.

const isNum = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
const keyOf = (e) => `${e.lang}/${e.cardId}`;
const sub = (e) => [e.set, e.number && `#${e.number}`].filter(Boolean).join(" · ");

// Prices in one money for comparing: the currency picked in the side menu, or US dollars on Default (Cardmarket's
// euros converted with the same rates). conv gives null when it can't be converted (no rates yet).
function useCompareMoney() {
  const cur = useCurrency();
  const to = cur.code || "USD";
  const rates = cur.kept?.rates;
  const conv = (v, u) => (!isNum(v) ? null : u === to ? v : rates && isNum(rates[u]) && isNum(rates[to]) ? (v * rates[to]) / rates[u] : null);
  // a price as shown: converted when it can be, the shop's own price kept with it
  const show = (v, u, site) => {
    if (!isNum(v)) return null;
    const c = conv(v, u);
    return c === null ? { amount: v, unit: u, from: null, site, raw: true } : { amount: c, unit: to, from: u === to ? null : { v, u }, site };
  };
  return { to, code: cur.code, kept: cur.kept, show };
}

// Each card's TCGdex answer: the kept copy (offline too), asked again when old (cardstore.js)
function usePrices(list, online, again) {
  const [got, setGot] = useState({}); // key -> { status: loading | done | error, card }
  const wanted = list.filter((e) => e.cardId).map(keyOf).join("|");
  useEffect(() => {
    let live = true;
    for (const e of list) {
      if (!e.cardId) continue;
      const k = keyOf(e);
      setGot((g) => (g[k]?.status === "done" && !again ? g : { ...g, [k]: { status: "loading" } }));
      getCard(e.cardId, e.lang).then(
        (card) => live && setGot((g) => ({ ...g, [k]: { status: "done", card } })),
        () => live && setGot((g) => (g[k]?.status === "done" ? g : { ...g, [k]: { status: "error" } })),
      );
    }
    return () => {
      live = false;
    };
  }, [wanted, online, again]); // eslint-disable-line react-hooks/exhaustive-deps
  return got;
}

// ---- The list (before comparing)
// onDetails(entry): the card's own details window (App: yours, or "Not in your collection")
// onMove(id, overId): a card dragged to another place in the list (as the Slab Label Maker's labels)
// onLink(id, url): "Wrong card? Fix it" saved the right PriceCharting page for a card in the list; onResetLink(cardId,
// version, url): its "Use default page" (App)
export default function ComparePage({ list, collection, online, wide, onFind, onAddMany, onRemove, onClear, onDetails, onMove, onLink, onResetLink }) {
  const [comparing, setComparing] = useState(false);
  const [started, setStarted] = useState(false); // Compare was pressed: its screen stays (hidden) while the list is edited
  const [picking, setPicking] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [shot, setShot] = useState(null); // the card whose picture is shown big
  const free = MAX - list.length;
  const canCompare = list.length >= 2;
  // the compare screen is made again when cards are added or taken out, so its PriceCharting pages belong to this
  // list; a new order alone keeps it (and its loaded pages)
  const listKey = list
    .map((e) => e.id)
    .sort()
    .join("|");
  const showing = comparing && canCompare;

  // The bottom bar, fixed at the bottom of the screen like My Binder's and My Dex's: Compare on top, then
  // Find card, Scan and My collection (icons only). Gone on the compare screen; when the list is full only Compare stays
  const hasBar = !showing && (list.length > 0 || free > 0);
  const barRef = useRef(null);
  const [barH, setBarH] = useState(0); // the space kept under the list so its end can scroll clear of the bar
  useEffect(() => {
    const el = barRef.current;
    if (!el || typeof ResizeObserver === "undefined") return setBarH(el ? el.offsetHeight : 0);
    const ro = new ResizeObserver(() => setBarH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasBar]); // the bar comes and goes
  const iconBtn = "h-12 px-1 [&_svg:not([class*='size-'])]:size-6";
  const addBar = hasBar && (
    <div ref={barRef} className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 backdrop-blur lg:left-64" data-bar="compare">
      <div className="mx-auto max-w-xl space-y-2 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        {list.length > 0 && (
          <>
            <Button className="h-12 w-full text-base font-extrabold" disabled={list.length < 2} onClick={() => {
                setComparing(true);
                setStarted(true);
                scrollTo({ top: 0 }); // the compare screen starts at the top, not where the list was scrolled
              }} data-tour="compare-go">
              <Scale /> {list.length < 2 ? "Compare" : `Compare ${list.length} cards`}
            </Button>
            {list.length < 2 && <p className="-mt-1 text-center text-xs text-muted-foreground">Add one more card to compare.</p>}
          </>
        )}
        {free > 0 && (
          <div className="grid grid-cols-[6fr_2fr_2fr] gap-2" data-tour="compare-find">
            <Button className="h-12 text-base font-bold" disabled={!online} onClick={() => onFind("find")}>
              <Search /> Find card
            </Button>
            <Button className={iconBtn} disabled={!online} aria-label="Scan" title="Scan a card" onClick={() => onFind("scan")}>
              <Camera />
            </Button>
            <Button variant="secondary" className={iconBtn} aria-label="My collection" title="Add from My collection" onClick={() => setPicking(true)} data-tour="compare-collection">
              <BookmarkCheck />
            </Button>
          </div>
        )}
        {!online && free > 0 && <p className="text-center text-xs text-muted-foreground">Find card and Scan need internet. My collection works offline.</p>}
      </div>
    </div>
  );

  return (
    <>
    {started && canCompare && (
      <div hidden={!showing}>
        <CompareView key={listKey} list={list} online={online} wide={wide} visible={showing} onBack={() => {
            setComparing(false);
            scrollTo({ top: 0 });
          }} onDetails={onDetails} onShot={setShot} onLink={onLink} onResetLink={onResetLink} />
      </div>
    )}
    <div className="mx-auto max-w-xl space-y-3" hidden={showing}>
      {!list.length ? (
        <div className="space-y-4 rounded-xl border bg-card p-4">
          <div className="flex flex-col items-center gap-3 py-5 text-center">
            <CompareMenuIcon className="size-20" />
            <p className="text-sm text-muted-foreground">No cards yet. Add up to {MAX} cards to compare their prices, or</p>
            {/* the same as the bar's Find card, like the Slab Label Maker's "click here to add" */}
            <Button variant="link" className="-mt-2 h-11 text-base font-bold" disabled={!online} onClick={() => onFind("find")}>
              <Plus /> click here to add
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* stays at the top while the list scrolls */}
          <StickyStrip className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {list.length} of {MAX} cards
            </p>
            <HoldButton variant="ghost" size="sm" className="h-9 text-muted-foreground" onTap={() => setClearing(true)} onHold={onClear} holdText={<><Trash2 /> Holding…</>} doneText="Cleared">
              <Trash2 /> Clear list
            </HoldButton>
          </StickyStrip>
          <div role="list" aria-label="Cards to compare" className="divide-y rounded-xl border bg-card" data-tour="compare-list">
            <SortableLabels
              items={list}
              noun="card"
              onMove={onMove}
              render={(e, i, drag) => (
                <div
                  key={e.id}
                  role="listitem"
                  ref={drag.ref}
                  style={drag.style}
                  className={cn(
                    "flex items-center gap-2 bg-card p-2.5",
                    drag.placeholder && "border-2 border-dashed border-primary/50 bg-transparent",
                    drag.overlay && "scale-[1.03] cursor-grabbing rounded-xl shadow-xl ring-2 ring-primary"
                  )}
                >
                  <div className={cn("flex min-w-0 flex-1 items-center gap-2", drag.placeholder && "invisible")}>
                    {list.length > 1 && (drag.grip || drag.overlay) && (
                      <button
                        type="button"
                        {...drag.grip}
                        className={cn(
                          "-ml-1 flex h-11 w-7 shrink-0 cursor-grab touch-manipulation items-center justify-center rounded-md select-none [-webkit-touch-callout:none] hover:bg-muted active:cursor-grabbing",
                          drag.overlay ? "text-primary" : "text-muted-foreground"
                        )}
                        aria-label={`Move ${e.name || `card ${i + 1}`}`}
                        title="Drag to move (on a phone: hold, then drag)"
                      >
                        <GripVertical className="size-5" />
                      </button>
                    )}
                    <Thumb e={e} onShot={setShot} />
                    <div {...(list.length > 1 ? drag.hold : {})} className="min-w-0 flex-1 touch-manipulation select-none [-webkit-touch-callout:none]">
                      <p className="truncate text-sm font-bold">{e.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{sub(e)}</p>
                      {e.version && <VersionBadge version={e.version} className="mt-0.5" />}
                    </div>
                    {!drag.overlay && (
                      <Button variant="ghost" size="icon" className="size-11 shrink-0 text-muted-foreground" aria-label={`Remove ${e.name}`} onClick={() => onRemove(e.id)}>
                        <X />
                      </Button>
                    )}
                  </div>
                </div>
              )}
            />
            {Array.from({ length: free }, (_, i) => (
              <div role="listitem" key={`free-${i}`}>
                <button type="button" disabled={!online} onClick={() => onFind("find")} className="flex w-full items-center gap-3 p-2.5 text-left text-sm font-semibold text-muted-foreground disabled:opacity-60">
                  <span className="flex h-14 w-10 shrink-0 items-center justify-center rounded border-2 border-dashed border-muted-foreground/30">
                    <Plus className="size-4" />
                  </span>
                  Add card
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {picking && (
        <PickCards
          cards={collection.cards}
          wishes={collection.wish || []}
          list={list}
          online={online}
          onFind={() => (setPicking(false), onFind("find"))}
          onClose={() => setPicking(false)}
          onAdd={(entries) => {
            onAddMany(entries);
            setPicking(false);
          }}
        />
      )}
      {clearing && (
        <ConfirmDialog
          holdTip
          title="Clear the compare list?"
          action="Clear list"
          onConfirm={() => {
            onClear();
            setClearing(false);
          }}
          onClose={() => setClearing(false)}
        >
          <p className="text-sm">The {list.length} cards leave this list. Your collection doesn't change.</p>
        </ConfirmDialog>
      )}
      {addBar && <div style={{ height: barH }} aria-hidden />}
    </div>
    {addBar}
    {shot && <Lightbox src={shot.img} name={shot.name} caption={sub(shot)} onClose={() => setShot(null)} />}
    </>
  );
}

// A card's small picture; a tap shows it big (the same viewer as everywhere else)
function Thumb({ e, onShot, className = "h-14 w-10" }) {
  return (
    <button type="button" onClick={() => onShot(e)} disabled={!e.img} aria-label={`See ${e.name}'s picture big`} className={cn("relative block shrink-0 overflow-hidden rounded border bg-muted disabled:cursor-default", className)}>
      <CardImage key={e.img} src={e.img} plain />
    </button>
  );
}

// ---- Cards from your collection (and your Wishlist), ticked like adding cards to a binder (up to the free spaces):
// the shared window of Picker.jsx
function PickCards({ cards, wishes, list, online, onFind, onAdd, onClose }) {
  const free = MAX - list.length;
  return (
    <CollectionPicker
      kind="compare"
      title="Pick from My collection"
      note={(n, full) => (full ? `That's ${free === 1 ? "the last space" : `all ${free} spaces`} in the compare list.` : `Tap the cards to compare. ${free - n} more can be added.`)}
      cards={cards}
      wishes={wishes}
      max={free}
      already={(c) => (inList(list, fromCollection(c)) ? "In the list" : "")}
      onAdd={({ cards: got, wishes: wanted }) => onAdd([...got, ...wanted].map(fromCollection))}
      onClose={onClose}
      onFind={onFind}
      online={online}
    />
  );
}

// ---- Collectr pages (V 1.12.7), each loaded once and shown wherever it is needed: in a card's window or in the
// Collectr tab (as PriceCharting's pages were until V 1.12.5). A page lives in its own box (its own small React root,
// so its currency strip keeps what was typed) that is moved between those places with moveBefore, which keeps a
// loaded page as it is (Chrome 133 on); browsers without it load the page again after a move. Unused boxes wait in a
// hidden holder. The store belongs to one compare screen: a changed list starts a new one.
const moveTo = (parent, node) => {
  if (node.parentNode === parent) return;
  if (parent.moveBefore && node.isConnected && parent.isConnected) parent.moveBefore(node, null);
  else parent.appendChild(node);
};
const pcId = (id) => `pc:${id}`; // a card's PriceCharting page in the store (Collectr's is kept by the card's id)
const frameTitle = (id) => (id.startsWith("pc:") ? "PriceCharting page of the card" : undefined);
function usePageStore() {
  const store = useRef(null);
  if (!store.current) {
    const s = { pages: new Map(), holder: null };
    // the holder's ref: kept even while React swaps refs, so a page leaving its place always has somewhere to wait
    s.keep = (el) => {
      if (el) s.holder = el;
    };
    store.current = s;
  }
  useEffect(() => {
    const pages = store.current.pages;
    return () => {
      // after this render: a root can't be unmounted while React is rendering
      const roots = [...pages.values()].map((p) => p.root);
      pages.clear();
      setTimeout(() => roots.forEach((r) => r.unmount()));
    };
  }, []);
  return store.current;
}
function pageBox(store, id, url) {
  let p = store.pages.get(id);
  if (p && p.url !== url) {
    // its page was fixed (Wrong card? Fix it): the same box shows the new address
    p.root.render(<FramePage url={url} title={frameTitle(id)} />);
    p.url = url;
  }
  if (!p) {
    const el = document.createElement("div");
    el.className = "h-full w-full";
    el.dataset.page = id;
    const root = createRoot(el);
    root.render(<FramePage url={url} title={frameTitle(id)} />);
    p = { el, root, url };
    store.pages.set(id, p);
    if (store.holder) moveTo(store.holder, el);
  }
  return p;
}
// Where a card's page shows. active: this place has it now (only one place at a time)
function PageSlot({ store, id, url, active, className }) {
  const slot = useRef(null);
  useLayoutEffect(() => {
    if (!active || !slot.current) return;
    const p = pageBox(store, id, url);
    moveTo(slot.current, p.el);
    const here = slot.current;
    return () => {
      if (store.holder && p.el.parentNode === here && store.pages.get(id) === p) moveTo(store.holder, p.el);
    };
  }, [active, id, url, store]);
  return <div ref={slot} data-page className={className} />;
}
// A card whose Collectr page is loaded and waiting
const LoadedTag = () => <span className="shrink-0 rounded bg-[#EAF3DE] px-1.5 text-[10px] font-bold text-[#27500A] dark:bg-green-900 dark:text-green-200">page loaded</span>;

// ---- Compare
const SHOPS = [
  ["tcg", "TCGplayer"],
  ["cm", "Cardmarket"],
  ["pc", "PriceCharting"],
  ["cl", "Collectr"],
];
// On a computer (V 1.13.4) TCGplayer and Cardmarket share one tab: the table with every price
const WIDE_TABS = [["all", "All prices"], ...SHOPS.filter(([id]) => id === "pc" || id === "cl")];
const WIDE_PAGE = "h-[calc(100dvh-19.5rem)]"; // a site's page there: what the window has left under the tabs and chips

function Money({ p, big, center }) {
  if (!p) return null;
  return (
    <span className={cn("flex flex-col leading-tight", center ? "items-center" : "items-end")}>
      <span className={cn("font-extrabold tabular-nums", big ? "text-base" : "text-sm")}>{formatMoney(p.amount, p.unit)}</span>
      {p.from && <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">{formatMoney(p.from.v, p.from.u)}</span>}
    </span>
  );
}

function CompareView({ list, online, wide, visible = true, onBack, onDetails, onShot, onLink, onResetLink }) {
  const [again, setAgain] = useState(0);
  const got = usePrices(list, online, again);
  const money = useCompareMoney();
  const [shop, setShop] = useState("tcg");
  const [shopSwipe, setShopSwipe] = useState(null);
  useSwipeTabs(wide ? null : shopSwipe, { tabs: SHOPS, value: shop, onChange: setShop });
  // The card window: the card on it (its id, kept after closing) and whether it is open. It stays on the page once
  // opened, only hidden, so the Collectr pages in it never load twice.
  const [current, setCurrent] = useState(null);
  const [open, setOpen] = useState(false);
  const [pcCard, setPcCard] = useState(list[0]?.id); // the card shown in the PriceCharting tab
  const [clCard, setClCard] = useState(list[0]?.id); // the card shown in the Collectr tab
  const [previewed, setPreviewed] = useState(() => new Set()); // cards whose Collectr page was asked for
  const store = usePageStore();
  const fixes = useCollectrFixes();
  const pages = usePricePages(); // Settings: the sites' pages, or your own prices
  // On a computer: the table, or a site's page with a chip per card (the same card in both sites' tabs)
  const wideTab = shop === "pc" || shop === "cl" ? shop : "all";
  const pickWide = (id) => {
    setPcCard(id);
    setClCard(id);
  };
  const openPage = (id, site) => {
    pickWide(id);
    setShop(site);
    scrollTo({ top: 0 });
  };
  const show = (id) => {
    setCurrent(id);
    setOpen(true);
  };
  useEffect(() => {
    refreshRates(false, true); // rates for comparing, also on Default (US dollars)
  }, []);

  // Each card's prices, its state, and its price for the shop on screen
  const rows = list.map((e) => {
    const g = e.cardId ? got[keyOf(e)] : { status: "done", card: null };
    const s = shopPrices(g?.status === "done" ? g.card : null, e.version);
    const tcg = s.tcg && money.show(s.tcg.market, s.tcg.unit, "TCGplayer");
    const cm = s.cm && money.show(s.cm.trend, s.cm.unit, "Cardmarket");
    const both = [tcg, cm].filter((p) => p && !p.raw);
    const low = both.length ? both.reduce((a, b) => (b.amount < a.amount ? b : a)) : null;
    const cl = collectrOf(e, e.cardId ? (g?.status === "done" ? g.card : g?.status === "error" ? null : undefined) : null, fixes); // its Collectr page
    return { e, status: e.cardId ? g?.status || "loading" : "none", s, tcg, cm, low, cl };
  });
  const priceOf = (r) => (shop === "tcg" ? r.tcg : shop === "cm" ? r.cm : null);
  // PriceCharting tab: the chosen card (in the list's order)
  const pcRow = rows.find((r) => r.e.id === pcCard) || rows[0];
  // Collectr tab: the chosen card, its page loaded at once (no Preview here)
  const clRow = rows.find((r) => r.e.id === clCard) || rows[0];
  const clLoad = pages.cl && shop === "cl" && clRow?.cl.url && online && !previewed.has(clRow.e.id) ? clRow.e.id : null;
  useEffect(() => {
    if (clLoad) setPreviewed((ids) => new Set(ids).add(clLoad));
  }, [clLoad]);
  const pcLoad = pages.pc && shop === "pc" && pcRow?.e.link && online && !previewed.has(pcId(pcRow.e.id)) ? pcId(pcRow.e.id) : null;
  useEffect(() => {
    if (pcLoad) setPreviewed((ids) => new Set(ids).add(pcLoad));
  }, [pcLoad]);
  const ranked = [...rows].sort((a, b) => (priceOf(b)?.amount ?? -1) - (priceOf(a)?.amount ?? -1));
  const priced = ranked.filter((r) => priceOf(r));
  const max = priced[0] ? priceOf(priced[0]).amount : 0;
  const units = new Set(priced.map((r) => priceOf(r).unit));
  const total = units.size === 1 ? priced.reduce((n, r) => n + priceOf(r).amount, 0) : null;
  const loading = rows.some((r) => r.status === "loading");
  const failed = rows.some((r) => r.status === "error");
  const order = wide ? rows : ranked;
  const at = order.findIndex((r) => r.e.id === current);

  const note = (
    <p className="text-xs text-muted-foreground">
      Prices in {money.code ? money.to : "US dollars"}.{money.kept && rateDay(money.kept) ? ` Rate as of ${rateDay(money.kept)}.` : ""}
      {!money.code && " Change the currency in Settings."} From TCGplayer and Cardmarket, by TCGdex.
    </p>
  );

  return (
    <div className={cn("mx-auto space-y-3", !wide && "max-w-xl")}>
      <div hidden ref={store.keep} />
      {/* Edit list (and, on a phone, the shop tabs) stay at the top while the cards scroll */}
      <StickyStrip className="space-y-3" wrap={wide ? undefined : "pb-2 mb-1!"}>
        <div className="flex items-center gap-2">
          <Button variant="ghost" className="-ml-2 h-10 px-2 font-bold" onClick={onBack}>
            <ChevronLeft /> Edit list
          </Button>
          {wide && (
            <TabBar label="Prices from" data-tour="compare-tabs" tabs={WIDE_TABS} value={wideTab} onChange={(t) => setShop(t === "all" ? "tcg" : t)} triggerClassName="px-6" />
          )}
          <span className="flex-1" />
          {loading && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Loading prices" />}
          {failed && online && (
            <Button variant="outline" size="sm" className="h-9" onClick={() => setAgain((n) => n + 1)}>
              <RefreshCw /> Try again
            </Button>
          )}
        </div>
        {!wide && (
          <TabBar label="Prices from" data-tour="compare-shops" tabs={SHOPS} value={shop} onChange={setShop} scroll />
        )}
      </StickyStrip>

      {wide && wideTab === "all" ? (
        <CompareTable rows={rows} money={money} onOpen={show} onPage={openPage} onShot={onShot} previewed={previewed} />
      ) : (
        // V 1.12.7 (phones): swipe sideways on the list for the next or previous shop
        <div ref={setShopSwipe} data-swipe-move className={cn("relative space-y-3", !wide && "min-h-[calc(100dvh-16rem)]")}>
          {shop === "pc" ? (
            <PriceChartingTab rows={rows} row={pcRow} store={store} previewed={previewed} online={online} active={!(open && current === pcRow?.e.id)} visible={visible} wide={wide} onPick={wide ? pickWide : setPcCard} onLink={onLink} onResetLink={onResetLink} />
          ) : shop === "cl" ? (
            <CollectrTab rows={rows} row={clRow} store={store} previewed={previewed} online={online} visible={visible} active={!(open && current === clRow?.e.id)} wide={wide} onPick={wide ? pickWide : setClCard} />
          ) : (
          <>
          <ul className="divide-y rounded-xl border bg-card">
            {ranked.map((r, i) => {
              const p = priceOf(r);
              const tag = priced.length > 1 && p ? (r === priced[0] ? "highest" : r === priced[priced.length - 1] ? "lowest" : "") : "";
              return (
                <li key={r.e.id} className="flex items-center gap-3 p-2.5" data-tour={i === 0 ? "compare-card" : undefined}>
                  <Thumb e={r.e} onShot={onShot} />
                  <button type="button" onClick={() => show(r.e.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`${r.e.name}: ${p ? formatMoney(p.amount, p.unit) : "no price"}. Open its prices`}>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold">{r.e.name}</span>
                        {tag && (
                          <span className={cn("shrink-0 rounded px-1.5 text-[10px] font-bold", tag === "lowest" ? "bg-[#EAF3DE] text-[#27500A] dark:bg-green-900 dark:text-green-200" : "bg-[#FCEBEB] text-[#791F1F] dark:bg-red-900 dark:text-red-100")}>{tag}</span>
                        )}
                        {pages.cl && previewed.has(r.e.id) && <LoadedTag />}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {sub(r.e)}
                      </span>
                      {r.e.version && <VersionBadge version={r.e.version} className="mt-0.5" />}
                      {p && <span className="mt-1 block h-1.5 rounded-full bg-primary" style={{ width: `${Math.max(3, (p.amount / max) * 100)}%` }} />}
                    </span>
                    {p ? <Money p={p} /> : <span className="shrink-0 text-xs text-muted-foreground">{statusText(r, online)}</span>}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              );
            })}
          </ul>
          {priced.length > 0 && total !== null && (
            <div className="flex items-baseline justify-between rounded-xl bg-muted px-3 py-2.5" data-tour="compare-total">
              <span className="text-sm font-bold">
                Total{priced.length < rows.length ? ` of ${priced.length} cards` : ""}
              </span>
              <span className="text-lg font-extrabold tabular-nums">{formatMoney(total, [...units][0])}</span>
            </div>
          )}
          <p className="text-xs text-muted-foreground">Tap a card to see every shop's price.</p>
          </>
          )}
        </div>
      )}
      {shop !== "pc" && shop !== "cl" && note}

      {at >= 0 && (
        <CardWindow
          open={open}
          rows={order}
          at={at}
          money={money}
          online={online}
          previewed={previewed}
          store={store}
          onPreview={(id) => setPreviewed((ids) => new Set(ids).add(id))}
          onMove={(i) => setCurrent(order[i].e.id)}
          onClose={() => setOpen(false)}
          onDetails={onDetails}
          onShot={onShot}
          onLink={onLink}
          onResetLink={onResetLink}
        />
      )}
    </div>
  );
}

// ---- The PriceCharting tab: a chip per card on top (the list's order), the chosen card's page below. The page
// loads as soon as its card is chosen; it is the same page as in the card's window. active: false while that
// window shows the page instead.
function PriceChartingTab({ rows, row, store, previewed, online, active, visible, wide, onPick, onLink, onResetLink }) {
  const page = usePricePages().pc && online;
  const [fixing, setFixing] = useState(null); // the card whose page is being fixed (FixLink)
  // the chosen card's chip is always in view: when the tab opens (it starts scrolled to the left), when the screen
  // comes back from Edit list, and when another chip is tapped
  const strip = useRef(null);
  const shown = useRef(false);
  const chosen = row?.e.id;
  useLayoutEffect(() => {
    const box = strip.current;
    const chip = box?.querySelector('[aria-pressed="true"]');
    if (!visible || !box || !chip) return;
    const left = chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2;
    box.scrollTo({ left: Math.max(0, left), behavior: shown.current ? "smooth" : "instant" });
    shown.current = true;
  }, [chosen, visible]);
  useEffect(() => {
    if (!visible) shown.current = false;
  }, [visible]);
  if (!row) return null;
  return (
    <div className="space-y-2">
      <div ref={strip} className="relative -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Card on screen" data-tour="compare-chips">
        {rows.map((r) => (
          <button
            key={r.e.id}
            type="button"
            aria-pressed={r.e.id === row.e.id}
            onClick={() => onPick(r.e.id)}
            className={cn(
              "flex h-11 shrink-0 items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-semibold transition-colors",
              r.e.id === row.e.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"
            )}
          >
            <span className="relative block h-8 w-6 shrink-0 overflow-hidden rounded-sm bg-muted">
              <CardImage key={r.e.img} src={r.e.img} plain />
            </span>
            <span className="max-w-36 truncate">
              {r.e.name}
              {r.e.version && rows.filter((x) => x.e.name === r.e.name).length > 1 ? ` · ${versionName(r.e.version)}` : ""}
            </span>
          </button>
        ))}
      </div>
      {fixing === row.e.id ? (
        <div className={cn("rounded-xl border", wide && "max-w-xl")} data-compare-fix>
          <FixPanel e={row.e} onLink={onLink} onResetLink={onResetLink} onDone={() => setFixing(null)} />
        </div>
      ) : !row.e.link ? (
        <div className="space-y-3 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          <p>No PriceCharting page for this card.</p>
          {onLink && (
            <Button variant="secondary" className="h-11 font-bold" onClick={() => setFixing(row.e.id)}>
              Add its PriceCharting page
            </Button>
          )}
        </div>
      ) : page ? (
        <>
          <p className="truncate text-xs text-muted-foreground">{[sub(row.e), row.e.version && versionName(row.e.version)].filter(Boolean).join(" · ")}</p>
          {!active ? (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Showing in the card's window.</p>
          ) : previewed.has(pcId(row.e.id)) ? (
            <PageSlot key={row.e.id} store={store} id={pcId(row.e.id)} url={row.e.link} active className={cn("min-h-96 overflow-hidden rounded-xl border", wide ? WIDE_PAGE : "h-[65dvh]")} />
          ) : (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Loading…</p>
          )}
        </>
      ) : (
        <PricePanel url={row.e.link} name={row.e.name} sub={[sub(row.e), row.e.version && versionName(row.e.version)].filter(Boolean).join(" · ")} noteKey={priceKey(row.e)} modified={fixedByHand(row.e)} className={wide ? "max-w-xl" : undefined} />
      )}
      {row.e.link && fixing !== row.e.id && onLink && <FixRow url={row.e.link} onFix={() => setFixing(row.e.id)} />}
    </div>
  );
}

// ---- The Collectr tab (V 1.12.7): a chip per card on top (the list's order), the chosen card's Collectr page below,
// loaded as soon as its card is chosen; it is the same page as in the card's window. active: false while that window
// shows the page instead.
function CollectrTab({ rows, row, store, previewed, online, visible, active, wide, onPick }) {
  const page = usePricePages().cl;
  const [fixing, setFixing] = useState(null); // the card whose page is being fixed (FixLink)
  const strip = useRef(null);
  const shown = useRef(false);
  const chosen = row?.e.id;
  useLayoutEffect(() => {
    const box = strip.current;
    const chip = box?.querySelector('[aria-pressed="true"]');
    if (!visible || !box || !chip) return;
    const left = chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2;
    box.scrollTo({ left: Math.max(0, left), behavior: shown.current ? "smooth" : "instant" });
    shown.current = true;
  }, [chosen, visible]);
  useEffect(() => {
    if (!visible) shown.current = false;
  }, [visible]);
  if (!row) return null;
  const has = previewed.has(row.e.id);
  const cl = row.cl;
  return (
    <div className="space-y-2" data-compare-collectr>
      <div ref={strip} className="relative -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Card on screen">
        {rows.map((r) => (
          <button
            key={r.e.id}
            type="button"
            aria-pressed={r.e.id === row.e.id}
            onClick={() => onPick(r.e.id)}
            className={cn(
              "flex h-11 shrink-0 items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-semibold transition-colors",
              r.e.id === row.e.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"
            )}
          >
            <span className="relative block h-8 w-6 shrink-0 overflow-hidden rounded-sm bg-muted">
              <CardImage key={r.e.img} src={r.e.img} plain />
            </span>
            <span className="max-w-36 truncate">
              {r.e.name}
              {r.e.version && rows.filter((x) => x.e.name === r.e.name).length > 1 ? ` · ${versionName(r.e.version)}` : ""}
            </span>
            {previewed.has(r.e.id) && r.e.id !== row.e.id && <span className="size-2 shrink-0 rounded-full bg-[#3f9b3f]" aria-label="page loaded" />}
          </button>
        ))}
      </div>
      {(page || !cl.url) && <p className="truncate text-xs text-muted-foreground">{[sub(row.e), row.e.version && versionName(row.e.version)].filter(Boolean).join(" · ")}</p>}
      {fixing === row.e.id ? (
        <div className={cn("rounded-xl border", wide && "max-w-xl")} data-compare-fix>
          <CollectrFixPanel e={row.e} cl={cl} onDone={() => setFixing(null)} />
        </div>
      ) : !cl.url ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{cl.status === "loading" ? "Loading…" : "No Collectr page for this card."}</p>
      ) : !page ? (
        <PricePanel site="Collectr" url={cl.url} name={row.e.name} sub={[sub(row.e), row.e.version && versionName(row.e.version)].filter(Boolean).join(" · ")} noteKey={priceKey(row.e, "cl")} modified={cl.modified} className={wide ? "max-w-xl" : undefined} />
      ) : has ? (
        <>
          {active ? (
            <PageSlot key={row.e.id} store={store} id={row.e.id} url={cl.url} active className={cn("min-h-96 overflow-hidden rounded-xl border", wide ? WIDE_PAGE : "h-[65dvh]")} />
          ) : (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Showing in the card's window.</p>
          )}
        </>
      ) : (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{online ? "Loading…" : "Collectr needs internet."}</p>
      )}
      {cl.url && fixing !== row.e.id && <CollectrFixRow url={cl.url} onFix={row.e.cardId ? () => setFixing(row.e.id) : undefined} />}
    </div>
  );
}

// Wrong card? Fix it for a card's Collectr page (the card window's panel)
function CollectrFixPanel({ e, cl, onDone }) {
  return (
    <FixLink
      card={e}
      site={collectrSite(e)}
      current={cl.url}
      defaultUrl={cl.defaultUrl}
      modified={cl.modified}
      onCancel={onDone}
      onSave={(url) => (setCollectrFix(e, url), onDone())}
      onReset={cl.defaultUrl ? () => (clearCollectrFix(e), onDone()) : undefined}
    />
  );
}

// A card in the list whose PriceCharting page was fixed by hand (✎ Modified)
function fixedByHand(e) {
  const def = defaultLink(e);
  return def ? Boolean(e.link) && !samePage(e.link, def) : Boolean(chartingFix(e.cardId, e.version));
}

// Wrong card? Fix it for a card in the list: the card window's panel, with its page now and the default one
function FixPanel({ e, onLink, onResetLink, onDone }) {
  const def = defaultLink(e);
  const modified = fixedByHand(e);
  return (
    <FixLink
      card={e}
      current={e.link}
      defaultUrl={def}
      modified={modified}
      onCancel={onDone}
      onSave={(url) => (onLink?.(e.id, url), onDone())}
      onReset={def && onResetLink ? () => (onResetLink(e.cardId, e.version, def), onDone()) : undefined}
    />
  );
}

// Under a card's PriceCharting page, as in the card window: Wrong card? Fix it | Open in browser
function FixRow({ url, onFix }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3" data-compare-fixrow>
      <button type="button" onClick={onFix} className="py-2 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
        Wrong card? Fix it
      </button>
      <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-1 py-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
        Open in browser <ExternalLink className="size-3.5" />
      </a>
    </div>
  );
}


function statusText(r, online) {
  if (r.status === "none") return "No price";
  if (r.status === "loading") return "Loading…";
  if (r.status === "error") return online ? "Couldn't load" : "Needs internet";
  return "No price";
}

// ---- Computer: the cards as columns, every price as a row. The lowest of each row is green, the highest red.
// onOpen(id): the card window. onPage(id, "pc" | "cl"): that site's tab, with this card's page
function CompareTable({ rows, money, onOpen, onPage, onShot, previewed }) {
  const pages = usePricePages();
  const lines = [
    ["TCGplayer market", (r) => r.tcg],
    ["TCGplayer low", (r) => r.s.tcg && money.show(r.s.tcg.low, r.s.tcg.unit, "TCGplayer")],
    ["Cardmarket trend", (r) => r.cm],
    ["Cardmarket 30-day avg", (r) => r.s.cm && money.show(r.s.cm.avg30, r.s.cm.unit, "Cardmarket")],
    ["Lowest", (r) => r.low],
  ];
  return (
    <div className="overflow-x-auto rounded-xl border bg-card" data-tour="compare-table">
      <table className="w-full min-w-[40rem] text-sm">
        <thead>
          <tr className="border-b">
            <th className="w-40" />
            {rows.map((r) => (
              <th key={r.e.id} className="p-2 align-top font-normal">
                <div className="mx-auto flex w-full max-w-36 flex-col items-center gap-1 text-center">
                  <Thumb e={r.e} onShot={onShot} className="h-24 w-[4.3rem]" />
                  <button type="button" onClick={() => onOpen(r.e.id)} className="flex flex-col items-center gap-1 hover:underline" aria-label={`${r.e.name}: open its prices`}>
                    <span className="line-clamp-2 text-sm font-bold">{r.e.name}</span>
                    <span className="text-xs text-muted-foreground">{sub(r.e)}</span>
                  </button>
                  {r.e.version && <VersionBadge version={r.e.version} />}
                  {pages.cl && previewed.has(r.e.id) && <LoadedTag />}
                </div>
              </th>
            ))}
            <th className="p-2 text-right align-bottom text-xs font-bold text-muted-foreground">Total</th>
          </tr>
        </thead>
        <tbody>
          {lines.map(([name, get]) => {
            const ps = rows.map(get);
            const nums = ps.filter((p) => p && !p.raw).map((p) => p.amount);
            const lo = nums.length > 1 ? Math.min(...nums) : null;
            const hi = nums.length > 1 ? Math.max(...nums) : null;
            const units = new Set(ps.filter(Boolean).map((p) => p.unit));
            const sum = ps.filter(Boolean).reduce((n, p) => n + p.amount, 0);
            const count = ps.filter(Boolean).length;
            return (
              <tr key={name} className="border-b last:border-0">
                <th scope="row" className="p-2 text-left text-xs font-semibold text-muted-foreground">{name}</th>
                {ps.map((p, i) => (
                  <td key={rows[i].e.id} className={cn("p-2 text-center", p && !p.raw && p.amount === lo && "text-[#3B6D11] dark:text-green-300", p && !p.raw && p.amount === hi && "text-[#A32D2D] dark:text-red-300")}>
                    {p ? (
                      <span className="inline-flex flex-col items-center">
                        <Money p={p} center />
                        {name === "Lowest" && <span className="text-[10px] text-muted-foreground">{p.site}</span>}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">{statusText(rows[i], true)}</span>
                    )}
                  </td>
                ))}
                <td className="p-2 text-right text-sm font-bold tabular-nums">
                  {count && units.size === 1 ? (
                    <>
                      {formatMoney(sum, [...units][0])}
                      {count < rows.length && <span className="block text-[10px] font-normal text-muted-foreground">{count} of {rows.length} cards</span>}
                    </>
                  ) : (
                    ""
                  )}
                </td>
              </tr>
            );
          })}
          <tr>
            <th scope="row" className="p-2 text-left text-xs font-semibold text-muted-foreground">PriceCharting</th>
            {rows.map((r) => (
              <td key={r.e.id} className="p-2 text-center">
                {r.e.link ? (
                  <button type="button" onClick={() => onPage(r.e.id, "pc")} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                    <Eye className="size-3.5" /> {pages.pc ? "Open page" : "View"}
                  </button>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </td>
            ))}
            <td />
          </tr>
          <tr>
            <th scope="row" className="p-2 text-left text-xs font-semibold text-muted-foreground">Collectr</th>
            {rows.map((r) => (
              <td key={r.e.id} className="p-2 text-center">
                {r.cl.url ? (
                  <button type="button" onClick={() => onPage(r.e.id, "cl")} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline" data-collectr-preview>
                    <Eye className="size-3.5" /> {pages.cl ? "Open page" : "View"}
                  </button>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </td>
            ))}
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// ---- The card window: one card's every price, its PriceCharting address and the prices you noted from it, Back /
// Next (or a swipe) to the next card in the order of the list behind it. Not a Dialog: it stays on the page when
// closed (hidden). Closing gives the focus back to what opened it.
const FOLD_MOVE = "duration-300 ease-[cubic-bezier(.3,.7,.2,1)] motion-reduce:transition-none";
function CardWindow({ open, rows, at, money, online, previewed, store, onPreview, onMove, onClose, onDetails, onShot, onLink, onResetLink }) {
  const r = rows[at];
  const [fixing, setFixing] = useState(null); // the card whose page is being fixed (FixLink)
  const [clFixing, setClFixing] = useState(null); // the card whose Collectr page is being fixed
  const box = useRef(null);
  const scroller = useRef(null);
  // a sideways swipe goes to the next or previous card: the card follows the finger, as the tabs do (Swipe.jsx)
  const [swipeBox, setSwipeBox] = useState(null);
  const cardName = (e) => (e.version && rows.filter((x) => x.e.name === e.name).length > 1 ? `${e.name} · ${versionName(e.version)}` : e.name);
  useSwipeTabs(swipeBox, {
    tabs: rows.map((x) => [x.e.id, cardName(x.e)]),
    value: r.e.id,
    onChange: (id) => onMove(rows.findIndex((x) => x.e.id === id)),
    anySize: true,
  });
  const close = useRef(onClose);
  close.current = onClose;
  useBackLayer(open); // the phone's Back closes it (back.js sends Escape)
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement; // the card tapped, to go back to
    const win = box.current;
    win?.focus({ preventScroll: true });
    // Escape closes it, but not while a window opened from it is on top (the details, the big picture): that one
    // closes first
    const onKey = (e) => {
      if (e.key !== "Escape" || document.querySelector('[role="dialog"][data-state="open"]')) return;
      close.current();
    };
    // first (capture), before a window on top closes itself on the same key and no longer looks open
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (before?.isConnected && win?.contains(document.activeElement) !== false) before.focus?.({ preventScroll: true });
    };
  }, [open]);
  useLayoutEffect(() => {
    if (open) scroller.current?.scrollTo({ top: 0 }); // each card starts at its top
  }, [at, open]);
  const go = (d) => {
    const i = at + d;
    if (i >= 0 && i < rows.length) onMove(i);
  };
  const t = r.s.tcg;
  const c = r.s.cm;
  const pages = usePricePages();
  const pcPage = pages.pc && online; // its page (a Preview loads it), else your own prices
  const pcSeen = previewed.has(pcId(r.e.id));
  const clSeen = previewed.has(r.e.id);
  // the top folds by itself while a site's page shows for this card, and opens again when none does
  const fold = useFold();
  const folded = fold.folded;
  const pageShown = Boolean((pcPage && pcSeen && r.e.link) || (pages.cl && clSeen && r.cl.url));
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    if (open && !wasOpen.current) fold.fresh(pageShown);
    else if (open) fold.auto(pageShown);
    wasOpen.current = open;
  }, [open, r.e.id, pageShown]); // eslint-disable-line react-hooks/exhaustive-deps
  const lines = [
    [`TCGplayer market${t?.kind ? ` · ${t.kind}` : ""}`, t && money.show(t.market, t.unit)],
    ["TCGplayer low", t && money.show(t.low, t.unit)],
    ["Cardmarket trend", c && money.show(c.trend, c.unit)],
    ["Cardmarket 30-day avg", c && money.show(c.avg30, c.unit)],
    ["Cardmarket lowest", c && money.show(c.low, c.unit)],
  ];
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-3" hidden={!open} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={(el) => {
          box.current = el;
          setSwipeBox(el);
        }}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`${r.e.name}: prices`}
        className="relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border bg-background shadow-lg outline-none"
      >
        <button type="button" onClick={onClose} aria-label="Close" className="absolute top-2 right-2 z-10 flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
          <X className="size-5" />
        </button>
        {/* pan-y: a sideways swipe held first isn't ours, and must not be the browser's Back gesture either */}
        <div data-swipe-move className="flex min-h-0 flex-1 touch-pan-y touch-pinch-zoom flex-col bg-background">
          {/* The card stays at the top. On a phone it folds to one small row while a site's page shows below
              (V 1.13.0), as in the other card windows: the handle does it too, and your tap wins until it closes */}
          <div className={cn("flex shrink-0 gap-3 px-4 pt-4 pb-3 transition-[padding]", FOLD_MOVE, folded ? "items-center max-sm:pt-2.5 max-sm:pb-4" : "max-sm:pb-5")} data-compare-top>
            <Thumb e={r.e} onShot={onShot} className={cn("transition-[width,height]", FOLD_MOVE, folded ? "h-[50px] w-9 rounded-[5px]" : "h-28 w-20 rounded-md")} />
            <div className="min-w-0 flex-1 pr-8">
              <h2 className={cn("text-base font-extrabold", folded && "truncate")}>{r.e.name}</h2>
              <p className={cn("text-xs text-muted-foreground", folded && "truncate")}>{[sub(r.e), folded && r.e.version && versionName(r.e.version)].filter(Boolean).join(" · ")}</p>
              <FoldRows folded={folded}>
                {r.e.version && <VersionBadge version={r.e.version} className="mt-1" />}
                {r.e.cardId && (
                  <div className="mt-2">
                    <Button variant="secondary" size="sm" className="h-9 font-bold" onClick={() => onDetails(r.e)}>
                      <Info /> View details
                    </Button>
                  </div>
                )}
              </FoldRows>
            </div>
          </div>
          <FoldHandle folded={folded} onToggle={fold.toggle} />
          <div ref={scroller} className="min-h-0 flex-1 touch-pan-y touch-pinch-zoom overflow-y-auto overscroll-contain max-sm:pt-3">
          <div className="px-4">
            {r.status !== "done" ? (
              <p className="py-3 text-sm text-muted-foreground">
                {r.status === "none" ? "This card isn't in the card database, so it has no shop prices." : statusText(r, online)}
              </p>
            ) : (
              <dl className="divide-y">
                {lines.map(([name, p]) => (
                  <div key={name} className="flex min-h-11 items-center justify-between gap-3 py-1.5">
                    <dt className="text-sm">{name}</dt>
                    <dd>{p ? <Money p={p} big /> : <span className="text-xs text-muted-foreground">No price</span>}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="flex min-h-11 items-center justify-between gap-3 border-t py-1.5">
              <span className="text-sm">PriceCharting</span>
              {!r.e.link ? (
                onLink && fixing !== r.e.id ? (
                  <Button variant="secondary" size="sm" className="h-9 font-bold" onClick={() => setFixing(r.e.id)}>
                    Add its page
                  </Button>
                ) : (
                  <span className="text-xs text-muted-foreground">No page</span>
                )
              ) : !pcPage ? null : pcSeen ? (
                <span className="text-xs font-semibold text-muted-foreground">Shown below</span>
              ) : (
                <Button size="sm" className="h-9 font-bold" onClick={() => onPreview(pcId(r.e.id))} data-pc-preview>
                  <Eye /> Preview
                </Button>
              )}
            </div>
          </div>
          {/* its PriceCharting address and the prices you noted from it (the same as the PriceCharting tab) */}
          {fixing === r.e.id ? (
            <div className="mx-4 mb-3 rounded-lg border" data-compare-fix>
              <FixPanel e={r.e} onLink={onLink} onResetLink={onResetLink} onDone={() => setFixing(null)} />
            </div>
          ) : (
            r.e.link &&
            (!pcPage || pcSeen) && (
              <>
                {pcPage ? (
                  <PageSlot key={pcId(r.e.id)} store={store} id={pcId(r.e.id)} url={r.e.link} active={open} className="mx-4 h-[60dvh] min-h-80 overflow-hidden rounded-lg border" />
                ) : (
                <PricePanel url={r.e.link} noteKey={priceKey(r.e)} modified={fixedByHand(r.e)} className="mx-4" />
                )}
                <div className="mx-4 mb-3">{onLink && <FixRow url={r.e.link} onFix={() => setFixing(r.e.id)} />}</div>
              </>
            )
          )}
          {/* Collectr (V 1.12.7): a Preview loads its page below; the same page as the Collectr tab's (never loaded twice) */}
          <div className="mx-4 flex min-h-11 items-center justify-between gap-3 border-t py-1.5" data-window-collectr>
            <span className="text-sm">Collectr</span>
            {!r.cl.url ? (
              <span className="text-xs text-muted-foreground">{r.cl.status === "loading" ? "Loading…" : "No page"}</span>
            ) : !pages.cl ? null : clSeen ? (
              <span className="text-xs font-semibold text-muted-foreground">Shown below</span>
            ) : (
              <Button size="sm" className="h-9 font-bold" disabled={!online} onClick={() => onPreview(r.e.id)}>
                <Eye /> Preview
              </Button>
            )}
          </div>
          {pages.cl && r.cl.url && !clSeen && !online && <p className="mx-4 pb-2 text-xs text-muted-foreground">Preview needs internet.</p>}
          {clFixing === r.e.id ? (
            <div className="mx-4 mb-3 rounded-lg border" data-compare-fix>
              <CollectrFixPanel e={r.e} cl={r.cl} onDone={() => (pages.cl && onPreview(r.e.id), setClFixing(null))} />
            </div>
          ) : (
            r.cl.url &&
            (!pages.cl || clSeen) && (
              <>
                {pages.cl ? (
                  <PageSlot key={r.e.id} store={store} id={r.e.id} url={r.cl.url} active={open} className="mx-4 h-[60dvh] min-h-80 overflow-hidden rounded-lg border" />
                ) : (
                  <PricePanel site="Collectr" url={r.cl.url} noteKey={priceKey(r.e, "cl")} modified={r.cl.modified} className="mx-4" />
                )}
                <div className="mx-4 mb-3">
                  <CollectrFixRow url={r.cl.url} onFix={onLink && r.e.cardId ? () => setClFixing(r.e.id) : undefined} />
                </div>
              </>
            )
          )}
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-2 border-t p-2 pb-[max(.5rem,env(safe-area-inset-bottom))]">
          <Button variant="ghost" className="h-11" disabled={at === 0} onClick={() => go(-1)} aria-label="Previous card">
            <ChevronLeft /> Back
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {at + 1} of {rows.length}
          </span>
          <Button variant="ghost" className="h-11" disabled={at === rows.length - 1} onClick={() => go(1)} aria-label="Next card">
            Next <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
