// Pick from My collection: one window for a binder (Add cards), Price Compare and the Slab Label Maker, so they look
// and work the same. Your Favorites first, then your other cards (newest added first), then your Wishlist at the
// bottom, greyed like in the Wishlist. Cards already there show dimmed with a tag (In this binder, In the list).
// Several cards are ticked and added together, or (one) a single tap picks one card (a label).
import { useState } from "react";
import { Heart, Plus, Search, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { matchCard } from "./collection";
import { CardTile, GrowingGrid } from "./Collection";

const newest = (list) => [...list].sort((a, b) => (b.added || 0) - (a.added || 0));

// cards: the cards you have; wishes: your Wishlist (left out when not given)
// already(item, wish): a short tag for something already there ("In this binder"), or ""
// max: how many can be ticked at most (Price Compare's free spaces); one: a single tap picks (onPick(item, wish))
// onAdd({ cards, wishes }): the ticked cards you have and the ticked wishes
// kind: what it is for (data-picker on the window: binder, compare, label)
export function CollectionPicker({ kind, title, note, cards, wishes = [], already = () => "", max = Infinity, one, onAdd, onPick, onClose }) {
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
        <div key={key} className="relative opacity-50 [&>button]:w-full" title={tag} data-picker-already>
          <CardTile card={c} missing={wish} wish={wish} />
          <span className="absolute inset-x-1 top-1 rounded bg-foreground/80 px-1 text-center text-[10px] font-bold text-background">{tag}</span>
        </div>
      );
    return (
      <CardTile
        key={key}
        card={c}
        missing={wish}
        wish={wish}
        selected={!one && chosen.includes(key)}
        onClick={() => (one ? onPick(c, wish) : toggle(key))}
      />
    );
  };
  // headings only when there is more than one kind of card to tell apart
  const kinds = [favs.length || cards.some((c) => c.fav), rest.length, wished.length || wishes.length].filter(Boolean).length;
  const section = (name, icon, list, wish, hint) =>
    list.length > 0 && (
      <section key={name} className="space-y-2" aria-label={name} data-picker-section={name}>
        {kinds > 1 && (
          <h3 className="flex items-center gap-1.5 pt-1 text-xs font-extrabold tracking-wide text-muted-foreground">
            {icon}
            {name.toUpperCase()}
            {hint && <span className="font-semibold normal-case">· {hint}</span>}
          </h3>
        )}
        <GrowingGrid items={list} resetKey={`${name}|${q}`}>
          {(c) => tile(c, wish)}
        </GrowingGrid>
      </section>
    );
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
            {!total ? "Your collection is empty." : typeof note === "function" ? note(chosen.length, full) : note}
          </DialogDescription>
          {total > 6 && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="search" className="h-11 pl-9 text-base md:text-sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your cards" aria-label="Search your cards" />
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
          {!total && <p className="text-sm text-muted-foreground">Add cards to your collection first, or use Find card.</p>}
          {total > 0 && !found && <p className="text-sm text-muted-foreground">No card matches “{q}”.</p>}
          {section("Favorites", <Star className="size-3.5 fill-gold text-gold" />, favs, false)}
          {section("Your cards", null, rest, false, "newest first")}
          {section("Wishlist", <Heart className="size-3.5 text-[#993556] dark:text-[#ed93b1]" />, wished, true, "cards you don't have")}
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
