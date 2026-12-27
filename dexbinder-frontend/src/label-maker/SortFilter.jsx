// Sort and filter for My Binder and My Dex: one button beside the search, a sheet with the choices, and a chip
// for each filter that is on (tap its × to take it off). The choices are remembered in this browser per page.
import { useEffect, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "cn";
import { rarityFromCode, savedSetDates } from "./cards";
import { byNumber } from "./collection";
import { versionBadge } from "./versions";

// Pokémon types, in the order the game lists them, with their color (text: the color that reads on it)
export const TYPES = [
  ["Grass", "#3f9b3f", "#fff"], ["Fire", "#e4572e", "#fff"], ["Water", "#2f80c8", "#fff"], ["Lightning", "#f2c200", "#3a2a00"],
  ["Psychic", "#9b59b6", "#fff"], ["Fighting", "#b5651d", "#fff"], ["Darkness", "#3b4252", "#fff"], ["Metal", "#7f8c8d", "#fff"],
  ["Dragon", "#a8860b", "#fff"], ["Fairy", "#e0609a", "#fff"], ["Colorless", "#c9ccd1", "#2a2a2a"],
];
const CATEGORIES = [["Pokemon", "Pokémon"], ["Trainer", "Trainer"], ["Energy", "Energy"]];
const LANGS = [["en", "English"], ["ja", "Japanese"]];
export const BINDER_SORTS = [["new", "Recently added"], ["old", "Oldest added"], ["name", "Name A–Z"], ["set", "Set"], ["rarity", "Rarity"]];
export const DEX_SORTS = [["newest", "Newest set"], ["complete", "Most complete"], ["name", "Name A–Z"], ["recent", "Recently added to"]];
const PROGRESS = [["progress", "In progress"], ["done", "Completed"]];
// Version groups (versions.js badge tones): any of them
const VERSIONS = [["plain", "Normal"], ["holo", "Holo"], ["reverse", "Reverse holo"], ["stamp", "Stamped & others"], ["prize", "Prize Pack"], ["unset", "Version not set"]];

export const BINDER = { sort: "new", lang: "", cat: "", types: [], rarity: "", dupes: false, versions: [] };
export const DEX = { sort: "newest", lang: "", progress: "" };
const KEY = "dexSortFilter";
const pick = (v, list, fallback) => (list.some(([k]) => k === v) ? v : fallback);

// What was saved, checked: anything unknown falls back to the default
function load() {
  let x = {};
  try {
    x = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    /* damaged: defaults */
  }
  const b = x.binder || {};
  const d = x.dex || {};
  return {
    binder: {
      sort: pick(b.sort, BINDER_SORTS, "new"),
      lang: pick(b.lang, LANGS, ""),
      cat: pick(b.cat, CATEGORIES, ""),
      types: Array.isArray(b.types) ? b.types.filter((t) => TYPES.some(([n]) => n === t)) : [],
      rarity: typeof b.rarity === "string" ? b.rarity.slice(0, 60) : "",
      dupes: b.dupes === true,
      versions: Array.isArray(b.versions) ? b.versions.filter((v) => VERSIONS.some(([k]) => k === v)) : [],
    },
    dex: { sort: pick(d.sort, DEX_SORTS, "newest"), lang: pick(d.lang, LANGS, ""), progress: pick(d.progress, PROGRESS, "") },
  };
}
export function useSortFilter() {
  const [prefs, setPrefs] = useState(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* full: the choices just aren't remembered */
    }
  }, [prefs]);
  const change = (page, patch) => setPrefs((p) => ({ ...p, [page]: { ...p[page], ...patch } }));
  const reset = (page) => setPrefs((p) => ({ ...p, [page]: page === "dex" ? DEX : BINDER }));
  return [prefs, change, reset];
}

// ---- Cards (My Binder)
export const rarityOf = (c) => c.rarityName || rarityFromCode(c.rarity) || "";
// Rarest first: a score from the rarity's name (English and Japanese rarity names)
function rarityScore(c) {
  const r = rarityOf(c).toLowerCase();
  if (!r) return -1;
  if (/hyper|crown|gold|black white|mega attack/.test(r)) return 9;
  if (/special (illustration|art)/.test(r)) return 8;
  if (/ultra|super rare/.test(r)) return 7;
  if (/illustration|art rare|character/.test(r)) return 6;
  if (/shiny|radiant|amazing/.test(r)) return 5;
  if (/double|ace/.test(r)) return 4;
  if (/holo/.test(r)) return 3;
  if (/promo/.test(r)) return 2.5;
  if (/uncommon/.test(r)) return 1;
  if (/common/.test(r)) return 0;
  return 2;
}
// A card whose type isn't known yet (still being filled in) shows under every type, so nothing goes missing.
// Cards typed by hand have no type: they only show when no type is chosen.
const known = (c) => Boolean(c.category);
export function filterCards(list, f) {
  return list.filter(
    (c) =>
      (!f.lang || c.lang === f.lang) &&
      (!f.cat || (c.cardId && (!known(c) || c.category === f.cat))) &&
      (!f.types.length || (c.cardId && (!known(c) || (c.category === "Pokemon" && (c.types || []).some((t) => f.types.includes(t)))))) &&
      (!f.rarity || rarityOf(c) === f.rarity) &&
      (!f.dupes || c.qty > 1) &&
      (!f.versions?.length || f.versions.includes(versionBadge(c.version || "").tone))
  );
}
// recency(c): bigger is more recent (when it was added to the collection, or to this binder)
export function sortCards(list, sort, recency = (c) => c.added) {
  const out = [...list];
  const byName = (a, b) => a.name.localeCompare(b.name) || a.set.localeCompare(b.set) || byNumber(a, b);
  if (sort === "new") return out.sort((a, b) => recency(b) - recency(a));
  if (sort === "old") return out.sort((a, b) => recency(a) - recency(b));
  if (sort === "name") return out.sort(byName);
  if (sort === "rarity") return out.sort((a, b) => rarityScore(b) - rarityScore(a) || byName(a, b));
  // set: the newest set first (release dates kept by My Dex), then by card number
  const dates = savedSetDates();
  const date = (c) => (c.setId && dates[`${c.lang}:${c.setId}`]) || "";
  return out.sort((a, b) => date(b).localeCompare(date(a)) || a.set.localeCompare(b.set) || byNumber(a, b));
}
export const binderFilters = (f) => (f.lang ? 1 : 0) + (f.cat ? 1 : 0) + f.types.length + (f.rarity ? 1 : 0) + (f.dupes ? 1 : 0) + (f.versions?.length || 0);

// ---- Sets (My Dex). The list comes in newest-set order already.
const done = (g) => g.total > 0 && g.have >= g.total;
export function filterSets(sets, f) {
  return sets.filter((g) => (!f.lang || g.lang === f.lang) && (!f.progress || (f.progress === "done") === done(g)));
}
export function sortSets(sets, sort) {
  const out = [...sets];
  const pct = (g) => (g.total ? g.have / g.total : -1);
  if (sort === "complete") return out.sort((a, b) => pct(b) - pct(a));
  if (sort === "name") return out.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "recent") return out.sort((a, b) => b.last - a.last);
  return out;
}
export const dexFilters = (f) => (f.lang ? 1 : 0) + (f.progress ? 1 : 0);

// ---- On screen
const label = (list, v) => list.find(([k]) => k === v)?.[1] || v;

export function SortFilterButton({ count, onClick }) {
  return (
    <Button variant="outline" size="icon" className="relative size-11 shrink-0 text-primary" onClick={onClick} aria-label={count ? `Sort and filter, ${count} on` : "Sort and filter"} title="Sort and filter">
      <SlidersHorizontal className="size-5" />
      {count > 0 && (
        <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">{count}</span>
      )}
    </Button>
  );
}

// The filters that are on, each with an × to take it off
export function FilterChips({ page, f, onChange }) {
  const chips =
    page === "dex"
      ? [f.lang && [label(LANGS, f.lang), { lang: "" }], f.progress && [label(PROGRESS, f.progress), { progress: "" }]]
      : [
          f.lang && [label(LANGS, f.lang), { lang: "" }],
          f.cat && [label(CATEGORIES, f.cat), { cat: "" }],
          ...f.types.map((t) => [t, { types: f.types.filter((x) => x !== t) }]),
          f.rarity && [f.rarity, { rarity: "" }],
          f.dupes && ["2+ copies", { dupes: false }],
          ...(f.versions || []).map((v) => [label(VERSIONS, v), { versions: f.versions.filter((x) => x !== v) }]),
        ];
  const on = chips.filter(Boolean);
  if (!on.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Filters on">
      {on.map(([name, off]) => (
        <button
          key={name}
          type="button"
          onClick={() => onChange(off)}
          className="inline-flex h-7 items-center gap-1 rounded-full border bg-card pr-1.5 pl-2.5 text-xs font-semibold hover:bg-muted"
          aria-label={`Remove filter: ${name}`}
        >
          {name} <X className="size-3.5 text-muted-foreground" />
        </button>
      ))}
    </div>
  );
}

function Chip({ on, onClick, color, children }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      style={on && color ? { background: color[0], borderColor: color[0], color: color[1] } : undefined}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors",
        on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"
      )}
    >
      {color && !on && <span className="size-2.5 rounded-full ring-1 ring-foreground/25" style={{ background: color[0] }} aria-hidden="true" />}
      {children}
    </button>
  );
}
function Group({ title, children }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-xs font-extrabold tracking-wide text-muted-foreground">{title}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}
// One choice of a list: tapping the chosen one again sets it back to "All" (empty)
const one = (list, value, set, allName) => [
  allName && <Chip key="" on={!value} onClick={() => set("")}>{allName}</Chip>,
  ...list.map(([k, name]) => (
    <Chip key={k} on={value === k} onClick={() => set(value === k && allName ? "" : k)}>{name}</Chip>
  )),
];

// The sheet: a panel from the bottom on a phone, a window on a computer. Changes apply as you tap;
// the big button shows how many cards (or sets) that leaves, and closes the sheet.
// sorts and defaultSort: another list of orders (a shared binder: binder order, price); copies: false hides 2+ copies
export function SortFilterSheet({ page, f, onChange, onReset, shown, rarities = [], sorts, defaultSort, copies = true, onClose }) {
  const dex = page === "dex";
  const on = dex ? dexFilters(f) : binderFilters(f);
  const noun = dex ? (shown === 1 ? "set" : "sets") : shown === 1 ? "card" : "cards";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="flex max-h-[88dvh] flex-col gap-0 p-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-none max-sm:rounded-t-2xl max-sm:border-x-0 max-sm:border-b-0"
        aria-describedby={undefined}
      >
        <div className="flex items-center gap-3 border-b px-4 py-3 pr-12">
          <DialogTitle className="text-base font-extrabold">Sort and filter</DialogTitle>
          <DialogDescription className="sr-only">Choose the order, and which {dex ? "sets" : "cards"} to show.</DialogDescription>
          {(on > 0 || f.sort !== (defaultSort || (dex ? "newest" : "new"))) && (
            <Button variant="link" className="ml-auto h-8 px-0 font-semibold" onClick={onReset}>
              Reset
            </Button>
          )}
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
          <Group title="SORT BY">{one(sorts || (dex ? DEX_SORTS : BINDER_SORTS), f.sort, (sort) => onChange({ sort }))}</Group>
          {dex ? (
            <>
              <Group title="LANGUAGE">{one(LANGS, f.lang, (lang) => onChange({ lang }), "All")}</Group>
              <Group title="PROGRESS">{one(PROGRESS, f.progress, (progress) => onChange({ progress }), "All")}</Group>
            </>
          ) : (
            <>
              <Group title="CARD TYPE">{one(CATEGORIES, f.cat, (cat) => onChange({ cat, types: cat && cat !== "Pokemon" ? [] : f.types }), "All")}</Group>
              {(!f.cat || f.cat === "Pokemon") && (
                <Group title="POKÉMON TYPE">
                  {TYPES.map(([t, bg, fg]) => (
                    <Chip key={t} on={f.types.includes(t)} color={[bg, fg]} onClick={() => onChange({ types: f.types.includes(t) ? f.types.filter((x) => x !== t) : [...f.types, t] })}>
                      {t}
                    </Chip>
                  ))}
                </Group>
              )}
              <Group title="LANGUAGE">{one(LANGS, f.lang, (lang) => onChange({ lang }), "All")}</Group>
              {rarities.length > 0 && (
                <Group title="RARITY">{one(rarities.map((r) => [r, r]), f.rarity, (rarity) => onChange({ rarity }), "All")}</Group>
              )}
              <Group title="VERSION (ANY OF THEM)">
                {VERSIONS.map(([k, name]) => {
                  const on = f.versions.includes(k);
                  return (
                    <Chip key={k} on={on} onClick={() => onChange({ versions: on ? f.versions.filter((x) => x !== k) : [...f.versions, k] })}>
                      {name}
                    </Chip>
                  );
                })}
              </Group>
              {copies && (
                <Group title="COPIES">
                  <Chip on={f.dupes} onClick={() => onChange({ dupes: !f.dupes })}>2 or more (for trading)</Chip>
                </Group>
              )}
            </>
          )}
        </div>
        <div className="border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <Button className="h-12 w-full text-base font-bold" onClick={onClose}>
            {shown ? `Show ${shown} ${noun}` : `No ${noun} match. Close`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
