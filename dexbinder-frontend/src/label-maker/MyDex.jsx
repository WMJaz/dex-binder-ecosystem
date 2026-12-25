import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { DexMenuIcon } from "./menuIcons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "cn";
import { eraOf, loadSet, loadSetDate, loadSetDates, loadSetPrints, savedSetDates } from "./cards";
import { useSetInfo } from "./cardstore";
import { masterKey } from "./versions";
import { SetArt, artOf, useSetLogos } from "./SetArt";
import { dexSets, matchCard } from "./collection";
import { CardTile, GrowingGrid, Progress, SearchCount, SearchResults } from "./Collection";
import { Binder } from "./LoadingScreen";
import { filterSets, sortSets } from "./SortFilter";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// ---- Order of the sets: newest release first. Dates come from TCGdex once per set (cards.js); until a set's date
// is known, and for cards typed by hand, sets go after the dated ones, the most recently added first.
// Also gives each set's date line for the list: dateLine(g) → { state, date } as on the set page (useSetDate).
function useSetOrder(sets) {
  const [dates, setDates] = useState(savedSetDates);
  const [asked, setAsked] = useState({ keys: [], missed: [] }); // sets asked for so far, and those TCGdex couldn't be reached for
  const online = useOnline();
  const want = sets.filter((g) => g.setId && !dates[`${g.lang}:${g.setId}`]).map((g) => g.key).join("|");
  useEffect(() => {
    if (!want || !online) return;
    let live = true;
    const missed = [];
    const keys = sets.filter((g) => g.setId).map((g) => `${g.lang}:${g.setId}`);
    loadSetDates(sets, missed).then((all) => {
      if (!live) return;
      setDates(all);
      setAsked({ keys, missed });
    });
    return () => {
      live = false;
    };
  }, [want, online]); // eslint-disable-line react-hooks/exhaustive-deps
  const dateOf = (g) => (g.setId ? dates[`${g.lang}:${g.setId}`] || "" : "");
  const dateLine = (g) => {
    const date = dateOf(g);
    if (!g.setId) return { state: "none", date };
    if (date) return { state: "ok", date };
    if (!online || asked.missed.includes(`${g.lang}:${g.setId}`)) return { state: "offline", date };
    return { state: asked.keys.includes(`${g.lang}:${g.setId}`) ? "unknown" : "loading", date };
  };
  const ordered = [...sets].sort((a, b) => {
    const da = dateOf(a);
    const db = dateOf(b);
    if (da && db) return da === db ? a.name.localeCompare(b.name) : db.localeCompare(da);
    if (da || db) return da ? -1 : 1;
    return b.last - a.last;
  });
  return [ordered, dateLine];
}

// Whether the phone is online, kept up to date
function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    addEventListener("online", on);
    addEventListener("offline", on);
    return () => {
      removeEventListener("online", on);
      removeEventListener("offline", on);
    };
  }, []);
  return online;
}

// The list under era headings: eras in the order of their newest set (the list is already newest first), the
// sets keep their order inside an era. Sets with no known era (typed by hand) go under "Other sets" at the end.
function byEra(sets) {
  const groups = new Map();
  for (const g of sets) {
    const era = eraOf(g.setId, g.lang);
    if (!groups.has(era)) groups.set(era, []);
    groups.get(era).push(g);
  }
  const named = [...groups].filter(([era]) => era);
  return groups.has("") ? [...named, ["Other sets", groups.get("")]] : named;
}
const MASTER = "dexMasterSet"; // "1": My Dex also counts versions (master set)
// One set: the cards you have, and (when the set is known to the card database) the ones you are missing
const SHOW = [["all", "All"], ["have", "Have"], ["missing", "Missing"]];
// A set's release date for its page: the one kept on this device (My Dex keeps every set's date for its order), else
// asked from TCGdex once when online, then kept, offline too. { date: "2026-11-14" | "", state }
// state: "ok" | "none" (a set typed by hand: no date) | "offline" | "loading" | "unknown" (TCGdex has none)
function useSetDate(group) {
  const key = `${group.lang}:${group.setId}`;
  const [date, setDate] = useState(() => (group.setId ? savedSetDates()[key] || "" : ""));
  const isOnline = useOnline();
  const [failed, setFailed] = useState(false); // TCGdex couldn't be reached: as offline until the phone comes back online
  const online = isOnline && !failed;
  useEffect(() => setFailed(false), [isOnline]);
  const [unknown, setUnknown] = useState(false);
  useEffect(() => {
    if (!group.setId || date || !online) return;
    let live = true;
    loadSetDate(group.setId, group.lang).then(
      (d) => {
        if (!live) return;
        if (d) setDate(d);
        else setUnknown(true);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [key, online, date]); // eslint-disable-line react-hooks/exhaustive-deps
  const state = !group.setId ? "none" : date ? "ok" : unknown ? "unknown" : online ? "loading" : "offline";
  return { date, state };
}
// "Nov 14, 2026"
const longDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function SetDate({ group }) {
  const { date, state } = useSetDate(group);
  if (state === "none") return null;
  const text = {
    ok: `Released ${date && longDate(date)}`,
    offline: "Release date shows when you're online",
    loading: "Getting the release date…",
    unknown: "Release date not known",
  }[state];
  return (
    <p className={cn("-mt-1.5 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs font-semibold", state === "ok" ? "bg-muted text-foreground/80" : "bg-muted/60 text-muted-foreground italic")} data-set-date={state}>
      <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
      {text}
    </p>
  );
}

// The set list's date line: the full date, or a short note while it isn't known
function ListDate({ state, date }) {
  if (state === "none") return null;
  const text = { ok: date && longDate(date), offline: "Date shows when online", loading: "Getting date…", unknown: "Date not known" }[state];
  return (
    <span className={cn("-mt-0.5 flex items-center gap-1 text-xs text-muted-foreground", state !== "ok" && "italic")} data-list-date={state}>
      <CalendarDays className="size-3 shrink-0" aria-hidden="true" />
      {text}
    </span>
  );
}

// wished: the cards on your Wishlist ("en:sv08-217"), marked ♡ among the missing ones
// "‹ All sets": where it always was, and once the page scrolls past it, held under the top bar and the search bar on a solid
// strip with a line under it, so it's always one tap away on a long set
function StickyBack({ onBack }) {
  const bar = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const check = () => {
      const el = bar.current;
      if (!el) return;
      const css = getComputedStyle(document.documentElement);
      const head = (parseFloat(css.getPropertyValue("--head")) || 0) + (parseFloat(css.getPropertyValue("--search")) || 0);
      setStuck(window.scrollY > 0 && el.getBoundingClientRect().top <= head + 0.5);
    };
    check();
    addEventListener("scroll", check, { passive: true });
    addEventListener("resize", check);
    return () => {
      removeEventListener("scroll", check);
      removeEventListener("resize", check);
    };
  }, []);
  return (
    <div
      ref={bar}
      className={cn("sticky top-[calc(var(--head,0px)+var(--search,0px))] z-[9] -mx-3 border-b px-3 transition-[background-color,box-shadow]", stuck ? "bg-card shadow-sm" : "border-transparent bg-background")}
      data-stuck={stuck || undefined}
    >
      <Button variant="ghost" className="-ml-2.5 h-10 gap-1 px-2.5 font-semibold" onClick={onBack} aria-label="Back to all sets">
        <ChevronLeft className="size-5" /> All sets
      </Button>
    </div>
  );
}

function SetPage({ group, art, query, wished, onBack, onOpenCard, onOpenMissing }) {
  const [show, setShow] = useState("have"); // have: your cards; all: the whole set; missing: only the ones you lack
  const missing = show !== "have";
  const [full, setFull] = useState({ state: "idle", list: [] });
  const have = group.have; // different cards: two versions of one card count once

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
  // the set's small file (cardstore.js), kept for the windows of its cards before they are ever opened
  useSetInfo(group.setId, group.lang, navigator.onLine);

  // Master set (optional, kept in this browser): every version you have, of the set's prints (TCGdex's count)
  const [master, setMaster] = useState(() => {
    try {
      return localStorage.getItem(MASTER) === "1";
    } catch {
      return false;
    }
  });
  const [prints, setPrints] = useState(0);
  useEffect(() => {
    if (!master || !group.setId) return;
    let live = true;
    loadSetPrints(group.setId, group.lang).then((n) => live && setPrints(n), () => {});
    return () => {
      live = false;
    };
  }, [master, group.setId, group.lang]);
  const versionsHave = new Set(group.cards.map(masterKey).filter(Boolean)).size;
  const switchMaster = (on) => {
    setMaster(on);
    try {
      localStorage.setItem(MASTER, on ? "1" : "0");
    } catch {
      /* not remembered */
    }
  };

  // The whole set in order, your own copies in place of each card you have (each version of it)
  let grid = group.cards.map((c) => ({ card: c }));
  if (missing && full.state === "ok") {
    const mine = new Map();
    for (const c of group.cards) mine.set(c.cardId, [...(mine.get(c.cardId) || []), c]);
    const placed = new Set();
    grid = full.list.flatMap((s) => {
      const own = mine.get(s.cardId);
      if (!own) return [{ card: { ...s, id: s.cardId, qty: 1 }, missing: true }];
      own.forEach((c) => placed.add(c.id));
      return own.map((c) => ({ card: c }));
    });
    grid.push(...group.cards.filter((c) => !placed.has(c.id)).map((c) => ({ card: c })));
  }

  const found = grid.filter(({ card, missing: gone }) => (show !== "missing" || gone) && matchCard({ ...card, set: group.name }, query));

  return (
    <div className="space-y-3">
      {/* Back to the list (it stays under the top bar while a long set scrolls), then the set's "cover card": its
          logo, name, count and progress */}
      <StickyBack onBack={onBack} />
      <Card className="gap-3 px-4 py-4 sm:mx-auto sm:w-full sm:max-w-xl">
        <SetArt key={group.key} art={art} name={group.name} setId={group.setId} big />
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 truncate text-lg leading-tight font-extrabold">
            {group.name} {group.lang === "ja" && <span className="align-middle text-xs font-bold text-muted-foreground">JP</span>}
          </h2>
          <span className="shrink-0 text-xs font-semibold text-muted-foreground tabular-nums">{total ? `${have} of ${total}` : plural(have, "card")}</span>
        </div>
        <SetDate group={group} />
        {total > 0 && <Progress have={have} total={total} />}
        {group.setId && (
          <div className="space-y-1.5 border-t pt-3">
            <label className="flex min-h-9 items-center justify-between gap-3 text-sm font-semibold">
              Count versions (master set)
              <Switch checked={master} onCheckedChange={switchMaster} />
            </label>
            {master && (
              <>
                <div className="flex items-baseline justify-between gap-3 text-xs font-semibold text-muted-foreground tabular-nums">
                  <span>Versions</span>
                  <span>{prints ? `${versionsHave} of ${prints}` : plural(versionsHave, "version")}</span>
                </div>
                {prints > 0 && <Progress have={versionsHave} total={prints} gold />}
                <p className="text-xs text-muted-foreground">Normal, holo, reverse holo and 1st edition copies. Set the version of a card in its window.</p>
              </>
            )}
          </div>
        )}
      </Card>
      {group.setId ? (
        <div className="flex items-center gap-3 sm:justify-center">
          <div className="grid flex-1 grid-cols-3 gap-1 rounded-lg bg-muted p-1 sm:max-w-sm" role="group" aria-label="Show" data-tour="set-show">
            {SHOW.map(([v, name]) => (
              <Button key={v} type="button" variant={show === v ? "default" : "ghost"} className="h-9 font-bold" aria-pressed={show === v} onClick={() => setShow(v)}>
                {name}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">These cards were typed by hand, so the full set list is not known. Use “Find card” on a label to link a card to its set.</p>
      )}
      {missing && full.state === "error" && <p className="text-sm text-destructive">Could not load the set list. Check your internet and try again.</p>}
      {query.trim() && <SearchCount shown={found.length} total={grid.length} query={query} onAll={onBack} />}
      {show === "missing" && full.state === "ok" && !found.length && !query.trim() && (
        <p className="text-sm font-semibold text-primary">You have every card in this set!</p>
      )}
      {missing && full.state === "loading" ? (
        <SetLoading count={group.total} />
      ) : (
      <GrowingGrid items={found} resetKey={`${group.key}|${query}|${show}|${missing && full.state}`}>
        {({ card, missing: gone }) => (
          <CardTile
            key={card.id}
            card={{ ...card, set: "" }}
            missing={gone}
            wish={gone && wished.has(`${group.lang}:${card.cardId}`)}
            onClick={() => (gone ? onOpenMissing({ ...card, set: group.name, setId: group.setId, lang: group.lang, setCount: total }) : onOpenCard(card.id))}
          />
        )}
      </GrowingGrid>
      )}
    </div>
  );
}

// The whole set on its way (All, Missing): faded card shapes, with the binder animation and a line over them
function SetLoading({ count }) {
  const label = count ? `Loading all ${count} cards…` : "Loading the whole set…";
  return (
    <div role="status" aria-label={label} className="relative overflow-hidden rounded-xl">
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="block aspect-[63/88] animate-pulse rounded-md border bg-muted" />
        ))}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-start gap-3 bg-background/60 px-6 pt-8 text-center backdrop-blur-[1px]">
        <Binder />
        <p className="dex-dots text-sm font-bold" aria-hidden="true">
          {label.replace(/…$/, "")}
        </p>
      </div>
    </div>
  );
}

// filters: the Sort and filter choices (SortFilter.jsx)
export default function MyDex({ collection, query = "", filters, open, setOpen, onOpenCard, onOpenMissing }) {
  const [sets, dateLine] = useSetOrder(dexSets(collection.cards));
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

  if (group) return <SetPage key={group.key} group={group} art={artOf(logos, group)} query={query} wished={new Set((collection.wish || []).map((w) => `${w.lang}:${w.cardId}`))} onBack={() => setOpen(null)} onOpenCard={onOpenCard} onOpenMissing={onOpenMissing} />;
  if (query.trim()) return <SearchResults cards={collection.cards} query={query} onOpenCard={onOpenCard} />;

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-muted-foreground">
          {plural(copies, "card")} · {collection.cards.length} different · {filtering ? `${shown.length} of ${plural(sets.length, "set")}` : plural(sets.length, "set")}
        </p>
      </div>
      {!sets.length && (
        <Card className="items-center gap-2 px-4 text-center text-sm text-muted-foreground" data-tour="dex-sets">
          <DexMenuIcon className="size-20" />
          <p>Your Dex fills itself. Tap “Find card” below (or “Add to my collection” on a label): each card shows up here under its set.</p>
        </Card>
      )}
      {sets.length > 0 && !shown.length && <p className="text-sm text-muted-foreground">No sets match your filters.</p>}
      {/* Era headings only in newest-set order; any other order is one plain list */}
      {(filters?.sort && filters.sort !== "newest" ? [["", shown]] : byEra(shown)).map(([era, list], i) => (
        <section key={era || "all"} className="space-y-2 pt-1" aria-label={era || "Sets"} data-tour={i === 0 ? "dex-sets" : undefined}>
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
                        {g.total ? `${g.have}/${g.total}` : plural(g.have, "card")}
                      </span>
                    </span>
                    <ListDate {...dateLine(g)} />
                    {g.total > 0 && <Progress have={g.have} total={g.total} />}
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
