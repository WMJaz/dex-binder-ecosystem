import { useState } from "react";
import { ChevronLeft, FolderPlus, Library, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ALL, ALL_NAME, matchCard } from "./collection";
import { CardImage, CardTile, ConfirmDialog, GrowingGrid, NameDialog, SearchCount, SearchResults } from "./Collection";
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
        <Library className="size-8" />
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

// filters: the Sort and filter choices (SortFilter.jsx)
export default function MyBinder({ collection, query = "", filters, open, setOpen, onOpenCard, onCreate, onRename, onDelete, onAddCards }) {
  const [dialog, setDialog] = useState(null); // "new" | "rename" | "delete" | "add"
  const { cards, binders } = collection;
  const byId = new Map(cards.map((c) => [c.id, c]));
  const newest = [...cards].sort((a, b) => b.added - a.added);
  const all = { id: ALL, name: ALL_NAME, cards: newest.map((c) => c.id) };
  const shelf = [all, ...binders];
  const binder = shelf.find((b) => b.id === open);
  const taken = (name, except) => norm(name) === norm(ALL_NAME) || binders.some((b) => b.id !== except && norm(b.name) === norm(name));

  const newBinder = dialog === "new" && (
    <NameDialog
      title="New binder"
      action="Create"
      taken={(n) => taken(n)}
      onClose={() => setDialog(null)}
      onSave={(name) => {
        const id = onCreate(name);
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
            const list = b.cards.map((id) => byId.get(id)).filter(Boolean);
            return (
              <Card key={b.id} className="gap-0 overflow-hidden py-0">
                <button type="button" className="flex flex-col gap-2 p-2.5 text-left" onClick={() => setOpen(b.id)}>
                  <Cover cards={list} />
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{b.name}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      {plural(copiesOf(list), "card")}
                      {b.id === ALL && <span className="rounded bg-accent px-1 text-[10px] font-bold text-accent-foreground">DEFAULT</span>}
                    </span>
                  </span>
                </button>
              </Card>
            );
          })}
          <button
            type="button"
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
  const list = binder.cards.map((id) => byId.get(id)).filter(Boolean);
  const own = binder.id !== ALL;
  // "Recently added": to the collection in All collection, to this binder in one of yours
  const place = new Map(binder.cards.map((id, i) => [id, i]));
  const matching = list.filter((c) => matchCard(c, query));
  const shown = filters ? sortCards(filterCards(matching, filters), filters.sort, own ? (c) => place.get(c.id) : undefined) : matching;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="size-11 shrink-0" onClick={() => setOpen(null)} aria-label="Back to all binders">
          <ChevronLeft className="size-6" />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg leading-tight font-extrabold">{binder.name}</h2>
          <p className="text-xs text-muted-foreground">{plural(copiesOf(list), "card")}{list.length !== copiesOf(list) ? ` · ${list.length} different` : ""}</p>
        </div>
        {own && (
          <>
            <Button variant="ghost" size="icon" className="size-11" onClick={() => setDialog("rename")} aria-label="Rename binder" title="Rename">
              <Pencil />
            </Button>
            <Button variant="ghost" size="icon" className="size-11 text-destructive" onClick={() => setDialog("delete")} aria-label="Delete binder" title="Delete">
              <Trash2 />
            </Button>
          </>
        )}
      </div>

      {own && (
        <Button className="h-11 w-full font-bold" onClick={() => setDialog("add")}>
          <Plus /> Add cards
        </Button>
      )}
      {query.trim() && list.length > 0 && <SearchCount shown={shown.length} total={list.length} query={query} onAll={() => setOpen(null)} />}
      {!query.trim() && filtering && list.length > 0 && (
        <p className="text-sm text-muted-foreground" role="status">
          {shown.length ? `${shown.length} of ${list.length} cards match your filters` : "No cards here match your filters."}
        </p>
      )}

      {!list.length && (
        <Card className="items-center gap-1 px-4 text-center text-sm text-muted-foreground">
          {own ? <p>This binder is empty. Press “Add cards” to fill it from your collection, or “Find card” below to add a new one.</p> : <p>No cards yet. Tap “Find card” below to add your first one.</p>}
        </Card>
      )}
      <GrowingGrid items={shown} resetKey={`${binder.id}|${query}|${JSON.stringify(filters || "")}`}>
        {(c) => <CardTile key={c.id} card={c} onClick={() => onOpenCard(c.id, binder.id)} />}
      </GrowingGrid>

      {dialog === "rename" && (
        <NameDialog
          title="Rename binder"
          action="Save"
          initial={binder.name}
          taken={(n) => taken(n, binder.id)}
          onClose={() => setDialog(null)}
          onSave={(name) => {
            onRename(binder.id, name);
            setDialog(null);
          }}
        />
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
