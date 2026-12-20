import { useEffect, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { loadSet } from "./cards";
import { dexSets, matchCard } from "./collection";
import { CardTile, GrowingGrid, Progress, SearchCount, SearchResults } from "./Collection";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// One set: the cards you have, and (when the set is known to the card database) the ones you are missing
function SetPage({ group, query, onBack, onOpenCard, onOpenMissing }) {
  const [missing, setMissing] = useState(false);
  const [full, setFull] = useState({ state: "idle", list: [] });
  const have = group.cards.length;

  useEffect(() => {
    if (!missing || !group.setId || full.state === "ok") return;
    let current = true;
    setFull({ state: "loading", list: [] });
    loadSet(group.setId, group.lang)
      .then((list) => current && setFull({ state: "ok", list }))
      .catch(() => current && setFull({ state: "error", list: [] }));
    return () => {
      current = false;
    };
  }, [missing, group.setId, group.lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = full.state === "ok" ? Math.max(full.list.length, group.total) : group.total;

  // The whole set in order, your own copy in place of each card you have
  let grid = group.cards.map((c) => ({ card: c }));
  if (missing && full.state === "ok") {
    const mine = new Map(group.cards.map((c) => [c.cardId, c]));
    const placed = new Set();
    grid = full.list.map((s) => {
      const c = mine.get(s.cardId);
      if (c) placed.add(c.id);
      return c ? { card: c } : { card: { ...s, id: s.cardId, qty: 1 }, missing: true };
    });
    grid.push(...group.cards.filter((c) => !placed.has(c.id)).map((c) => ({ card: c })));
  }

  const found = grid.filter(({ card }) => matchCard({ ...card, set: group.name }, query));

  return (
    <div className="space-y-3">
      {/* The arrow sits on the page's left edge; the name, the count and the progress line up after it */}
      <div className="flex items-start gap-1">
        <Button variant="ghost" size="icon" className="-ml-2.5 size-11 shrink-0" onClick={onBack} aria-label="Back to all sets">
          <ChevronLeft className="size-6" />
        </Button>
        <div className="min-w-0 flex-1 space-y-2 pt-0.5">
          <div>
            <h2 className="truncate text-lg leading-tight font-extrabold">
              {group.name} {group.lang === "ja" && <span className="align-middle text-xs font-bold text-muted-foreground">JP</span>}
            </h2>
            <p className="text-xs text-muted-foreground">{total ? `${have} of ${total} cards` : plural(have, "card")}</p>
          </div>
          {total > 0 && <Progress have={have} total={total} />}
        </div>
      </div>
      {group.setId ? (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <Switch checked={missing} onCheckedChange={setMissing} /> Show the cards I'm missing
          {full.state === "loading" && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
        </label>
      ) : (
        <p className="text-xs text-muted-foreground">These cards were typed by hand, so the full set list is not known. Use “Find card” on a label to link a card to its set.</p>
      )}
      {missing && full.state === "error" && <p className="text-sm text-destructive">Could not load the set list. Check your internet and try again.</p>}
      {query.trim() && <SearchCount shown={found.length} total={grid.length} query={query} onAll={onBack} />}
      <GrowingGrid items={found} resetKey={`${group.key}|${query}|${missing && full.state}`}>
        {({ card, missing: gone }) => (
          <CardTile
            key={card.id}
            card={{ ...card, set: "" }}
            missing={gone}
            onClick={() => (gone ? onOpenMissing({ ...card, set: group.name, setId: group.setId, lang: group.lang, setCount: total }) : onOpenCard(card.id))}
          />
        )}
      </GrowingGrid>
    </div>
  );
}

export default function MyDex({ collection, query = "", open, setOpen, onOpenCard, onOpenMissing }) {
  const sets = dexSets(collection.cards);
  const group = sets.find((g) => g.key === open);
  const copies = collection.cards.reduce((n, c) => n + c.qty, 0);

  if (group) return <SetPage key={group.key} group={group} query={query} onBack={() => setOpen(null)} onOpenCard={onOpenCard} onOpenMissing={onOpenMissing} />;
  if (query.trim()) return <SearchResults cards={collection.cards} query={query} onOpenCard={onOpenCard} />;

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-muted-foreground">
          {plural(copies, "card")} · {collection.cards.length} different · {plural(sets.length, "set")}
        </p>
      </div>
      {!sets.length && (
        <Card className="items-center gap-2 px-4 text-center text-sm text-muted-foreground">
          <BookOpen className="size-8" />
          <p>Your Dex fills itself. Tap “Find card” below (or “Add to my collection” on a label): each card shows up here under its set.</p>
        </Card>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {sets.map((g) => (
          <Card key={g.key} className="gap-0 py-0">
            <button type="button" className="flex items-center gap-3 p-3 text-left" onClick={() => setOpen(g.key)}>
              <span className="min-w-0 flex-1 space-y-1.5">
                <span className="flex items-baseline gap-2">
                  <span className="truncate font-bold">{g.name}</span>
                  {g.lang === "ja" && <span className="shrink-0 text-[10px] font-bold text-muted-foreground">JP</span>}
                  <span className="ml-auto shrink-0 text-xs font-semibold text-muted-foreground tabular-nums">
                    {g.total ? `${g.cards.length}/${g.total}` : plural(g.cards.length, "card")}
                  </span>
                </span>
                {g.total > 0 && <Progress have={g.cards.length} total={g.total} />}
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </button>
          </Card>
        ))}
      </div>
    </div>
  );
}
