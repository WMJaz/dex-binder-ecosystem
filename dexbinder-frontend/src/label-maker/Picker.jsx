// Pick from My collection: one window for a binder (Add cards), Price Compare and the Slab Label Maker, so they look
// and work the same. One list, no headings: your Favorites first, then your other cards (newest added first), then
// your Wishlist at the end, greyed like in the Wishlist. Cards already there show dimmed with a tag (In this binder, In the list).
// Several cards are ticked and added together, or (one) a single tap picks one card (a label).
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { matchCard } from "./collection";
import { CardTile, GrowingGrid } from "./Collection";
import { EmptyBinderIcon } from "./icons";

const newest = (list) => [...list].sort((a, b) => (b.added || 0) - (a.added || 0));

// cards: the cards you have; wishes: your Wishlist (left out when not given)
// already(item, wish): a short tag for something already there ("In this binder"), or ""
// max: how many can be ticked at most (Price Compare's free spaces); one: a single tap picks (onPick(item, wish))
// onAdd({ cards, wishes }): the ticked cards you have and the ticked wishes
// kind: what it is for (data-picker on the window: binder, compare, label)
// onFind: opens Find card in its place (the empty collection's button); online: Find card needs internet
export function CollectionPicker({ kind, title, note, cards, wishes = [], already = () => "", max = Infinity, one, onAdd, onPick, onClose, onFind, online = true }) {
  const [chosen, setChosen] = useState([]); // "c:<id>" or "w:<id>"
  const [q, setQ] = useState("");
  const match = (list) => newest(list).filter((c) => matchCard(c, q));
  const favs = match(cards.filter((c) => c.fav));
  const rest = match(cards.filter((c) => !c.fav));
  const wished = match(wishes);
  const total = cards.length + wishes.length;
  const found = favs.length + rest.length + wished.length;
  const full = chosen.length >= max;
  const toggle = (key) => setChosen((list) => (list.includes(key) ? list.filter((x) => x !== key) : list.length < max ? [...list, key] : list));
  const add = () =>
    onAdd({
      cards: chosen.filter((k) => k.startsWith("c:")).map((k) => cards.find((c) => c.id === k.slice(2))).filter(Boolean),
      wishes: chosen.filter((k) => k.startsWith("w:")).map((k) => wishes.find((w) => w.id === k.slice(2))).filter(Boolean),
    });
  const tile = (c, wish) => {
    const key = `${wish ? "w" : "c"}:${c.id}`;
    const tag = already(c, wish);
    if (tag)
      return (
        <div key={key} className="relative opacity-50 [&>button]:w-full" title={tag} data-picker-already data-kind={wish ? "wish" : c.fav ? "fav" : "card"}>
          <CardTile card={c} missing={wish} wish={wish} />
          <span className="absolute inset-x-1 top-1 rounded bg-foreground/80 px-1 text-center text-[10px] font-bold text-background">{tag}</span>
        </div>
      );
    return (
      <div key={key} className="contents" data-kind={wish ? "wish" : c.fav ? "fav" : "card"}>
      <CardTile
        card={c}
        missing={wish}
        wish={wish}
        selected={!one && chosen.includes(key)}
        onClick={() => (one ? onPick(c, wish) : toggle(key))}
      />
      </div>
    );
  };
  // every card is already there (In this binder / In the list): nothing left to add, said once above the greyed tiles
  const tags = total ? [...cards.map((c) => already(c, false)), ...wishes.map((w) => already(w, true))] : [];
  const allIn = tags.length && tags.every(Boolean) ? (kind === "compare" ? "All your cards are already in the list." : "All your cards are already in this binder.") : "";
  // one list, no headings: Favorites first, then your other cards, then your Wishlist (greyed, with ♡)
  const items = [...favs.map((c) => ({ c })), ...rest.map((c) => ({ c })), ...wished.map((c) => ({ c, wish: true }))];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="inset-0 m-auto flex h-dvh max-h-dvh w-full max-w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:h-[88vh] sm:max-w-3xl sm:rounded-xl"
        data-picker={kind}
      >
        <div className="shrink-0 space-y-2 p-3">
          <DialogTitle className="truncate pr-10 text-base font-extrabold">{title}</DialogTitle>
          <DialogDescription className="text-xs">
            {!total ? "Your collection is empty." : allIn ? "Nothing left to add." : typeof note === "function" ? note(chosen.length, full) : note}
          </DialogDescription>
          {total > 6 && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="search" className="h-11 pl-9 text-base md:text-sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your cards" aria-label="Search your cards" />
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          {!total && (
            <Empty title="No cards yet" text="Cards you add to your collection show up here." data="empty">
              {onFind && (
                <>
                  <Button className="h-11 font-bold" disabled={!online} onClick={onFind}>
                    <Search /> Find a card
                  </Button>
                  {!online && <p className="text-xs text-muted-foreground">Find card needs internet.</p>}
                </>
              )}
            </Empty>
          )}
          {total > 0 && !found && (
            <Empty search title={`No card matches “${q.trim()}”`} text="Try a name, set or number." data="no-match">
              <Button variant="outline" className="h-11 font-bold" onClick={() => setQ("")}>Clear search</Button>
            </Empty>
          )}
          {allIn && found > 0 && (
            <p className="mb-2 rounded-lg bg-muted px-3 py-2 text-center text-sm font-semibold text-muted-foreground" data-picker-all-in>
              {allIn}
            </p>
          )}
          <GrowingGrid items={items} resetKey={q}>
            {({ c, wish }) => tile(c, wish)}
          </GrowingGrid>
        </div>
        <div className={one ? "shrink-0 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]" : "grid shrink-0 grid-cols-2 gap-2 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]"}>
          <Button variant="outline" className="h-12 w-full" onClick={onClose}>Cancel</Button>
          {!one && (
            <Button className="h-12 font-bold" disabled={!chosen.length} onClick={add}>
              <Plus /> Add {chosen.length || ""}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// An empty state: the empty binder (or with a magnifying glass for no match), a title, a line and a button
function Empty({ search, title, text, data, children }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-1 px-6 py-10 text-center" data-picker-empty={data}>
      <EmptyBinderIcon search={search} className="mb-3 w-32" />
      <p className="text-base font-bold break-words">{title}</p>
      <p className="text-sm text-muted-foreground">{text}</p>
      {children && <div className="mt-3 flex flex-col items-center gap-1">{children}</div>}
    </div>
  );
}
