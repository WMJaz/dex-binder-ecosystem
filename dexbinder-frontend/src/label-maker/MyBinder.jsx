import { useState } from "react";
import { CollectionPicker } from "./Picker";
import { EmptyState } from "./EmptyState";
import { ChevronLeft, FolderPlus, Lock, LockOpen, Pencil, Plus, Share2, Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HoldButton } from "./HoldButton";
import { Card } from "@/components/ui/card";
import { cn } from "cn";
import { ALL, ALL_NAME, FAV, FAV_NAME, FIXED_NAMES, WISH, WISH_NAME, formatPrice, matchCard } from "./collection";
import { SetPrices, isSale, saleTotals } from "./ForSale";
import { ShareSheet } from "./Share";
import { OpenBinderIcon } from "./icons";
import { CardImage, CardTile, ClearButtons, ConfirmDialog, GrowingGrid, Marker, NameDialog, SearchCount, SearchResults, StickyStrip } from "./Collection";
import { binderFilters, filterCards, sortCards } from "./SortFilter";

const norm = (s) => String(s || "").toLowerCase().trim();
const copiesOf = (cards) => cards.reduce((n, c) => n + c.qty, 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Up to four card pictures as the binder's cover. empty: the picture when there are none (a deck has its own)
export function Cover({ cards, empty }) {
  const shown = cards.slice(0, 4);
  if (!shown.length) {
    return (
      <span className="flex aspect-[4/3] items-center justify-center rounded-md border border-dashed text-muted-foreground">
        {empty || <OpenBinderIcon className="w-[62%]" />}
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

// Pick cards to put in a binder (the My collection button in the bottom bar, App.jsx): cards you have, and Wishlist
// cards, which go in as wanted cards (binder.wants). The shared window of Picker.jsx
export function AddCards({ binder, cards, wishes = [], onAdd, onClose, onFind, online }) {
  return (
    <CollectionPicker
      kind="binder"
      title={`Add cards to “${binder.name}”`}
      note={() => "Tap the cards to add, then press Add. Wishlist cards go in as wanted cards."}
      cards={cards}
      wishes={wishes}
      already={(c, wish) => ((wish ? binder.wants || [] : binder.cards).includes(c.id) ? "In this binder" : "")}
      onAdd={({ cards: got, wishes: wanted }) => onAdd(got.map((c) => c.id), wanted.map((w) => w.id))}
      onClose={onClose}
      onFind={onFind}
      online={online}
    />
  );
}

// filters: the Sort and filter choices (SortFilter.jsx). onEdit(id, { name, type }); onPrices(id, { card id: price | null })
// onLock(id, locked): a locked binder hides every action but the lock, until it is unlocked
// onOpenWish(wish): a Wishlist card tapped (it opens as a card you don't have)
// Fixed binders, after All collection: Favorites (your cards marked ★) and Wishlist (cards you want, greyed). A
// Favorite comes first in every binder that holds it, whatever the sort; All collection ends with your wishes, which
// don't count in its totals.
// onClearSearch / onClearFilters: the buttons of a search that found nothing
export default function MyBinder({ collection, query = "", filters, open, setOpen, onOpenCard, onOpenWish, onCreate, onEdit, onDelete, onAddCards, onPrices, onCurrency, onLock, onClearSearch, onClearFilters }) {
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
  if (!binder && (query.trim() || filtering))
    return <SearchResults cards={cards} query={query} filters={filters} onOpenCard={(id) => onOpenCard(id)} onClearSearch={onClearSearch} onClearFilters={onClearFilters} />;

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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(min(100px+8.2vw,280px),1fr))]">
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
  // All collection ends with your wishes, greyed (not counted in its totals); a binder of yours with the wanted
  // cards put in it (binder.wants), the same way
  const wishById = new Map(wishes.map((w) => [w.id, w]));
  const wanted = own ? (binder.wants || []).map((id) => wishById.get(id)).filter(Boolean) : [];
  const wishedHere = binder.id === ALL ? pick(wishes) : pick(wanted);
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
            {own && wanted.length > 0 && ` · ${wanted.length} wanted (not counted)`}
            {sale && sums.priced > 0 && <span className="font-bold text-foreground"> · {sums.total}</span>}
            {sale && sums.unpriced > 0 && list.length > 0 && ` · ${sums.unpriced} not priced`}
          </p>
        </div>
        {(own || binder.fixed) && (list.length > 0 || wanted.length > 0) && (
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
            <HoldButton variant="ghost" size="icon" className="size-11 text-destructive" onTap={() => setDialog("delete")} onHold={() => (setOpen(null), onDelete(binder.id))} aria-label="Delete binder" title="Delete (hold to skip the question)">
              <Trash2 />
            </HoldButton>
          </>
        )}
      </StickyStrip>

      {/* Cards from your collection are added with the My collection button in the bottom bar */}
      {editable && sale && list.length > 0 && (
        <Button variant="secondary" className="h-11 w-full font-bold" onClick={() => setDialog("prices")} data-tour="binder-prices">
          <Tag /> Set prices
        </Button>
      )}
      {query.trim() && list.length + wishedHere.length > 0 && (
        <SearchCount shown={shown.length + wishedHere.length} total={list.length + (binder.id === ALL ? wishes.length : wanted.length)} query={query} onAll={() => setOpen(null)} onClear={onClearSearch} />
      )}
      {!query.trim() && filtering && list.length + wanted.length > 0 &&
        (tiles.length ? (
          <p className="text-sm text-muted-foreground" role="status">
            {`${tiles.length} of ${list.length + (binder.id === ALL ? wishes.length : wanted.length)} cards match your filters`}
          </p>
        ) : (
          <EmptyState title="No cards match your filters" text="in this binder. Try fewer filters." data="filters-here">
            <ClearButtons filtered onClearFilters={onClearFilters} />
          </EmptyState>
        ))}

      {!list.length && !wanted.length && (
        <Card className="items-center gap-1 px-4 text-center text-sm text-muted-foreground">
          {binder.wish ? (
            <p>Your Wishlist is empty. Open a card you don't have (in Find card, Advance Finder, or a missing card in My Dex) and tap “Add to Wishlist”.</p>
          ) : binder.id === FAV ? (
            <p>No favorites yet. Open a card you have and tap “Favorite”: it shows here, and first in every binder it's in.</p>
          ) : locked ? <p>This binder is empty and locked. Unlock it to add cards.</p> : own ? <p>This binder is empty. Tap the My collection button below to fill it with cards you own, or “Find card” to add a new one.</p> : <p>No cards yet. Tap “Find card” below to add your first one.</p>}
        </Card>
      )}
      <GrowingGrid items={tiles} resetKey={`${binder.id}|${query}|${JSON.stringify(filters || "")}`}>
        {({ c, wish }) =>
          wish || binder.wish ? (
            <CardTile key={`w-${c.id}`} card={c} missing wish onClick={() => onOpenWish(c, own ? binder.id : undefined)} />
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
      {dialog === "share" && <ShareSheet binder={binder} cards={binder.wish ? list : [...list.filter((c) => c.fav), ...list.filter((c) => !c.fav)]} wanted={wanted} onLock={own ? () => onLock(binder.id, true) : undefined} onClose={() => setDialog(null)} />}
      {dialog === "prices" && (
        <SetPrices binder={binder} cards={list} onSave={(prices) => onPrices(binder.id, prices)} onCurrency={(c) => onCurrency(binder.id, c)} onClose={() => setDialog(null)} />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          holdTip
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
    </div>
  );
}
