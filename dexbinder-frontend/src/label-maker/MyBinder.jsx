import { useState } from "react";
import { ChevronLeft, FolderPlus, Lock, LockOpen, Pencil, Plus, Search, Share2, Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { ALL, ALL_NAME, FAV, FAV_NAME, FIXED_NAMES, WISH, WISH_NAME, formatPrice, matchCard } from "./collection";
import { SetPrices, isSale, saleTotals } from "./ForSale";
import { ShareSheet } from "./Share";
import { OpenBinderIcon } from "./icons";
import { CardImage, CardTile, ConfirmDialog, GrowingGrid, Marker, NameDialog, SearchCount, SearchResults, StickyStrip } from "./Collection";
import { binderFilters, filterCards, sortCards } from "./SortFilter";

const norm = (s) => String(s || "").toLowerCase().trim();
const copiesOf = (cards) => cards.reduce((n, c) => n + c.qty, 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Up to four card pictures as the binder's cover
function Cover({ cards }) {
  const shown = cards.slice(0, 4);
  if (!shown.length) {
    return (
      <span className="flex aspect-[4/3] items-center justify-center rounded-md border border-dashed text-muted-foreground">
        <OpenBinderIcon className="w-[62%]" />
      </span>
    );
  }
  return (
    <span className="grid aspect-[4/3] grid-cols-4 gap-1 overflow-hidden rounded-md bg-muted p-1.5">
      {shown.map((c) => (
        <span key={c.id} className="relative block self-center overflow-hidden rounded-sm border bg-card" style={{ aspectRatio: "63/88" }}>
          <CardImage key={c.img} src={c.img} plain />
        </span>
      ))}
    </span>
  );
}

// Pick cards from your collection to put in a binder
function AddCards({ binder, cards, onAdd, onClose }) {
  const [chosen, setChosen] = useState([]);
  const [q, setQ] = useState("");
  const left = cards.filter((c) => !binder.cards.includes(c.id));
  const shown = left.filter((c) => matchCard(c, q));
  const toggle = (id) => setChosen((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="inset-0 m-auto flex h-dvh max-h-dvh w-full max-w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:h-[88vh] sm:max-w-3xl sm:rounded-xl"
      >
        <div className="shrink-0 space-y-2 p-3">
          <DialogTitle className="truncate pr-10 text-base font-extrabold">Add cards to “{binder.name}”</DialogTitle>
          <DialogDescription className="text-xs">
            {!cards.length ? "Your collection is empty." : !left.length ? "Every card you own is already in this binder." : "Tap the cards to add, then press Add."}
          </DialogDescription>
          {left.length > 6 && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="search" className="h-11 pl-9 text-base md:text-sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your cards" aria-label="Search your cards" />
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          {!cards.length && <p className="text-sm text-muted-foreground">Tap “Find card” at the bottom to add cards to your collection first.</p>}
          {left.length > 0 && !shown.length && <p className="text-sm text-muted-foreground">No card matches “{q}”.</p>}
          <GrowingGrid items={shown} resetKey={q}>
            {(c) => <CardTile key={c.id} card={c} selected={chosen.includes(c.id)} onClick={() => toggle(c.id)} />}
          </GrowingGrid>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <Button variant="outline" className="h-12" onClick={onClose}>Cancel</Button>
          <Button className="h-12 font-bold" disabled={!chosen.length} onClick={() => onAdd(chosen)}>
            <Plus /> Add {chosen.length || ""}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// filters: the Sort and filter choices (SortFilter.jsx). onEdit(id, { name, type }); onPrices(id, { card id: price | null })
// onLock(id, locked): a locked binder hides every action but the lock, until it is unlocked
// onOpenWish(wish): a Wishlist card tapped (it opens as a card you don't have)
// Fixed binders, after All collection: Favorites (your cards marked ★) and Wishlist (cards you want, greyed). A
// Favorite comes first in every binder that holds it, whatever the sort; All collection ends with your wishes, which
// don't count in its totals.
export default function MyBinder({ collection, query = "", filters, open, setOpen, onOpenCard, onOpenWish, onCreate, onEdit, onDelete, onAddCards, onPrices, onCurrency, onLock }) {
  const [dialog, setDialog] = useState(null); // "new" | "edit" | "delete" | "add" | "prices"
  const { cards, binders } = collection;
  const byId = new Map(cards.map((c) => [c.id, c]));
  const newest = [...cards].sort((a, b) => b.added - a.added);
  const wishes = [...(collection.wish || [])].sort((a, b) => b.added - a.added).map((w) => ({ ...w, qty: 1 }));
  const all = { id: ALL, name: ALL_NAME, cards: newest.map((c) => c.id) };
  const favs = { id: FAV, name: FAV_NAME, fixed: true, cards: newest.filter((c) => c.fav).map((c) => c.id) };
  const wishBinder = { id: WISH, name: WISH_NAME, fixed: true, wish: true, type: "collection", prices: {}, cards: [] };
  const shelf = [all, favs, wishBinder, ...binders];
  const binder = shelf.find((b) => b.id === open);
  // a binder of yours can't take a fixed binder's name, but one made before that name was fixed keeps it
  const keeps = (name, except) => except && norm(binders.find((b) => b.id === except)?.name) === norm(name);
  const taken = (name, except) => (FIXED_NAMES.some((n) => norm(n) === norm(name)) && !keeps(name, except)) || binders.some((b) => b.id !== except && norm(b.name) === norm(name));

  const newBinder = dialog === "new" && (
    <NameDialog
      title="New binder"
      action="Create"
      type="collection"
      taken={(n) => taken(n)}
      onClose={() => setDialog(null)}
      onSave={(name, type) => {
        const id = onCreate(name, type);
        setDialog(null);
        setOpen(id);
      }}
    />
  );

  // Searching or filtering from the shelf: every card you own that matches
  const filtering = filters && binderFilters(filters) > 0;
  if (!binder && (query.trim() || filtering)) return <SearchResults cards={cards} query={query} filters={filters} onOpenCard={(id) => onOpenCard(id)} />;

  // The shelf: All collection first, then your own binders
  if (!binder) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">{plural(copiesOf(cards), "card")} · {plural(binders.length, "binder")} of your own</p>
          </div>
          <Button className="h-11 font-bold" onClick={() => setDialog("new")}>
            <FolderPlus /> New
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {shelf.map((b) => {
            const list = b.wish ? wishes : b.cards.map((id) => byId.get(id)).filter(Boolean);
            return (
              <Card key={b.id} className="gap-0 overflow-hidden py-0" data-tour={b.id === FAV ? "fixed-binders" : undefined}>
                <button type="button" className="flex flex-col gap-2 p-2.5 text-left" onClick={() => setOpen(b.id)} data-binder={b.id}>
                  <span className="relative block">
                    <Cover cards={list} />
                    {b.fixed && <Marker kind={b.wish ? "wish" : "fav"} className="absolute top-1.5 right-1.5" />}
                    {isSale(b) && <span className="absolute top-1.5 right-1.5 rounded bg-gold px-1.5 py-px text-[10px] font-extrabold tracking-wide text-[#3a2a00] shadow-sm">FOR SALE</span>}
                    {b.locked && (
                      <span className="absolute top-1.5 left-1.5 flex size-6 items-center justify-center rounded-full bg-gold text-[#3a2a00] shadow-sm" title="Locked">
                        <Lock className="size-3.5" aria-label="Locked" />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{b.name}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      {b.wish ? `${plural(list.length, "card")} wanted` : plural(copiesOf(list), "card")}
                      {isSale(b) && saleTotals(b, list.map((c) => c.id)).priced > 0 && ` · ${saleTotals(b, list.map((c) => c.id)).total}`}
                      {b.id === ALL && <span className="rounded bg-accent px-1 text-[10px] font-bold text-accent-foreground">DEFAULT</span>}
                      {b.fixed && <span className="rounded bg-muted px-1 text-[10px] font-bold">FIXED</span>}
                    </span>
                  </span>
                </button>
              </Card>
            );
          })}
          <button
            type="button"
            data-tour="new-binder"
            onClick={() => setDialog("new")}
            className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm font-semibold text-muted-foreground hover:bg-muted"
          >
            <Plus className="size-6" /> New binder
          </button>
        </div>
        {newBinder}
      </div>
    );
  }

  // One binder open
  const list = binder.wish ? wishes : binder.cards.map((id) => byId.get(id)).filter(Boolean);
  const own = binder.id !== ALL && !binder.fixed;
  // "Recently added": to the collection in All collection, to this binder in one of yours
  const place = new Map(binder.cards.map((id, i) => [id, i]));
  const pick = (from) => {
    const matching = from.filter((c) => matchCard(c, query));
    return filters ? sortCards(filterCards(matching, filters), filters.sort, own ? (c) => place.get(c.id) : undefined) : matching;
  };
  const sorted = pick(list);
  // Favorites first, whatever the sort (the Wishlist has none: those cards aren't yours yet)
  const shown = binder.wish ? sorted : [...sorted.filter((c) => c.fav), ...sorted.filter((c) => !c.fav)];
  // All collection ends with your wishes, greyed (not counted in its totals)
  const wishedHere = binder.id === ALL ? pick(wishes) : [];
  const tiles = [...shown.map((c) => ({ c })), ...wishedHere.map((c) => ({ c, wish: true }))];
  const sale = isSale(binder);
  const locked = own && binder.locked;
  const editable = own && !locked;
  const sums = sale && saleTotals(binder, list.map((c) => c.id));
  return (
    <div className="space-y-3">
      {/* back, name and the binder's buttons: they stay in reach on a long binder */}
      <StickyStrip className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="size-11 shrink-0" onClick={() => setOpen(null)} aria-label="Back to all binders">
          <ChevronLeft className="size-6" />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg leading-tight font-extrabold">{binder.name}</h2>
          <p className="text-xs text-muted-foreground">
            {sale && <span className="mr-1.5 rounded bg-gold px-1 text-[10px] font-extrabold text-[#3a2a00]">FOR SALE</span>}
            {binder.wish ? `${plural(list.length, "card")} wanted` : plural(copiesOf(list), "card")}
            {!binder.wish && list.length !== copiesOf(list) ? ` · ${list.length} different` : ""}
            {binder.id === ALL && wishes.length > 0 && ` · ${wishes.length} on your Wishlist (not counted)`}
            {sale && sums.priced > 0 && <span className="font-bold text-foreground"> · {sums.total}</span>}
            {sale && sums.unpriced > 0 && list.length > 0 && ` · ${sums.unpriced} not priced`}
          </p>
        </div>
        {(own || binder.fixed) && list.length > 0 && (
          <Button variant="ghost" size="icon" className="size-11" data-tour="binder-share" onClick={() => setDialog("share")} aria-label={binder.wish ? "Share your Wishlist (view only)" : "Share binder (view only)"} title="Share (view only)">
            <Share2 />
          </Button>
        )}
        {own && (
          <Button
            variant="ghost"
            size="icon"
            className={cn("size-11", locked && "bg-gold text-[#3a2a00] hover:bg-gold/85 hover:text-[#3a2a00]")}
            onClick={() => onLock(binder.id, !locked)}
            data-tour="binder-lock"
            aria-pressed={locked}
            aria-label={locked ? "Unlock binder" : "Lock binder"}
            title={locked ? "Locked: tap to unlock" : "Lock: no changes until unlocked"}
          >
            {locked ? <Lock /> : <LockOpen />}
          </Button>
        )}
        {editable && (
          <>
            <Button variant="ghost" size="icon" className="size-11" onClick={() => setDialog("edit")} aria-label="Edit binder (name and type)" title="Edit binder">
              <Pencil />
            </Button>
            <Button variant="ghost" size="icon" className="size-11 text-destructive" onClick={() => setDialog("delete")} aria-label="Delete binder" title="Delete">
              <Trash2 />
            </Button>
          </>
        )}
      </StickyStrip>

      {editable && (
        <div className={cn("grid gap-2", sale && list.length > 0 && "grid-cols-2")} data-tour="binder-add">
          <Button className="h-11 font-bold" onClick={() => setDialog("add")}>
            <Plus /> Add cards
          </Button>
          {sale && list.length > 0 && (
            <Button variant="secondary" className="h-11 font-bold" onClick={() => setDialog("prices")}>
              <Tag /> Set prices
            </Button>
          )}
        </div>
      )}
      {query.trim() && list.length + wishedHere.length > 0 && (
        <SearchCount shown={shown.length + wishedHere.length} total={list.length + (binder.id === ALL ? wishes.length : 0)} query={query} onAll={() => setOpen(null)} />
      )}
      {!query.trim() && filtering && list.length > 0 && (
        <p className="text-sm text-muted-foreground" role="status">
          {tiles.length ? `${tiles.length} of ${list.length + (binder.id === ALL ? wishes.length : 0)} cards match your filters` : "No cards here match your filters."}
        </p>
      )}

      {!list.length && (
        <Card className="items-center gap-1 px-4 text-center text-sm text-muted-foreground">
          {binder.wish ? (
            <p>Your Wishlist is empty. Open a card you don't have (in Find card, Advance Finder, or a missing card in My Dex) and tap “Add to Wishlist”.</p>
          ) : binder.id === FAV ? (
            <p>No favorites yet. Open a card you have and tap “Favorite”: it shows here, and first in every binder it's in.</p>
          ) : locked ? <p>This binder is empty and locked. Unlock it to add cards.</p> : own ? <p>This binder is empty. Press “Add cards” to fill it from your collection, or “Find card” below to add a new one.</p> : <p>No cards yet. Tap “Find card” below to add your first one.</p>}
        </Card>
      )}
      <GrowingGrid items={tiles} resetKey={`${binder.id}|${query}|${JSON.stringify(filters || "")}`}>
        {({ c, wish }) =>
          wish || binder.wish ? (
            <CardTile key={`w-${c.id}`} card={c} missing wish onClick={() => onOpenWish(c)} />
          ) : (
            <CardTile
              key={c.id}
              card={c}
              price={sale ? (typeof binder.prices[c.id] === "number" ? formatPrice(binder.prices[c.id], binder.currency) : locked ? null : "") : undefined}
              onClick={() => onOpenCard(c.id, binder.id)}
            />
          )
        }
      </GrowingGrid>

      {dialog === "edit" && (
        <NameDialog
          title="Edit binder"
          action="Save"
          initial={binder.name}
          type={binder.type}
          typeNote={(type) =>
            type === "sale"
              ? Object.keys(binder.prices).length
                ? "The prices you set before come back."
                : "Each card gets a price tag. Tap a card, or use Set prices."
              : Object.keys(binder.prices).length
                ? "The prices are kept, hidden. Switch back to For Sale to see them again."
                : ""
          }
          taken={(n) => taken(n, binder.id)}
          onClose={() => setDialog(null)}
          onSave={(name, type) => {
            onEdit(binder.id, { name, type });
            setDialog(null);
          }}
        />
      )}
      {dialog === "share" && <ShareSheet binder={binder} cards={binder.wish ? list : [...list.filter((c) => c.fav), ...list.filter((c) => !c.fav)]} onLock={own ? () => onLock(binder.id, true) : undefined} onClose={() => setDialog(null)} />}
      {dialog === "prices" && (
        <SetPrices binder={binder} cards={list} onSave={(prices) => onPrices(binder.id, prices)} onCurrency={(c) => onCurrency(binder.id, c)} onClose={() => setDialog(null)} />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          title={`Delete “${binder.name}”?`}
          action="Delete"
          onClose={() => setDialog(null)}
          onConfirm={() => {
            setDialog(null);
            setOpen(null);
            onDelete(binder.id);
          }}
        >
          Only the binder goes. Its cards stay in {ALL_NAME} and My Dex.
        </ConfirmDialog>
      )}
      {dialog === "add" && (
        <AddCards
          binder={binder}
          cards={newest}
          onClose={() => setDialog(null)}
          onAdd={(ids) => {
            onAddCards(binder.id, ids);
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}
