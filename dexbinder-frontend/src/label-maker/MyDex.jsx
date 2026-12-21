import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "cn";
import { loadSet, loadSetDates, loadSetLogos, savedSetDates, savedSetEras } from "./cards";
import { dexSets, matchCard } from "./collection";
import { CardTile, GrowingGrid, Progress, SearchCount, SearchResults } from "./Collection";
import { filterSets, sortSets } from "./SortFilter";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// ---- Set logos (from TCGdex, only to show which set it is). English sets only: TCGdex has no Japanese logos.
function useSetLogos() {
  const [logos, setLogos] = useState({});
  useEffect(() => {
    let live = true;
    loadSetLogos()
      .then((map) => live && setLogos(map))
      .catch(() => {}); // offline the first time, or TCGdex down: the sets show without logos
    return () => {
      live = false;
    };
  }, []);
  return logos;
}
// ---- Order of the sets: newest release first. Dates come from TCGdex once per set (cards.js); until a set's date
// is known, and for cards typed by hand, sets go after the dated ones, the most recently added first.
function useSetOrder(sets) {
  const [dates, setDates] = useState(savedSetDates);
  const want = sets.filter((g) => g.setId && !dates[`${g.lang}:${g.setId}`]).map((g) => g.key).join("|");
  useEffect(() => {
    if (!want) return;
    let live = true;
    loadSetDates(sets).then((all) => live && setDates(all));
    return () => {
      live = false;
    };
  }, [want]); // eslint-disable-line react-hooks/exhaustive-deps
  const dateOf = (g) => (g.setId ? dates[`${g.lang}:${g.setId}`] || "" : "");
  return [...sets].sort((a, b) => {
    const da = dateOf(a);
    const db = dateOf(b);
    if (da && db) return da === db ? a.name.localeCompare(b.name) : db.localeCompare(da);
    if (da || db) return da ? -1 : 1;
    return b.last - a.last;
  });
}

const artOf = (logos, g) => (g.setId && g.lang !== "ja" ? logos[g.setId] || {} : {});

// The series a set belongs to, from its id (English and Japanese ids), for the name badge
const SERIES = [
  [/^(me\d|m\d|m-p$|mbg$|mc$|mep$|mee$)/i, "Mega Evolution"],
  [/^sv/i, "Scarlet & Violet"],
  [/^(swsh|s\d|cel25|fut20)/i, "Sword & Shield"],
  [/^(sm|det1$)/i, "Sun & Moon"],
  [/^(xy|g1$|dc1$|cp\d)/i, "XY"],
  [/^(bw|dv1$|ebb$)/i, "Black & White"],
  [/^(hgss|col1$|l\d|ll$)/i, "HeartGold & SoulSilver"],
  [/^(pl\d|ru1$)/i, "Platinum"],
  [/^dp/i, "Diamond & Pearl"],
  [/^(ex\d|pcg|adv|pop\d|np$)/i, "EX"],
  [/^(ecard|e\d$)/i, "e-Card"],
  [/^(neo|si1$)/i, "Neo"],
  [/^gym/i, "Gym"],
  [/^(base|pmcg)/i, "Original series"],
];
const seriesOf = (setId) => (setId ? SERIES.find(([re]) => re.test(setId))?.[1] || "" : "");
// The list under era headings: eras in the order of their newest set (the list is already newest first), the
// sets keep their order inside an era. Sets with no known era (typed by hand) go under "Other sets" at the end.
function byEra(sets) {
  const eras = savedSetEras();
  const groups = new Map();
  for (const g of sets) {
    const era = seriesOf(g.setId) || (g.setId && eras[`${g.lang}:${g.setId}`]) || "";
    if (!groups.has(era)) groups.set(era, []);
    groups.get(era).push(g);
  }
  const named = [...groups].filter(([era]) => era);
  return groups.has("") ? [...named, ["Other sets", groups.get("")]] : named;
}
// Two letters for the badge: a number in the name if it has one (151), else the first letters of two words
function initials(name) {
  const words = String(name || "").split(/[\s\-–:&]+/).filter(Boolean);
  const number = words.find((w) => /^\d+$/.test(w));
  if (number) return number.slice(0, 3);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : Array.from(words[0] || "?").slice(0, 2).join("");
  return letters.toUpperCase();
}

// The app's own badge for a set with no logo (new sets, Japanese sets, cards typed by hand): never an imitation
// of an official logo, just the set's name in the app's colors
function SetBadge({ name, series, big }) {
  if (!big)
    return (
      <span className="flex h-9 w-14 items-center justify-center rounded-lg border-2 border-gold bg-primary text-sm font-extrabold tracking-wide text-primary-foreground">
        {initials(name)}
      </span>
    );
  return (
    <span className="mx-auto block w-full max-w-60 rounded-xl border-[3px] border-gold bg-primary px-3 py-2.5 text-center text-primary-foreground">
      {series && <span className="block text-[10px] font-bold tracking-[0.14em] uppercase opacity-90">{series}</span>}
      <span className="block text-xl leading-tight font-extrabold break-words">{name}</span>
    </span>
  );
}

// A set's picture: its logo; else its symbol (list only); else the app's badge. A picture that fails to load
// moves on to the next one.
function SetArt({ art, name, setId, big }) {
  const [bad, setBad] = useState({});
  const fail = (src) => () => setBad((b) => ({ ...b, [src]: true }));
  const img = (src, className) => <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={fail(src)} className={cn("object-contain", className)} />;
  if (art.logo && !bad[art.logo]) return img(art.logo, big ? "mx-auto h-20 w-full max-w-60" : "h-10 w-16");
  if (!big && art.symbol && !bad[art.symbol]) return img(art.symbol, "size-8");
  return <SetBadge name={name} series={seriesOf(setId)} big={big} />;
}

// One set: the cards you have, and (when the set is known to the card database) the ones you are missing
const SHOW = [["all", "All"], ["have", "Have"], ["missing", "Missing"]];
function SetPage({ group, art, query, onBack, onOpenCard, onOpenMissing }) {
  const [show, setShow] = useState("have"); // have: your cards; all: the whole set; missing: only the ones you lack
  const missing = show !== "have";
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

  const found = grid.filter(({ card, missing: gone }) => (show !== "missing" || gone) && matchCard({ ...card, set: group.name }, query));

  return (
    <div className="space-y-3">
      {/* Back to the list, then the set's "cover card": its logo, name, count and progress */}
      <Button variant="ghost" className="-ml-2.5 h-10 gap-1 px-2.5 font-semibold" onClick={onBack} aria-label="Back to all sets">
        <ChevronLeft className="size-5" /> All sets
      </Button>
      <Card className="gap-3 px-4 py-4 sm:mx-auto sm:w-full sm:max-w-xl">
        <SetArt key={group.key} art={art} name={group.name} setId={group.setId} big />
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 truncate text-lg leading-tight font-extrabold">
            {group.name} {group.lang === "ja" && <span className="align-middle text-xs font-bold text-muted-foreground">JP</span>}
          </h2>
          <span className="shrink-0 text-xs font-semibold text-muted-foreground tabular-nums">{total ? `${have} of ${total}` : plural(have, "card")}</span>
        </div>
        {total > 0 && <Progress have={have} total={total} />}
      </Card>
      {group.setId ? (
        <div className="flex items-center gap-3 sm:justify-center">
          <div className="grid max-w-sm flex-1 grid-cols-3 gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Show">
            {SHOW.map(([v, name]) => (
              <Button key={v} type="button" variant={show === v ? "default" : "ghost"} className="h-9 font-bold" aria-pressed={show === v} onClick={() => setShow(v)}>
                {name}
              </Button>
            ))}
          </div>
          {full.state === "loading" && <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading the set" />}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">These cards were typed by hand, so the full set list is not known. Use “Find card” on a label to link a card to its set.</p>
      )}
      {missing && full.state === "error" && <p className="text-sm text-destructive">Could not load the set list. Check your internet and try again.</p>}
      {query.trim() && <SearchCount shown={found.length} total={grid.length} query={query} onAll={onBack} />}
      {show === "missing" && full.state === "ok" && !found.length && !query.trim() && (
        <p className="text-sm font-semibold text-primary">You have every card in this set!</p>
      )}
      <GrowingGrid items={found} resetKey={`${group.key}|${query}|${show}|${missing && full.state}`}>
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

// filters: the Sort and filter choices (SortFilter.jsx)
export default function MyDex({ collection, query = "", filters, open, setOpen, onOpenCard, onOpenMissing }) {
  const sets = useSetOrder(dexSets(collection.cards));
  const shown = filters ? sortSets(filterSets(sets, filters), filters.sort) : sets;
  const filtering = filters && (filters.lang || filters.progress);
  const group = sets.find((g) => g.key === open);
  const copies = collection.cards.reduce((n, c) => n + c.qty, 0);
  const logos = useSetLogos();
  // A set opens at its top; "All sets" comes back to where you were in the list
  const listY = useRef(0);
  const opened = Boolean(group);
  useLayoutEffect(() => {
    if (opened) window.scrollTo(0, 0);
    else if (listY.current) window.scrollTo(0, listY.current);
  }, [opened]);

  if (group) return <SetPage key={group.key} group={group} art={artOf(logos, group)} query={query} onBack={() => setOpen(null)} onOpenCard={onOpenCard} onOpenMissing={onOpenMissing} />;
  if (query.trim()) return <SearchResults cards={collection.cards} query={query} onOpenCard={onOpenCard} />;

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-muted-foreground">
          {plural(copies, "card")} · {collection.cards.length} different · {filtering ? `${shown.length} of ${plural(sets.length, "set")}` : plural(sets.length, "set")}
        </p>
      </div>
      {!sets.length && (
        <Card className="items-center gap-2 px-4 text-center text-sm text-muted-foreground">
          <BookOpen className="size-8" />
          <p>Your Dex fills itself. Tap “Find card” below (or “Add to my collection” on a label): each card shows up here under its set.</p>
        </Card>
      )}
      {sets.length > 0 && !shown.length && <p className="text-sm text-muted-foreground">No sets match your filters.</p>}
      {/* Era headings only in newest-set order; any other order is one plain list */}
      {(filters?.sort && filters.sort !== "newest" ? [["", shown]] : byEra(shown)).map(([era, list]) => (
        <section key={era || "all"} className="space-y-2 pt-1" aria-label={era || "Sets"}>
          {era && <h2 className="flex items-center gap-2 px-0.5 text-xs font-extrabold tracking-wide text-primary after:h-px after:flex-1 after:bg-border">{era}</h2>}
          <div className="grid gap-2 sm:grid-cols-2">
            {list.map((g) => (
              <Card key={g.key} className="gap-0 py-0">
                <button type="button" className="flex items-center gap-3 p-3 text-left" onClick={() => ((listY.current = window.scrollY), setOpen(g.key))}>
                  {/* The set's logo; else its symbol; else the app's badge with its initials */}
                  <span className="flex h-10 w-16 shrink-0 items-center justify-center" aria-hidden="true">
                    <SetArt art={artOf(logos, g)} name={g.name} setId={g.setId} />
                  </span>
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
        </section>
      ))}
    </div>
  );
}
