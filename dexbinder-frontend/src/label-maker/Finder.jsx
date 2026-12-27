// Advance Finder: search every card with detailed filters (finder.js). Online it asks TCGdex; once a card database
// is downloaded it searches that, instantly and also offline. Tapping a card opens its window (prices, add, label).
import { useEffect, useMemo, useState } from "react";
import { Camera, ChevronDown, CircleCheck, Download, Loader2, RefreshCw, Search, SlidersHorizontal, Trash2, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { ScanTip } from "./ScanTip";
import { codeFirst, withCode } from "./setcodes";
import { CardTile, ClearButtons, GrowingGrid, StickyStrip } from "./Collection";
import { EmptyState } from "./EmptyState";
import { Binder } from "./LoadingScreen";
import { FinderMenuIcon } from "./menuIcons";
import { TYPES as TYPE_COLORS } from "./SortFilter";
import Scanner from "./Scanner";
import { ScanReport } from "./ScanReport";
import { scannerStatus } from "./scan";
import { englishName, loadSpecies } from "./japan";
import {
  CATEGORIES, EMPTY, ENERGIES, FORMATS, MARKS, OPS, SORTS, STAGES, SUFFIXES, TRAINERS,
  dbManifest, dbOnlyOn, detailsFromRow, downloadDb, filterCount, keptDb, loadDb, onlineLists, removeDb, searchDb, searchOnline, searchable,
} from "./finder";

const LANGS = [["en", "English"], ["ja", "Japanese"]];
const PREFS = "dexFinderPrefs";
function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) || "{}") || {};
    const f = { ...EMPTY, ...(p.f && typeof p.f === "object" ? p.f : {}) };
    for (const k of Object.keys(EMPTY)) if (Array.isArray(EMPTY[k]) !== Array.isArray(f[k])) f[k] = EMPTY[k];
    return { lang: p.lang === "ja" ? "ja" : "en", sort: SORTS.some(([s]) => s === p.sort) ? p.sort : "new", f };
  } catch {
    return { lang: "en", sort: "new", f: EMPTY };
  }
}
const mb = (bytes) => `${Math.max(0.1, bytes / 1e6).toFixed(1)} MB`;
const short = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
const day = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
const label = (list, v) => list.find(([k]) => k === v)?.[1] || v;
const opSign = { gte: "≥", lte: "≤", eq: "=" };
// A scanner match as a result in the list (the same shape as a search result)
const fromScan = (m) => ({
  key: m.key,
  cardId: m.id,
  lang: m.lang,
  name: m.lang === "ja" && m.en ? englishName(m.name, m.en) : m.name,
  number: String(m.localId),
  img: m.image ? `${m.image}/low.webp` : "",
  setId: m.id.slice(0, Math.max(0, m.id.length - String(m.localId).length - 1)),
  setName: m.setName,
  en: m.en || m.name,
});
// The card's row in a downloaded database, if it is there
function rowOf(d, r) {
  if (r.row) return r.row;
  const i = d.sets.findIndex((x) => x[0] === r.setId);
  return i < 0 ? null : d.rows.find((c) => c[0] === i && String(c[1]) === r.number) || null;
}

function Chip({ on, onClick, color, children }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      style={on && color ? { background: color[0], borderColor: color[0], color: color[1] } : undefined}
      className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}
    >
      {color && !on && <span className="size-2.5 rounded-full ring-1 ring-foreground/25" style={{ background: color[0] }} aria-hidden="true" />}
      {children}
    </button>
  );
}
// One of a list (tap the chosen one again for "any")
const pickOne = (list, value, set) => list.map(([k, name]) => <Chip key={k} on={value === k} onClick={() => set(value === k ? "" : k)}>{name}</Chip>);
// Any of the types (several can be on)
const pickTypes = (value, set) =>
  TYPE_COLORS.map(([t, bg, fg]) => (
    <Chip key={t} on={value.includes(t)} color={[bg, fg]} onClick={() => set(value.includes(t) ? value.filter((x) => x !== t) : [...value, t])}>
      {t}
    </Chip>
  ));
function Section({ title, summary, children, open = true }) {
  return (
    <details open={open} className="group rounded-xl border bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 font-bold [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{title}</span>
        {summary && <span className="truncate text-xs font-semibold text-muted-foreground">{summary}</span>}
        <span className="text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
      </summary>
      <div className="space-y-3 border-t px-3 py-3">{children}</div>
    </details>
  );
}
const Field = ({ title, children }) => (
  <fieldset className="space-y-1.5">
    <legend className="mb-1.5 text-xs font-extrabold tracking-wide text-muted-foreground">{title}</legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
);
const selectClass = "h-10 rounded-md border bg-card px-2 text-base md:text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
function Compare({ name, op, value, onOp, onValue, max }) {
  return (
    <div className="flex items-center gap-2">
      <select aria-label={`${name}: how to compare`} className={selectClass} value={op} onChange={(e) => onOp(e.target.value)}>
        {OPS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
      </select>
      <Input aria-label={name} type="number" inputMode="numeric" min={0} max={max} className="h-10 w-24 text-base md:text-sm" placeholder="any" value={value} onChange={(e) => onValue(e.target.value.replace(/[^\d]/g, "").slice(0, 4))} />
    </div>
  );
}

// All the filters, grouped. db: the database is in use (its extra filters show)
function Filters({ f, set, db, lists, lang }) {
  const pokemon = !f.cat || f.cat === "Pokemon";
  return (
    <div className="space-y-3">
      <Section title="Card" summary={[label(CATEGORIES, f.cat), f.trainer && label(TRAINERS, f.trainer), f.energy].filter(Boolean).join(" · ")}>
        <Field title="CARD TYPE">{pickOne(CATEGORIES, f.cat, (cat) => set({ cat, trainer: "", energy: "", ...(cat && cat !== "Pokemon" ? { types: [], stage: "", suffix: "", hp: "", rt: "", dex: "", weak: [], resist: [], ability: "", cost: "" } : {}) }))}</Field>
        {f.cat === "Trainer" && <Field title="TRAINER TYPE">{pickOne(TRAINERS, f.trainer, (trainer) => set({ trainer }))}</Field>}
        {f.cat === "Energy" && <Field title="ENERGY">{pickOne(ENERGIES, f.energy, (energy) => set({ energy }))}</Field>}
      </Section>
      {pokemon && (
        <Section title="Pokémon" summary={[...f.types, label(STAGES, f.stage), f.suffix, f.hp && `HP ${opSign[f.hpOp]} ${f.hp}`].filter(Boolean).join(" · ")}>
          <Field title="TYPE (ANY OF THEM)">{pickTypes(f.types, (types) => set({ types }))}</Field>
          <Field title="STAGE">{pickOne(STAGES, f.stage, (stage) => set({ stage }))}</Field>
          <Field title="MECHANIC">{pickOne(SUFFIXES, f.suffix, (suffix) => set({ suffix }))}</Field>
          <Field title="HP"><Compare name="HP" op={f.hpOp} value={f.hp} max={999} onOp={(hpOp) => set({ hpOp })} onValue={(hp) => set({ hp })} /></Field>
          <Field title="RETREAT COST"><Compare name="Retreat cost" op={f.rtOp} value={f.rt} max={5} onOp={(rtOp) => set({ rtOp })} onValue={(rt) => set({ rt })} /></Field>
          <Field title="POKÉDEX NUMBER">
            <Input aria-label="Pokédex number" type="number" inputMode="numeric" min={1} className="h-10 w-28 text-base md:text-sm" placeholder="e.g. 25" value={f.dex} onChange={(e) => set({ dex: e.target.value.replace(/[^\d]/g, "").slice(0, 4) })} />
          </Field>
        </Section>
      )}
      <Section title="Collection" summary={[f.set && (lists.setNames[f.set] || f.set), f.rarity, f.illus && `Art: ${f.illus}`].filter(Boolean).join(" · ")} open={false}>
        <label className="block space-y-1.5">
          <span className="text-xs font-extrabold tracking-wide text-muted-foreground">SET</span>
          <select className={cn(selectClass, "w-full")} value={f.set} onChange={(e) => set({ set: e.target.value })}>
            <option value="">Any set</option>
            {lists.sets.map((s) => <option key={s.id} value={s.id}>{withCode(s.name, lang, s.id)}</option>)}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-extrabold tracking-wide text-muted-foreground">RARITY</span>
          <select className={cn(selectClass, "w-full")} value={f.rarity} onChange={(e) => set({ rarity: e.target.value })}>
            <option value="">Any rarity</option>
            {lists.rarities.map((r) => <option key={r} value={r}>{r.replace(/(^|\s)\p{Ll}/gu, (m) => m.toUpperCase())}</option>)}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-extrabold tracking-wide text-muted-foreground">ILLUSTRATOR</span>
          <Input className="h-10 text-base md:text-sm" placeholder="e.g. Mitsuhiro Arita" value={f.illus} onChange={(e) => set({ illus: e.target.value.slice(0, 60) })} />
        </label>
      </Section>
      <Section title="Play" summary={[f.legal && `${label(FORMATS, f.legal)} legal`, f.reg && `Mark ${f.reg}`].filter(Boolean).join(" · ")} open={false}>
        {lang !== "ja" && <Field title="LEGAL IN">{pickOne(FORMATS, f.legal, (legal) => set({ legal }))}</Field>}
        <Field title="REGULATION MARK">{pickOne(MARKS.map((m) => [m, m]), f.reg, (reg) => set({ reg }))}</Field>
      </Section>
      {db && pokemon && (
        <Section title="More (downloaded database)" summary={[f.weak.length && `Weak: ${f.weak.join(", ")}`, f.ability && (f.ability === "yes" ? "Ability" : "No ability"), f.cost && `Cost ≤ ${f.cost}`].filter(Boolean).join(" · ")} open={false}>
          <Field title="WEAKNESS">{pickTypes(f.weak, (weak) => set({ weak }))}</Field>
          <Field title="RESISTANCE">{pickTypes(f.resist, (resist) => set({ resist }))}</Field>
          <Field title="ABILITY">{pickOne([["yes", "Has an ability"], ["no", "No ability"]], f.ability, (ability) => set({ ability }))}</Field>
          <Field title="BIGGEST ATTACK COST">{pickOne([["0", "0"], ["1", "1"], ["2", "≤ 2"], ["3", "≤ 3"], ["4", "≤ 4"]], f.cost, (cost) => set({ cost }))}</Field>
        </Section>
      )}
    </div>
  );
}
// The filters that are on, each with an × to take it off
function chipsOf(f, lists) {
  const out = [];
  if (f.cat) out.push([label(CATEGORIES, f.cat), { cat: "", trainer: "", energy: "" }]);
  if (f.trainer) out.push([label(TRAINERS, f.trainer), { trainer: "" }]);
  if (f.energy) out.push([`${f.energy} Energy`, { energy: "" }]);
  for (const t of f.types) out.push([t, { types: f.types.filter((x) => x !== t) }]);
  if (f.stage) out.push([label(STAGES, f.stage), { stage: "" }]);
  if (f.suffix) out.push([label(SUFFIXES, f.suffix), { suffix: "" }]);
  if (f.hp) out.push([`HP ${opSign[f.hpOp]} ${f.hp}`, { hp: "" }]);
  if (f.rt) out.push([`Retreat ${opSign[f.rtOp]} ${f.rt}`, { rt: "" }]);
  if (f.dex) out.push([`Pokédex #${f.dex}`, { dex: "" }]);
  if (f.set) out.push([lists.setNames[f.set] || f.set, { set: "" }]);
  if (f.rarity) out.push([f.rarity.replace(/(^|\s)\p{Ll}/gu, (m) => m.toUpperCase()), { rarity: "" }]);
  if (f.illus.trim()) out.push([`Art: ${f.illus.trim()}`, { illus: "" }]);
  if (f.legal) out.push([`${label(FORMATS, f.legal)} legal`, { legal: "" }]);
  if (f.reg) out.push([`Mark ${f.reg}`, { reg: "" }]);
  for (const t of f.weak) out.push([`Weak: ${t}`, { weak: f.weak.filter((x) => x !== t) }]);
  for (const t of f.resist) out.push([`Resists: ${t}`, { resist: f.resist.filter((x) => x !== t) }]);
  if (f.ability) out.push([f.ability === "yes" ? "Has an ability" : "No ability", { ability: "" }]);
  if (f.cost) out.push([`Attack cost ≤ ${f.cost}`, { cost: "" }]);
  return out;
}

// The download screen: the app's logo animation and how much has come
function Downloading({ what, got, total, onCancel }) {
  const pct = total ? Math.min(100, Math.round((got / total) * 100)) : 0;
  return (
    <div className="dex-loading on" role="status" aria-live="polite" aria-label={`Downloading the ${what} card database, ${pct}%`}>
      <Binder />
      <p className="name max-w-xs px-6 text-center leading-tight">Downloading the {what} card database</p>
      <div className="h-2.5 w-56 overflow-hidden rounded-full bg-white/25" aria-hidden="true">
        <div className="h-full rounded-full bg-gold transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <p className="msg mt-0">{total ? `${(got / 1e6).toFixed(1)} of ${(total / 1e6).toFixed(1)} MB · ${pct}%` : "Starting…"}</p>
      <Button variant="secondary" className="mt-4 h-10 font-bold" onClick={onCancel}>Cancel</Button>
    </div>
  );
}

// The database card at the top: download, update, remove
function DatabaseCard({ lang, online, entry, kept, busy, onAsk, onRemove }) {
  const what = label(LANGS, lang);
  if (kept) {
    const newer = entry && entry.built > kept.built;
    return (
      <Card className="gap-2 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <CircleCheck className="size-5 shrink-0 text-[#3f9b3f]" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Works offline</p>
            <p className="truncate text-xs text-muted-foreground">{kept.cards.toLocaleString()} {what} cards · from {day(kept.built)} · {mb(kept.bytes)}</p>
          </div>
          <Button variant="ghost" size="icon" className="size-10 text-destructive" onClick={onRemove} aria-label={`Remove the ${what} card database`} title="Remove the download">
            <Trash2 />
          </Button>
        </div>
        {newer && (
          <div className="flex items-center gap-2 rounded-lg border border-gold bg-gold/20 py-1 pr-1 pl-3 text-sm">
            <span className="flex-1">Update available · {mb(entry.bytes)}</span>
            <Button size="sm" variant="ghost" className="h-8 font-bold" disabled={!online || busy} onClick={onAsk}><RefreshCw /> Update</Button>
          </div>
        )}
      </Card>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gold bg-gold/20 px-3 py-2.5">
      <Download className="size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">Use it without internet</p>
        <p className="text-xs text-muted-foreground">
          {entry ? `Download the ${what} card database · about ${mb(entry.bytes)}` : online ? "The card database isn't ready to download yet." : "Connect to the internet to download the card database."}
        </p>
      </div>
      <Button size="sm" className="h-9 font-bold" disabled={!entry || !online || busy} onClick={onAsk}>Download</Button>
    </div>
  );
}

// Phones: the database as a small chip beside Sort (green: downloaded, gold: update or download ready) ...
function DbChip({ kept, entry, useDb, open, onClick }) {
  if (!kept && !entry) return null;
  const newer = kept && entry && entry.built > kept.built;
  const Icon = newer ? RefreshCw : kept ? CircleCheck : Download;
  const text = newer ? "Update" : kept ? (useDb ? "Offline" : "Online") : "Offline use";
  const more = newer ? `ready, ${mb(entry.bytes)}` : kept ? `downloaded ${short(kept.built)}${useDb ? "" : ", searching online"}` : `download, about ${mb(entry.bytes)}`;
  return (
    <button
      type="button"
      onClick={onClick}
      data-tour="finder-offline"
      aria-expanded={open}
      aria-label={`Card database: ${text}, ${more}`}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1 rounded-full border pr-2 pl-2.5 text-xs font-bold",
        kept && !newer ? "border-[#3f9b3f]/45 bg-[#3f9b3f]/10" : "border-gold bg-gold/20"
      )}
    >
      <Icon className={cn("size-4", kept && !newer && "text-[#3f9b3f]")} aria-hidden="true" />
      {text}
      <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden="true" />
    </button>
  );
}
// ... and its details, shown when the chip is tapped
function DbPanel({ lang, online, entry, kept, busy, useDb, onAsk, onRemove, onSwitch }) {
  const what = label(LANGS, lang);
  const newer = kept && entry && entry.built > kept.built;
  if (!kept)
    return (
      <div className="space-y-2 rounded-xl border border-gold bg-gold/15 px-3 py-2.5 text-sm">
        <p className="font-bold">Use it without internet</p>
        <p className="text-xs text-muted-foreground">
          {entry ? `Download the ${what} card database · about ${mb(entry.bytes)}. Search then works offline, and instantly.` : "Connect to the internet to download the card database."}
        </p>
        <Button size="sm" className="h-9 font-bold" disabled={!entry || !online || busy} onClick={onAsk}>Download</Button>
      </div>
    );
  return (
    <div className="space-y-2 rounded-xl border bg-card px-3 py-2.5 text-sm">
      <p>
        <span className="font-bold">Works offline</span> · {kept.cards.toLocaleString()} {what} cards · {mb(kept.bytes)}
      </p>
      <p className="text-xs text-muted-foreground">
        {useDb ? "Searching the download." : "Searching online."} Updated {day(kept.built)}.{newer && ` A newer one is ready (${mb(entry.bytes)}).`}
      </p>
      <div className="flex flex-wrap gap-2">
        {newer && <Button size="sm" className="h-9 font-bold" disabled={!online || busy} onClick={onAsk}><RefreshCw /> Update</Button>}
        {online && <Button size="sm" variant="secondary" className="h-9 font-semibold" onClick={onSwitch}>{useDb ? "Search online instead" : "Use the download"}</Button>}
        <Button size="sm" variant="outline" className="h-9 font-semibold text-destructive" onClick={onRemove} aria-label={`Remove the ${what} card database`}><Trash2 /> Remove</Button>
      </div>
    </div>
  );
}

export default function Finder({ collection, online, onOpenOwned, onOpenMissing }) {
  const [prefs] = useState(loadPrefs);
  const [lang, setLang] = useState(prefs.lang);
  const [f, setF] = useState(prefs.f);
  const [sort, setSort] = useState(prefs.sort);
  const [sheet, setSheet] = useState(false);
  const [forceOnline, setForceOnline] = useState(false);
  const [db, setDb] = useState({}); // lang -> the loaded database (or null)
  const [species, setSpecies] = useState(null);
  const [manifest, setManifest] = useState(null);
  const [kept, setKept] = useState(keptDb);
  const [ask, setAsk] = useState(null); // the download being confirmed: { lang, entry, free }
  const [loading, setLoading] = useState(null); // { got, total, abort }
  const [removing, setRemoving] = useState(false);
  const [lists, setLists] = useState({ en: null, ja: null });
  const [res, setRes] = useState({ state: "idle", list: [] });
  const [tries, setTries] = useState(0); // Try again
  const [wide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const [scanning, setScanning] = useState(false); // the scan window is open
  const [scanned, setScanned] = useState(null); // { list, clear }: the scanner's matches, shown instead of the search
  const [scanReady, setScanReady] = useState(false); // the scanner is downloaded, so it also works offline
  const [dbOpen, setDbOpen] = useState(false); // phones: the database chip's details are open
  const set = (patch) => (setScanned(null), setF((x) => ({ ...x, ...patch })));
  const here = db[lang];
  const useDb = Boolean(here) && !(forceOnline && online);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS, JSON.stringify({ lang, sort, f }));
    } catch {
      /* not remembered */
    }
  }, [lang, sort, f]);
  // the downloaded database of this language, if any
  useEffect(() => {
    if (lang in db) return;
    loadDb(lang).then((d) => setDb((x) => ({ ...x, [lang]: d })));
  }, [lang, db, kept]);
  // English names for Japanese cards (kept for offline use too)
  useEffect(() => {
    if (lang === "ja" && !species) loadSpecies().then(setSpecies, () => {});
  }, [lang, species, online]);
  useEffect(() => {
    scannerStatus().then((st) => setScanReady(Boolean(st.ready)), () => {});
  }, [scanning]);
  // what can be downloaded (sizes, dates)
  useEffect(() => {
    if (online && !manifest) dbManifest().then(setManifest, () => {});
  }, [online, manifest]);
  // sets and rarities for the filters: from the database, else from TCGdex
  const listsHere = useMemo(() => {
    if (here) {
      const sets = [...here.sets].sort((a, b) => String(b[3]).localeCompare(String(a[3]))).map((s) => ({ id: s[0], name: s[1] }));
      return { sets, setNames: Object.fromEntries(sets.map((s) => [s.id, s.name])), rarities: [...here.dict.rarity].sort() };
    }
    return lists[lang] || { sets: [], setNames: {}, rarities: [] };
  }, [here, lists, lang]);
  useEffect(() => {
    if (here || lists[lang] || !online) return;
    onlineLists(lang).then((l) => setLists((x) => ({ ...x, [lang]: { sets: l.sets, setNames: l.setNames, rarities: l.rarities } })), () => {});
  }, [here, lists, lang, online]);

  // The search: instantly in the database; online a moment after the last change
  const sig = JSON.stringify([f, sort, lang, useDb, online, Boolean(species), tries]);
  useEffect(() => {
    if (!searchable(f)) return setRes({ state: "idle", list: [] });
    if (useDb) return setRes({ state: "ok", list: searchDb(here, f, sort, species), from: "db" });
    if (!online) return setRes({ state: "offline", list: [] });
    const stop = new AbortController();
    const t = setTimeout(() => {
      setRes((r) => ({ ...r, state: "loading" }));
      searchOnline(f, lang, sort, stop.signal)
        .then((list) => setRes({ state: "ok", list, from: "online" }))
        .catch((e) => e.name !== "AbortError" && setRes({ state: "error", list: [] }));
    }, 450);
    return () => (clearTimeout(t), stop.abort());
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cards you own: marked, and opened as yours
  const owned = useMemo(() => new Map(collection.cards.filter((c) => c.cardId).map((c) => [`${c.lang}:${c.cardId}`, c])), [collection.cards]);
  // and the same markers as everywhere else: ★ when any version you have is a Favorite, ♡ when it's on your Wishlist
  const favs = useMemo(() => new Set(collection.cards.filter((c) => c.cardId && c.fav).map((c) => `${c.lang}:${c.cardId}`)), [collection.cards]);
  const wished = useMemo(() => new Set((collection.wish || []).map((w) => `${w.lang}:${w.cardId}`)), [collection.wish]);
  const open = async (r) => {
    const mine = owned.get(r.key);
    if (mine) return onOpenOwned(mine.id);
    const d = db[r.lang];
    const row = d ? rowOf(d, r) : null;
    const setName = row ? d.sets[row[0]][1] : r.setName || listsHere.setNames[r.setId] || "";
    const setCount = row ? d.sets[row[0]][4] : 0;
    const base = { cardId: r.cardId, lang: r.lang, name: r.name, number: r.number, img: r.img, set: setName, setId: r.setId, setCount };
    onOpenMissing(row ? { base, details: await detailsFromRow(d, row) } : { base });
  };

  // Download: ask first (size, cards, date, free space), then the download screen
  const askDownload = async () => {
    const entry = manifest?.[lang];
    if (!entry) return;
    let free = 0;
    try {
      const est = await navigator.storage?.estimate?.();
      if (est?.quota) free = est.quota - (est.usage || 0);
    } catch {
      /* unknown */
    }
    setAsk({ lang, entry, free });
  };
  const startDownload = async () => {
    const { lang: l, entry } = ask;
    setAsk(null);
    const abort = new AbortController();
    setLoading({ got: 0, total: entry.bytes, abort });
    try {
      navigator.storage?.persist?.().catch(() => {});
      const d = await downloadDb(l, entry, (got, total) => setLoading((x) => x && { ...x, got, total }), abort.signal);
      setDb((x) => ({ ...x, [l]: d }));
      setKept(keptDb());
      setForceOnline(false);
      setDbOpen(false);
    } catch (e) {
      if (e.name !== "AbortError") setRes((r) => ({ ...r, note: "The download didn't finish. Check your internet and try again." }));
    }
    setLoading(null);
  };
  // The scanner's answer: its closest cards, best first, go in the list
  const onScan = (matches, clear, read) => {
    setScanned({ list: matches.map(fromScan), clear, read });
    setScanning(false);
  };
  // several cards scanned at once: each card's best match, in order
  const onScanMany = (results) => {
    const all = results.map((r) => r?.matches?.[0]).filter(Boolean).map(fromScan);
    const list = all.filter((r, i) => all.findIndex((x) => x.key === r.key) === i); // two copies show once here
    setScanned({ list, clear: true, read: "", many: true });
    setScanning(false);
    return { text: `${all.length} cards scanned.` };
  };
  // "See every …": search for all the cards with the scanned card's name
  const seeAll = (r) => {
    setLang(r.lang);
    setF({ ...EMPTY, name: r.lang === "ja" ? r.en : r.name });
    setScanned(null);
  };
  const remove = async () => {
    await removeDb(lang);
    setDb((x) => ({ ...x, [lang]: null }));
    setKept(keptDb());
    setRemoving(false);
    setDbOpen(false);
  };

  const count = filterCount(f);
  const chips = chipsOf(f, listsHere);
  const sorts = SORTS.filter(([, , needsDb]) => !needsDb || useDb);
  const what = label(LANGS, lang);
  const keptHere = kept[lang] && here !== null ? kept[lang] : null;
  const filtersBody = <Filters f={f} set={set} db={useDb} lists={listsHere} lang={lang} />;

  const tabsEl = (
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Language">
        {LANGS.map(([k, n]) => (
          <Button key={k} type="button" variant={lang === k ? "default" : "ghost"} className="h-9 font-bold" aria-pressed={lang === k} onClick={() => (setLang(k), setScanned(null), setF((x) => ({ ...x, set: "", rarity: "", legal: "" })))}>
            {n}
          </Button>
        ))}
      </div>
  );
  const searchEl = (
          <div className="flex gap-2" data-tour="finder-search">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="search" enterKeyHint="search" className="h-11 pl-9 text-base md:text-sm" value={f.name} onChange={(e) => set({ name: e.target.value.slice(0, 60) })} placeholder="e.g. Charizard or SCR 111" aria-label="Card name" />
            </div>
            {!wide && (
              <Button variant="outline" size="icon" className="relative size-11 shrink-0 text-primary" onClick={() => setSheet(true)} aria-label={count ? `Filters, ${count} on` : "Filters"} title="Filters">
                <SlidersHorizontal className="size-5" />
                {count > 0 && <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">{count}</span>}
              </Button>
            )}
            <Button size="icon" className="size-11 shrink-0" data-tour="finder-scan" disabled={!online && !scanReady} onClick={() => setScanning(true)} aria-label="Scan a card" title={!online && !scanReady ? "Scanning needs internet the first time" : "Scan a card"}>
              <Camera className="size-5" />
            </Button>
          </div>
  );
  const sortEl = (
    <>
          {chips.length > 0 && (
            <div className="flex flex-wrap gap-1.5" aria-label="Filters on">
              {chips.map(([n, off]) => (
                <button key={n} type="button" onClick={() => set(off)} className="inline-flex h-7 items-center gap-1 rounded-full border bg-card pr-1.5 pl-2.5 text-xs font-semibold hover:bg-muted" aria-label={`Remove filter: ${n}`}>
                  {n} <X className="size-3.5 text-muted-foreground" />
                </button>
              ))}
              <button type="button" onClick={() => set({ ...EMPTY, name: f.name })} className="h-7 px-2 text-xs font-semibold text-primary hover:underline">Clear all</button>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm">
            {!wide && <DbChip kept={keptHere} entry={manifest?.[lang]} useDb={useDb} open={dbOpen} onClick={() => setDbOpen(!dbOpen)} />}
            <span className="mr-auto shrink-0 whitespace-nowrap text-muted-foreground" role="status" aria-live="polite">
              {res.state === "loading" ? (
                <span className="inline-flex items-center gap-1.5"><Loader2 className="size-4 animate-spin" /> Searching…</span>
              ) : res.state === "ok" ? (
                `${res.list.length.toLocaleString()} ${res.list.length === 1 ? "card" : "cards"}`
              ) : (
                ""
              )}
            </span>
            <label className="flex items-center gap-1.5 text-sm font-semibold">
              <span className="sr-only sm:not-sr-only">Sort</span>
              <select className={cn(selectClass, "max-w-[9.5rem] min-w-0 sm:max-w-none")} value={sorts.some(([k]) => k === sort) ? sort : "new"} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
                {sorts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </label>
          </div>
    </>
  );

  return (
    <div className="space-y-3">
      {wide && <div data-tour="finder-offline"><DatabaseCard lang={lang} online={online} entry={manifest?.[lang]} kept={keptHere} busy={Boolean(loading)} onAsk={askDownload} onRemove={() => setRemoving(true)} /></div>}
      {res.note && <p className="text-sm text-destructive" role="alert">{res.note}</p>}

      {wide && tabsEl}

      <div className="lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-4">
        {wide && <aside className="sticky top-24 max-h-[calc(100dvh-8rem)] overflow-y-auto pr-1" aria-label="Filters">{filtersBody}</aside>}
        <div className="space-y-3">
          {wide ? searchEl : (
            // phone: the language tabs, the search box and the sort row stay together under the top bar
            <StickyStrip className="space-y-3" wrap="pb-2 mb-1!">
              {tabsEl}
              {searchEl}
              {!scanned && sortEl}
            </StickyStrip>
          )}
          {scanned && (
            <div className="space-y-2 rounded-xl border border-primary/40 bg-card px-3 py-2.5">
              <div className="flex items-start gap-2">
                <Camera className="mt-0.5 size-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-bold">{scanned.many ? `Scanned ${scanned.list.length} cards` : scanned.list.length ? (scanned.clear ? "Scanned card · best match first" : "Not sure which one it is") : "No match found"}</p>
                  <p className="text-xs text-muted-foreground">
                    {scanned.many ? "Tap a card to open it." : scanned.list.length ? (scanned.clear ? "Tap your card to open it." : `${scanned.read ? `Number read on the card: ${scanned.read}. ` : "The card number couldn't be read. "}Pick your card from the closest matches below, or scan again.`) : "Try again with the whole card in view and good light."}
                  </p>
                  {!scanned.many && !scanned.clear && <ScanTip when="unsure" className="mt-1.5" />}
                </div>
                <Button variant="ghost" size="icon" className="-mt-1 -mr-1 size-9" onClick={() => setScanned(null)} aria-label="Close the scan results" title="Back to search">
                  <X />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" className="h-9 font-bold" onClick={() => setScanning(true)}><Camera /> Scan again</Button>
                {scanned.list[0] && !scanned.many && (
                  <Button size="sm" variant="outline" className="h-9 max-w-full font-bold" onClick={() => seeAll(scanned.list[0])}>
                    <Search /> <span className="truncate">See every {scanned.list[0].lang === "ja" ? scanned.list[0].en : scanned.list[0].name}</span>
                  </Button>
                )}
              </div>
            </div>
          )}
          {scanned && <ScanReport />}
          {scanned && scanned.list.length > 0 && (
            <GrowingGrid items={scanned.list} resetKey={scanned.list.map((r) => r.key).join()}>
              {(r) => <CardTile key={r.key} card={{ ...r, set: codeFirst(r.setName, r.lang, r.setId), qty: 0, fav: favs.has(r.key) }} owned={owned.has(r.key)} wish={wished.has(r.key)} onClick={() => open(r)} />}
            </GrowingGrid>
          )}
          {!scanned && (<>
          {wide && sortEl}
          {!wide && dbOpen && (keptHere || manifest?.[lang]) && (
            <DbPanel lang={lang} online={online} entry={manifest?.[lang]} kept={keptHere} busy={Boolean(loading)} useDb={useDb} onAsk={askDownload} onRemove={() => setRemoving(true)} onSwitch={() => setForceOnline(!forceOnline)} />
          )}
          {wide && here && (
            <p className="text-xs text-muted-foreground">
              {useDb ? `Searching the downloaded ${what} database (${day(kept[lang]?.built)}).` : `Searching ${what} cards online.`}{" "}
              {online && (
                <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setForceOnline(!forceOnline)}>
                  {useDb ? "Search online instead" : "Use the download"}
                </button>
              )}
            </p>
          )}
          {!useDb && dbOnlyOn(f) && <p className="text-xs text-muted-foreground">Weakness, resistance, ability and attack cost need the downloaded database. They're left out online.</p>}

          {res.state === "idle" && (
            <Card className="items-center gap-1 px-4 py-6 text-center text-sm text-muted-foreground">
              <FinderMenuIcon className="mb-1 size-20" />
              <p className="font-bold text-foreground">Search every {what} card</p>
              <p>Type a name, or pick filters{wide ? " on the left" : " (the slider button)"}: type, stage, HP, rarity, set, illustrator and more.</p>
            </Card>
          )}
          {res.state === "offline" && (
            <Card className="items-center gap-1 px-4 py-6 text-center text-sm text-muted-foreground">
              <WifiOff className="size-6" />
              <p className="font-bold text-foreground">Advance Finder needs internet</p>
              <p>Or, while online, download the {what} card database{wide ? " above" : " (the button beside Sort)"} to use it offline.</p>
            </Card>
          )}
          {res.state === "error" && (
            <Card className="items-center gap-2 px-4 py-6 text-center text-sm text-muted-foreground">
              <p>The search didn't work. Check your internet and try again.</p>
              <Button variant="secondary" className="h-10 font-bold" onClick={() => setTries((n) => n + 1)}>Try again</Button>
            </Card>
          )}
          {res.state === "ok" && !res.list.length && (
            <EmptyState
              title={f.name.trim() ? `No card matches “${f.name.trim()}”` : "No cards match these filters"}
              text={count > 0 ? (f.name.trim() ? "with these filters. Try fewer filters." : "Try fewer filters or a name.") : "Try another name, or check the spelling."}
              data="finder"
            >
              <ClearButtons query={f.name.trim()} filtered={count > 0} onClearSearch={() => set({ name: "" })} onClearFilters={() => set({ ...EMPTY, name: f.name })} />
            </EmptyState>
          )}
          {res.list.length > 0 && res.state !== "idle" && (
            <GrowingGrid items={res.list} resetKey={sig}>
              {(r) => <CardTile key={r.key} card={{ ...r, set: codeFirst(listsHere.setNames[r.setId] || r.setId, r.lang, r.setId), qty: 0, fav: favs.has(r.key) }} owned={owned.has(r.key)} wish={wished.has(r.key)} onClick={() => open(r)} />}
            </GrowingGrid>
          )}
          </>)}
        </div>
      </div>

      {sheet && (
        <Dialog open onOpenChange={(o) => !o && setSheet(false)}>
          <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-none max-sm:rounded-t-2xl max-sm:border-x-0 max-sm:border-b-0">
            <div className="flex items-center gap-3 border-b px-4 py-3 pr-12">
              <DialogTitle className="text-base font-extrabold">Filters</DialogTitle>
              <DialogDescription className="sr-only">Choose what the cards must have.</DialogDescription>
              {count > 0 && <Button variant="link" className="ml-auto h-8 px-0 font-semibold" onClick={() => setF({ ...EMPTY, name: f.name })}>Clear all</Button>}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">{filtersBody}</div>
            <div className="border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
              <Button className="h-12 w-full text-base font-bold" onClick={() => setSheet(false)}>
                {useDb && searchable(f)
                  ? ((n) => `Show ${n.toLocaleString()} ${n === 1 ? "card" : "cards"}`)(searchDb(here, f, sort, species).length)
                  : "Show cards"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {scanning && (
        <Dialog open onOpenChange={(o) => !o && setScanning(false)}>
          <DialogContent className="flex max-h-[92dvh] flex-col gap-0 p-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-none max-sm:rounded-t-2xl max-sm:border-x-0 max-sm:border-b-0">
            <div className="border-b px-4 py-3 pr-12">
              <DialogTitle className="text-base font-extrabold">Scan a card</DialogTitle>
              <DialogDescription className="text-xs">English and Japanese cards. The closest matches show in Advance Finder.</DialogDescription>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
              <Scanner onResult={onScan} onCards={onScanMany} />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {ask && (
        <Dialog open onOpenChange={(o) => !o && setAsk(null)}>
          <DialogContent className="gap-3 p-4 sm:p-6">
            <DialogTitle className="font-extrabold">Download the {label(LANGS, ask.lang)} card database?</DialogTitle>
            <DialogDescription>Advance Finder then works without internet, and searches instantly.</DialogDescription>
            <dl className="divide-y rounded-lg border text-sm">
              {[
                ["Download size", mb(ask.entry.bytes)],
                ["Cards", ask.entry.cards.toLocaleString()],
                ["Updated", day(ask.entry.built)],
                ...(ask.free ? [["Free space on this device", ask.free > 1e9 ? `${(ask.free / 1e9).toFixed(1)} GB` : mb(ask.free)]] : []),
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 px-3 py-2">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-bold">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted-foreground">Card pictures aren't included. The ones you've seen before still show offline.</p>
            {ask.free > 0 && ask.free < ask.entry.bytes * 2 && <p className="text-sm text-destructive" role="alert">This device is almost out of space.</p>}
            <div className="grid grid-cols-[1fr_2fr] gap-2">
              <Button variant="outline" className="h-11" onClick={() => setAsk(null)}>Cancel</Button>
              <Button className="h-11 font-bold" onClick={startDownload}><Download /> Download {mb(ask.entry.bytes)}</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {removing && (
        <Dialog open onOpenChange={(o) => !o && setRemoving(false)}>
          <DialogContent className="gap-3 p-4 sm:p-6">
            <DialogTitle className="font-extrabold">Remove the {what} card database?</DialogTitle>
            <DialogDescription>It frees {mb(kept[lang]?.bytes || 0)}. Advance Finder then needs internet again. Your collection isn't touched.</DialogDescription>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-11" onClick={() => setRemoving(false)}>Keep it</Button>
              <Button variant="destructive" className="h-11 font-bold" onClick={remove}>Remove</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {loading && <Downloading what={what} got={loading.got} total={loading.total} onCancel={() => loading.abort.abort()} />}
    </div>
  );
}
