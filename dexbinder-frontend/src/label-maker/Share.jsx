// Share a binder as a view-only link (share.js), and the page that link opens: the binder, read-only.
import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, Eye, Images, Loader2, Lock, MessageCircle, Search, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Panel } from "./Panel";
import { ChoiceBar } from "./ChoiceBar";
import { notify } from "./notify";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "cn";
import { cardDetails, loadCard } from "./cards";
import { byNumber, cardFromLabel, formatPrice, matchCard } from "./collection";
import { CardSheet, CardTile, ClearButtons, GrowingGrid } from "./Collection";
import { qrSVG } from "./label";
import { hideSplash } from "./LoadingScreen";
import { loadTrainer } from "./Trainer";
import { SharedDeck } from "./DeckShare";
import { readShare, shareLink } from "./share";
import { allPrices, priceKey } from "./pcprices";
import { makePictures, pageCount } from "./pictures";
import { versionBadge } from "./versions";
import { EmptyState } from "./EmptyState";
import { playSparkle } from "./sound";
import { SHINY, SPARKLE_DELAY, THEME_DELAY, ThemeSwitch, applyTheme } from "./ThemeSwitch";
import { useAlwaysShiny } from "./scandebug";
import { BINDER, FilterChips, SortFilterButton, SortFilterSheet, binderFilters, filterCards, rarityOf, sortCards } from "./SortFilter";

const QR_MAX = 1200; // longer links make a QR code too dense to scan off a phone screen
const OPTS = "dexShare"; // the share choices, remembered: { prices, copies, contact }
// The print tag on the pictures; none when the version isn't set
const printOf = (version) => {
  const b = versionBadge(version || "");
  return b.tone === "unset" ? null : b;
};
function loadOpts() {
  try {
    const o = JSON.parse(localStorage.getItem(OPTS) || "{}") || {};
    return {
      prices: o.prices !== false,
      copies: o.copies !== false,
      contact: typeof o.contact === "string" ? o.contact.slice(0, 120) : "",
      style: o.style === "list" ? "list" : "grid",
      per: [9, 20, 30].includes(o.per) ? o.per : 20,
    };
  } catch {
    return { prices: true, copies: true, contact: "", style: "grid", per: 20 };
  }
}
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// ---- Your side: the share sheet of one binder
// wanted: the binder's wanted cards (Wishlist cards put in it): in the link as "Wanted"
export function ShareSheet({ binder, cards, wanted = [], onLock, onClose }) {
  const [opts, setOpts] = useState(loadOpts);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const sale = binder.type === "sale";
  const set = (patch) => {
    const next = { ...opts, ...patch };
    setOpts(next);
    setCopied(false);
    try {
      localStorage.setItem(OPTS, JSON.stringify(next));
    } catch {
      /* not remembered */
    }
  };
  // made again only when something in it changes
  const sig = JSON.stringify([binder.name, binder.type, binder.currency, binder.prices, cards.map((c) => [c.id, c.cardId, c.lang, c.qty, c.name, c.set, c.number, c.version, c.fav, allPrices()[priceKey(c)], allPrices()[priceKey(c, "cl")]]), wanted.map((c) => [c.id, c.cardId, c.lang, c.version]), opts]);
  useEffect(() => {
    let live = true;
    shareLink(binder, cards, { ...opts, trainer: loadTrainer() }, wanted).then((l) => live && setLink(l));
    return () => {
      live = false;
    };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  const qr = useMemo(() => (link && link.length <= QR_MAX ? qrSVG(link) : ""), [link]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      notify({ text: "Link copied", kind: "success" });
    } catch {
      window.prompt("Copy this link:", link);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: binder.name, text: binder.wish ? "Cards I'm looking for: view my Wishlist" : `${binder.name}${sale ? " (for sale)" : ""}: view my binder`, url: link });
    } catch (e) {
      if (e?.name !== "AbortError") copy();
    }
  };
  return (
    // V 1.12.0: a drawer on a phone, a window on a wide screen (Panel.jsx)
    <Panel onClose={onClose} title={`Share “${binder.name}”`} description="A view-only link. Nobody can change anything with it." data="share" bodyClassName="space-y-3">
          {!binder.locked && onLock && (
            <div className="flex items-center gap-3 rounded-lg border border-gold bg-gold/20 py-1.5 pr-1.5 pl-3 text-sm">
              <Lock className="size-4 shrink-0" />
              <span className="flex-1">Lock it while it's shared?</span>
              <Button size="sm" variant="ghost" className="h-8 font-bold" onClick={onLock}>Lock</Button>
            </div>
          )}
          {qr ? (
            <div className="space-y-1 text-center">
              <div className="mx-auto w-52 rounded-xl border bg-white p-2" role="img" aria-label="QR code of the link" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="text-xs text-muted-foreground">Scan to view on another phone.</p>
            </div>
          ) : (
            link && <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">This binder is too big for a QR code. Share the link instead.</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" className="h-11 font-bold" disabled={!link} onClick={copy}>
              {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy link"}
            </Button>
            <Button className="h-11 font-bold" disabled={!link} onClick={navigator.share ? share : copy}>
              <Share2 /> Share…
            </Button>
          </div>
          {!binder.wish && <div className="divide-y rounded-lg border">
            {sale && (
              <label className="flex min-h-12 items-center justify-between gap-3 px-3 text-sm font-semibold">
                Show prices <Switch checked={opts.prices} onCheckedChange={(prices) => set({ prices })} />
              </label>
            )}
            <label className="flex min-h-12 items-center justify-between gap-3 px-3 text-sm font-semibold">
              Show copies (×2) <Switch checked={opts.copies} onCheckedChange={(copies) => set({ copies })} />
            </label>
          </div>}
          <div className="space-y-1">
            <label htmlFor="share-contact" className="text-sm font-semibold">Contact line <span className="font-normal text-muted-foreground">(optional)</span></label>
            <Input id="share-contact" className="h-11 text-base md:text-sm" maxLength={120} value={opts.contact} onChange={(e) => set({ contact: e.target.value })} placeholder="e.g. FB: Jas M. · Meet-ups in Makati" />
          </div>
          <p className="rounded-lg border border-gold bg-gold/15 px-3 py-2 text-xs">This is a snapshot. Changes after now need a new link. Anyone with the link can view it.</p>
          <Pictures binder={binder} cards={cards} opts={opts} set={set} />
    </Panel>
  );
}

// ---- Share as pictures (pictures.js): for posting where a link isn't enough
const fileName = (name) => name.replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim() || "Binder";
function Segments({ label, value, options, onChange }) {
  return <ChoiceBar label={label} value={value} options={options} onChange={onChange} />;
}
function Pictures({ binder, cards, opts, set }) {
  const [made, setMade] = useState(null); // { blobs, urls, sig }
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const sale = binder.type === "sale" && opts.prices;
  const sig = JSON.stringify([binder.name, binder.prices, binder.currency, cards.map((c) => [c.id, c.qty, c.img, c.name]), opts]);
  const pages = pageCount(cards.length, opts);
  useEffect(() => () => made?.urls.forEach((u) => URL.revokeObjectURL(u)), [made]);
  const fresh = made && made.sig === sig;
  const make = async () => {
    setError("");
    setBusy("Making pictures…");
    try {
      const priced = cards.filter((c) => typeof binder.prices?.[c.id] === "number");
      const sum = priced.reduce((n, c) => n + binder.prices[c.id], 0);
      const info = {
        name: binder.name,
        trainer: loadTrainer(),
        sale,
        total: sale && priced.length ? `total ${formatPrice(Math.round(sum * 100) / 100, binder.currency)}` : "",
        contact: opts.contact,
        count: opts.copies ? cards.reduce((n, c) => n + c.qty, 0) : cards.length,
        date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      };
      const list = cards.map((c) => ({
        name: c.name,
        number: c.number,
        set: c.set,
        img: c.img,
        qty: opts.copies ? c.qty : 1,
        print: printOf(c.version),
        price: sale && typeof binder.prices?.[c.id] === "number" ? formatPrice(binder.prices[c.id], binder.currency) : "",
      }));
      const blobs = await makePictures(info, list, opts, (n, of) => setBusy(`Making pictures… ${n} of ${of}`));
      if (blobs.some((b) => !b)) throw new Error("no picture");
      setMade({ blobs, urls: blobs.map((b) => URL.createObjectURL(b)), sig });
    } catch {
      setError("The pictures couldn't be made. Check your internet and try again.");
    }
    setBusy("");
  };
  const files = () =>
    made.blobs.map((b, i) => new File([b], `${fileName(binder.name)}${made.blobs.length > 1 ? ` ${i + 1} of ${made.blobs.length}` : ""}.jpg`, { type: "image/jpeg" }));
  const save = async () => {
    for (const f of files()) {
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(f), download: f.name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      await new Promise((r) => setTimeout(r, 350)); // one at a time, so the browser keeps them all
    }
  };
  const share = async () => {
    const list = files();
    if (!navigator.canShare?.({ files: list })) return save();
    try {
      await navigator.share({ files: list, title: binder.name });
    } catch (e) {
      if (e?.name !== "AbortError") save();
    }
  };
  return (
    <section className="space-y-2 border-t pt-3" aria-label="Share as pictures">
      <p className="flex items-center gap-2 text-sm font-extrabold"><Images className="size-4" /> Share as pictures</p>
      <Segments label="Picture style" value={opts.style} options={[["grid", "Cards"], ["list", "Price list"]]} onChange={(style) => set({ style })} />
      {opts.style === "grid" && (
        <Segments label="Cards per picture" value={opts.per} options={[[9, "Big · 9"], [20, "Normal · 20"], [30, "More · 30"]]} onChange={(per) => set({ per })} />
      )}
      <p className="text-xs text-muted-foreground">
        {pages} picture{pages > 1 ? "s" : ""}, {opts.style === "list" ? "15" : opts.per} cards each{pages > 1 ? `, the last with ${cards.length - (pages - 1) * (opts.style === "list" ? 15 : opts.per)}` : ""}. Needs internet for the card pictures.
      </p>
      {fresh ? (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {made.urls.map((u, i) => (
              <img key={u} src={u} alt={`Picture ${i + 1} of ${made.urls.length}`} className="h-40 w-auto shrink-0 rounded-md border" />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" className="h-11 font-bold" onClick={save}><Download /> Save</Button>
            <Button className="h-11 font-bold" onClick={share}><Share2 /> Share pictures…</Button>
          </div>
        </>
      ) : (
        <Button variant="secondary" className="h-11 w-full font-bold" disabled={Boolean(busy) || !navigator.onLine} onClick={make}>
          {busy ? <Loader2 className="animate-spin" /> : <Images />} {busy || (navigator.onLine ? `Make ${pages} picture${pages > 1 ? "s" : ""}` : "Pictures need internet")}
        </Button>
      )}
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
    </section>
  );
}

// ---- Their side: the page a share link opens. Nothing here is saved or changed.
// Whether the page has scrolled (the panel then gets its shadow)
function useStuck() {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const check = () => setStuck(window.scrollY > 4);
    check();
    addEventListener("scroll", check, { passive: true });
    return () => removeEventListener("scroll", check);
  }, []);
  return stuck;
}

export function SharedView() {
  const [shared, setShared] = useState(null);
  const [error, setError] = useState("");
  const [found, setFound] = useState({}); // key -> the card as looked up (or { failed })
  const [open, setOpen] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ ...BINDER, sort: "binder" }); // this visit only
  const [sortOpen, setSortOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const stuck = useStuck();
  // the same day and night switch as the side menu, shiny chance included (ThemeSwitch.jsx)
  const [shiny, setShiny] = useState(() => {
    try {
      return localStorage.getItem("dexThemeShiny") === "1";
    } catch {
      return false;
    }
  });
  const [shinyBurst, setShinyBurst] = useState(0);
  const forceShiny = useAlwaysShiny();
  const showShiny = shiny || forceShiny;
  const toggleTheme = () => {
    const lucky = Math.random() < SHINY; // 1 in 5 flips land shiny (only the switch's colors)
    const shown = lucky || forceShiny; // debug mode's Always shiny: every flip shows it (the real roll is still kept)
    setShiny(lucky);
    if (shown) {
      setShinyBurst((n) => n + 1);
      playSparkle(0.45); // with the sparkle, unless Sound is off (V 1.14.17)
    }
    try {
      if (lucky) localStorage.setItem("dexThemeShiny", "1");
      else localStorage.removeItem("dexThemeShiny");
    } catch {
      /* not remembered */
    }
    applyTheme(!dark, shown ? SPARKLE_DELAY : THEME_DELAY); // the page follows once the switch has moved (ThemeSwitch.jsx)
    setDark(!dark);
  };
  useEffect(() => {
    hideSplash();
    readShare()
      .then(setShared)
      .catch((e) => setError(e.message === "old browser" ? "This browser is too old to open this link. Try Chrome or an updated Safari." : "This link is broken or cut off. Ask for the link again."));
    const on = () => setOnline(navigator.onLine);
    addEventListener("online", on);
    addEventListener("offline", on);
    return () => (removeEventListener("online", on), removeEventListener("offline", on));
  }, []);
  // Look the cards up, a few at a time
  useEffect(() => {
    if (!shared || !online) return;
    let live = true;
    const todo = [...shared.cards, ...shared.wanted].filter((c) => c.cardId && !found[c.key]);
    (async () => {
      for (let i = 0; i < todo.length && live; i += 6) {
        const got = await Promise.all(
          todo.slice(i, i + 6).map((c) =>
            loadCard(c.cardId, c.lang).then(
              (pick) => [c.key, cardFromLabel(cardDetails(pick, c.name))],
              () => [c.key, { failed: true }]
            )
          )
        );
        if (live) setFound((f) => ({ ...f, ...Object.fromEntries(got) }));
      }
    })();
    return () => {
      live = false;
    };
  }, [shared, online]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error || !shared) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-lg font-extrabold">{error ? "Can't open this link" : "Opening the binder…"}</p>
        {error && <p className="text-sm text-muted-foreground">{error}</p>}
        <a href="./" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">Open Dex-Binder</a>
      </main>
    );
  }
  // Each card as shown: what was looked up, with the name you gave Japanese cards, your copies and price
  const shownCard = (c) => {
    const f = found[c.key];
    const base = f && !f.failed ? f : { cardId: c.cardId, lang: c.lang, name: c.name || (f?.failed ? c.cardId : "Loading…"), set: c.set, number: c.number || "", img: "", link: "", s2: "" };
    return { ...base, id: c.key, name: c.lang === "ja" && c.name ? c.name : base.name, qty: shared.copies ? c.qty : 1, price: c.price, added: 0, version: c.version, fav: c.fav, pc: c.pc, cl: c.cl };
  };
  const themeButton = (
    <button type="button" role="switch" aria-checked={dark} aria-label={showShiny ? "Dark mode, shiny" : "Dark mode"} title="Dark mode" onClick={toggleTheme} className="-my-2 -mr-1.5 flex items-center rounded-full py-1.5 pl-1.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" data-shared-theme>
      <ThemeSwitch dark={dark} shiny={showShiny} burst={shinyBurst} />
    </button>
  );
  if (shared.deck)
    return <SharedDeck shared={shared} online={online} ready={shared.cards.every((c) => found[c.key])} failed={shared.cards.some((c) => found[c.key]?.failed)} theme={themeButton} cards={shared.cards.map((c) => ({ ...shownCard(c), category: c.category, have: c.have }))} />;
  const cards = shared.cards.map(shownCard);
  const wantedCards = shared.wanted.map((c) => ({ ...shownCard(c), qty: 1, price: null })); // cards the trainer is looking for
  const priced = cards.filter((c) => c.price !== null);
  const total = priced.reduce((n, c) => n + c.price, 0);
  const copies = cards.reduce((n, c) => n + c.qty, 0);
  // Search, filters and order (sortCards for name, set and rarity; the binder's own order and prices here)
  const order = new Map(cards.map((c, i) => [c.id, i]));
  const matching = filterCards(cards.filter((c) => matchCard(c, query)), filters);
  const byName = (a, b) => a.name.localeCompare(b.name) || byNumber(a, b);
  const price = (c) => (c.price === null || c.price === undefined ? null : c.price);
  const shown =
    filters.sort === "binder"
      ? matching
      : filters.sort === "priceHigh" || filters.sort === "priceLow"
        ? [...matching].sort((a, b) => (price(a) === null) - (price(b) === null) || (filters.sort === "priceHigh" ? price(b) - price(a) : price(a) - price(b)) || byName(a, b))
        : sortCards(matching, filters.sort, (c) => -order.get(c.id));
  const narrowed = query.trim() || binderFilters(filters) > 0;
  const wantedShown = filterCards(wantedCards.filter((c) => matchCard(c, query)), filters);
  const sorts = [["binder", "Binder order"], ["name", "Name A–Z"], ["set", "Set"], ["rarity", "Rarity"], ...(shared.sale ? [["priceHigh", "Price: high to low"], ["priceLow", "Price: low to high"]] : [])];
  const rarities = [...new Set(cards.map(rarityOf).filter(Boolean))].sort();
  const openCard = cards.find((c) => c.id === open) || wantedCards.find((c) => c.id === open);
  const viewBinder = { shared: true, name: shared.name, currency: shared.currency, prices: Object.fromEntries(priced.map((c) => [c.id, c.price])) };
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-3 p-3 pt-0 pb-0 lg:max-w-none lg:px-6">
      {/* The binder's card, the search and Sort and filter: one panel that stays at the top while you scroll */}
      <div className={cn("sticky top-0 z-10 -mx-3 px-3 pt-3 lg:-mx-6 lg:px-6 pb-2 transition-shadow", stuck ? "bg-background shadow-md" : "bg-background")} data-shared-panel data-vt="shared-panel">
        <Card className="gap-1.5 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-2 py-0.5 text-[11px] font-bold text-background">
              <Eye className="size-3.5" /> View only
            </span>
            <span className="flex items-center gap-2">
              {shared.sale && <span className="rounded bg-gold px-1.5 py-px text-[10px] font-extrabold tracking-wide text-[#3a2a00]">FOR SALE</span>}
              {themeButton}
            </span>
          </div>
          <h1 className="text-xl leading-tight font-extrabold">{shared.name}</h1>
          <p className="text-sm text-muted-foreground">
            {shared.trainer && `by ${shared.trainer} · `}
            {narrowed && `${shown.length} of `}
            {shared.wish ? `${plural(cards.length, "card")} wanted` : shared.copies && !narrowed ? plural(copies, "card") : plural(cards.length, "card")}
            {shared.sale && priced.length > 0 && <span className="font-bold text-foreground"> · total {formatPrice(Math.round(total * 100) / 100, shared.currency)}</span>}
            {wantedCards.length > 0 && ` · ${narrowed ? `${wantedShown.length} of ` : ""}${wantedCards.length} wanted`}
          </p>
          {shared.wish && <p className="text-sm">Cards {shared.trainer || "this trainer"} is looking for.</p>}
          {shared.contact && (
            <p className="flex items-start gap-2 text-sm font-semibold">
              <MessageCircle className="mt-0.5 size-4 shrink-0 text-primary" /> {shared.contact}
            </p>
          )}
        </Card>
        <div className="mt-2 flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              enterKeyHint="search"
              className="h-11 pl-9 text-base md:text-sm [&::-webkit-search-cancel-button]:hidden"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && query && (e.preventDefault(), setQuery(""))}
              placeholder="Search name, set or number"
              aria-label="Search this binder"
            />
          </div>
          <SortFilterButton count={binderFilters(filters)} onClick={() => setSortOpen(true)} />
        </div>
        <FilterChips page="binder" f={filters} onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))} />
      </div>
      {!online && <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">You're offline. The card pictures and details need internet.</p>}
      {narrowed && !shown.length && !wantedShown.length && (
        <EmptyState
          title={query.trim() ? `No card matches “${query.trim()}”` : "No cards match your filters"}
          text={query.trim() && binderFilters(filters) ? "in this binder, with your filters on." : query.trim() ? "in this binder. Try a name, set or number." : "in this binder. Try fewer filters."}
          data="shared"
        >
          <ClearButtons
            query={query.trim()}
            filtered={binderFilters(filters) > 0}
            onClearSearch={() => setQuery("")}
            onClearFilters={() => setFilters((f) => ({ ...BINDER, sort: f.sort }))}
          />
        </EmptyState>
      )}
      <GrowingGrid items={shown} resetKey={`shared:${query}:${JSON.stringify(filters)}`}>
        {(c) => (
          <CardTile
            key={c.id}
            card={c}
            price={shared.sale ? (c.price !== null ? formatPrice(c.price, shared.currency) : null) : undefined}
            onClick={() => setOpen(c.id)}
          />
        )}
      </GrowingGrid>
      {/* The cards the trainer is looking for (Wishlist cards put in the binder), greyed like a Wishlist */}
      {wantedShown.length > 0 && (
        <section className="space-y-2" aria-label="Wanted" data-shared-wanted>
          <h2 className="flex items-center gap-2 pt-1 text-xs font-extrabold tracking-wide text-primary after:h-px after:flex-1 after:bg-border">
            WANTED · {shared.trainer || "this trainer"} is looking for these
          </h2>
          <GrowingGrid items={wantedShown} resetKey={`wanted:${query}:${JSON.stringify(filters)}`}>
            {(c) => <CardTile key={c.id} card={c} missing wish onClick={() => setOpen(c.id)} />}
          </GrowingGrid>
        </section>
      )}
      {/* The footer stays at the bottom while you scroll */}
      <p className="sticky bottom-0 z-10 -mx-3 mt-auto border-t bg-background/95 px-3 lg:-mx-6 lg:px-6 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] text-center text-xs text-muted-foreground backdrop-blur" data-shared-footer>
        {shared.at ? `Shared ${new Date(shared.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}. ` : ""}
        {shared.sale ? "Prices may have changed since." : ""}
        <br />
        Made with <a href="./" className={cn("font-semibold text-primary underline-offset-4 hover:underline")}>Dex-Binder</a>
      </p>
      {sortOpen && (
        <SortFilterSheet
          page="binder"
          f={filters}
          shown={shown.length}
          rarities={rarities}
          sorts={sorts}
          defaultSort="binder"
          copies={Boolean(shared.copies)}
          onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))}
          onReset={() => setFilters({ ...BINDER, sort: "binder" })}
          onClose={() => setSortOpen(false)}
        />
      )}
      {openCard && (
        <CardSheet
          key={openCard.id}
          card={openCard}
          viewOnly={{ copies: shared.copies && !openCard.id.startsWith("a"), by: shared.trainer }}
          online={online}
          sale={shared.sale && { binder: viewBinder }}
          lockedHere
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}
