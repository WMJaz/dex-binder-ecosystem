import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DatabaseBackup, Moon, Plus, Printer, Search, Settings2, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import FindCard from "./FindCard";
import LabelEditor from "./LabelEditor";
import SortableLabels from "./SortableLabels";
import MyBinder from "./MyBinder";
import MyDex from "./MyDex";
import Preview from "./Preview";
import { CardSheet, SearchBar } from "./Collection";
import { ALL, addCard, cardFromLabel, loadCollection, mergeCollection, newId as entryId, readSaved, sameCard, saveCollection } from "./collection";
import BackupDialog from "./BackupDialog";
import { OfflineInfo, StatusBar, useOnline, useUpdate } from "./OfflineInfo";
import { fingerprint, keepData, loadBackupInfo, makeBackup, saveBackupInfo } from "./backup";
import { Field, SelectField } from "./fields";
import { labelHTML } from "./label";
import { cardDetails, loadCard } from "./cards";

const SAMPLES = [
  { name: "Pikachu ex", s1: "Surging Sparks", s2: "#238/191 · 2024 · English", big: "", small: "", rarity: "sir", note: "Ungraded", style: "lightning", qty: 1 },
  { name: "Charizard ex", s1: "Obsidian Flames", s2: "#223/197 · 2023 · English", big: "", small: "", rarity: "sir", note: "Ungraded", style: "fire", qty: 1 },
];
const newId = () => Math.random().toString(36).slice(2, 10);
const blank = () => ({ id: newId(), name: "", link: "", s1: "", s2: "", big: "", small: "", rarity: "r", note: "Ungraded", style: "classic", qty: 1 });
const copies = (it) => Math.max(1, Math.min(40, Math.floor(+it.qty) || 1)); // always a whole number from 1 to 40
const text = (v) => (v == null ? "" : String(v));

// Same storage key and shape as the old page, so saved labels carry over.
// Only a first visit (or unreadable data) gets the samples: a list you emptied stays empty.
const VIEWS = ["labels", "preview", "dex", "binder"];
function loadView() {
  try {
    const v = localStorage.getItem("dexView");
    if (VIEWS.includes(v)) return v;
  } catch {}
  return "labels";
}

// The switch inside a main tab: Edit / Preview, or My Dex / My Binder
function Views({ label, value, onChange, options }) {
  return (
    <div role="tablist" aria-label={label} className="mt-1 mb-3 grid grid-cols-2 gap-1 rounded-full border bg-card p-1 sm:max-w-sm">
      {options.map(([v, name]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          onClick={() => onChange(v)}
          className={`h-9 rounded-full text-sm font-semibold transition-colors ${value === v ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted"}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

function loadItems() {
  const saved = readSaved("slabLabels", Array.isArray);
  let first = false; // the very first visit gets two sample labels
  try {
    first = localStorage.getItem("slabLabels") == null && localStorage.getItem("slabLabels-damaged") == null;
  } catch {}
  return cleanItems(saved || (first ? SAMPLES : []));
}
// Also used for labels from a backup file
function cleanItems(list) {
  return list.filter((x) => x && typeof x === "object" && !Array.isArray(x)).map((x) => ({
    ...x,
    name: text(x.name), link: text(x.link), s1: text(x.s1), s2: text(x.s2), big: text(x.big), small: text(x.small),
    img: typeof x.img === "string" ? x.img : "",
    note: "note" in x ? text(x.note) : "Ungraded",
    rarity: "rarity" in x ? text(x.rarity) : x.big || x.small ? "custom" : "none",
    style: text(x.style) || "classic",
    qty: copies(x),
    id: newId(),
  }));
}

// Sheet settings are remembered too. Sizes outside these limits are not used.
const SHEET = { w: "70", h: "20", mx: "0.8", my: "0.8", paper: "A4", cut: true };
const RANGE = { w: [30, 200], h: [10, 60], mx: [0, 10], my: [0, 10] };
function loadSheet() {
  return cleanSheet(readSaved("slabSheet", (s) => s && typeof s === "object"));
}
function cleanSheet(s) {
  if (!s || typeof s !== "object") return SHEET;
  const ok = (k) => (k === "cut" ? typeof s.cut === "boolean" : k === "paper" ? ["A4", "Letter"].includes(s.paper) : typeof s[k] === "string");
  return { ...SHEET, ...Object.fromEntries(Object.keys(SHEET).filter(ok).map((k) => [k, s[k]])) };
}
const measure = (value, key, fallback) => {
  const n = parseFloat(value);
  return Number.isFinite(n) ? Math.min(RANGE[key][1], Math.max(RANGE[key][0], n)) : fallback;
};
const problem = (value, key) => {
  if (!RANGE[key] || String(value).trim() === "") return ""; // paper and cut lines have no size to check
  const n = parseFloat(value);
  return Number.isFinite(n) && n >= RANGE[key][0] && n <= RANGE[key][1] ? "" : `Use ${RANGE[key][0]}–${RANGE[key][1]} mm`;
};

const WIDE = "(min-width: 1024px)";
function useWide() {
  const [wide, setWide] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const list = matchMedia(WIDE);
    const update = () => setWide(list.matches);
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, []);
  return wide;
}

export default function App() {
  const [items, setItems] = useState(loadItems);
  const [openId, setOpenId] = useState(() => items[0]?.id);
  const [findId, setFindId] = useState(null);
  const [finding2, setFinding2] = useState(false); // Find card opened from My Collection
  // The view on screen: "labels" or "preview" (Labels tab), "dex" or "binder" (My Collection tab). Kept for next time.
  const [tab, setTab] = useState(loadView);
  const lastLabels = useRef(tab === "preview" ? "preview" : "labels"); // each main tab reopens its last view
  const lastCollection = useRef(tab === "binder" ? "binder" : "dex");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sheet, setSheet] = useState(loadSheet);
  const [toast, setToast] = useState(null); // { text, label, run }: a short message, often with Undo
  const toastTimer = useRef(null);
  const [collection, setCollection] = useState(loadCollection);
  const [binderOpen, setBinderOpen] = useState(null); // the binder open in My Binder
  const [dexOpen, setDexOpen] = useState(null); // the set open in My Dex
  const [cardOpen, setCardOpen] = useState(null); // { id, binder }: the card whose details are showing
  const [search, setSearch] = useState(""); // My Collection's search, shared by My Dex and My Binder
  // The header's height, so My Collection's search bar can stay pinned just under it
  const header = useRef(null);
  useEffect(() => {
    const el = header.current;
    if (!el || !window.ResizeObserver) return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty("--head", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [backupOpen, setBackupOpen] = useState(false);
  const [backupInfo, setBackupInfo] = useState(loadBackupInfo); // when the last backup was made
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const wide = useWide();
  const online = useOnline();
  const update = useUpdate(online); // a newer version of the app is ready
  const [offlineInfo, setOfflineInfo] = useState(false);

  const width = measure(sheet.w, "w", 70);
  const height = measure(sheet.h, "h", 20);
  const mx = measure(sheet.mx, "mx", 0);
  const my = measure(sheet.my, "my", 0);
  const round = (x) => Math.round((x + 1e-9) * 10) / 10;

  // ---- Saving. Every change is written to this browser at once. If the browser refuses (storage full),
  // a red bar says so and offers a backup, instead of the change being lost without a word.
  const failed = useRef({});
  const [saveError, setSaveError] = useState(false);
  const saved = (key, ok) => {
    failed.current[key] = !ok;
    setSaveError(Object.values(failed.current).some(Boolean));
  };
  const store = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };
  useEffect(() => saved("labels", store("slabLabels", items.map(({ id, ...rest }) => rest))), [items]);
  useEffect(() => saved("sheet", store("slabSheet", sheet)), [sheet]);
  useEffect(() => saved("collection", saveCollection(collection)), [collection]);

  // The app open twice (the installed app and a browser tab): a change in one shows up in the other,
  // so the one used last never writes over the other's changes
  useEffect(() => {
    const strip = (list) => JSON.stringify(list.map(({ id, ...rest }) => rest));
    const onStorage = (e) => {
      if (e.storageArea !== localStorage) return;
      const all = e.key === null; // everything was cleared
      if (all || e.key === "slabLabels") setItems((prev) => { const next = loadItems(); return strip(next) === strip(prev) ? prev : next; });
      if (all || e.key === "slabSheet") setSheet((prev) => { const next = loadSheet(); return JSON.stringify(next) === JSON.stringify(prev) ? prev : next; });
      if (all || e.key === "dexCollection") setCollection((prev) => { const next = loadCollection(); return JSON.stringify(next) === JSON.stringify(prev) ? prev : next; });
      if (all || e.key === "dexBackup") setBackupInfo(loadBackupInfo());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (tab === "labels" || tab === "preview") lastLabels.current = tab;
    else lastCollection.current = tab;
    try {
      localStorage.setItem("dexView", tab);
    } catch {}
  }, [tab]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const showToast = (t) => {
    clearTimeout(toastTimer.current);
    setToast(t);
    toastTimer.current = setTimeout(() => setToast(null), 8000);
  };
  const pressToast = () => {
    clearTimeout(toastTimer.current);
    const run = toast?.run;
    setToast(null);
    run?.();
  };

  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty("--w", `${width}mm`);
    root.setProperty("--h", `${height}mm`);
    root.setProperty("--mx", `${mx}mm`);
    root.setProperty("--my", `${my}mm`);
  }, [width, height, mx, my]);

  const toggleTheme = () => {
    document.documentElement.classList.toggle("dark", !dark);
    try {
      localStorage.setItem("slabTheme", !dark ? "dark" : "light");
    } catch {}
    setDark(!dark);
  };

  const change = (id, patch) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  const insert = (item, after) => {
    setItems((list) => {
      const at = after ? list.findIndex((it) => it.id === after) + 1 : list.length;
      return [...list.slice(0, at), item, ...list.slice(at)];
    });
    setOpenId(item.id);
  };
  const remove = (it) => {
    const at = items.findIndex((x) => x.id === it.id);
    setItems((list) => list.filter((x) => x.id !== it.id));
    showToast({
      text: `Removed “${it.name || "label"}”`,
      label: "Undo",
      run: () => {
        setItems((list) => [...list.slice(0, at), it, ...list.slice(at)]);
        setOpenId(it.id);
      },
    });
  };

  // Drag and drop: the label goes to where the other one was. Undo puts it back where it came from.
  const move = (id, overId) => {
    const from = items.findIndex((x) => x.id === id);
    const to = items.findIndex((x) => x.id === overId);
    if (from < 0 || to < 0) return;
    const shift = (list, a, b) => {
      const next = [...list];
      next.splice(b, 0, next.splice(a, 1)[0]);
      return next;
    };
    setItems((list) => shift(list, from, to));
    showToast({
      text: `Moved “${items[from].name || `Label ${from + 1}`}” to place ${to + 1}`,
      label: "Undo",
      run: () => setItems((list) => {
        const at = list.findIndex((x) => x.id === id);
        return at < 0 ? list : shift(list, at, Math.min(from, list.length - 1));
      }),
    });
  };

  // ---- My collection (My Binder and My Dex). Saved in this browser only.
  const owned = (it) => {
    const card = cardFromLabel(it);
    return card.name ? collection.cards.find((c) => sameCard(c, card))?.qty || 0 : 0;
  };
  // A label's card goes into All collection, and My Dex sorts it into its set
  const collect = (it) => {
    const card = cardFromLabel(it);
    if (!card.name) return;
    keepData();
    const { collection: next, entry, again } = addCard(collection, card);
    setCollection(next);
    showToast({
      text: again ? `You now have ${entry.qty} × “${entry.name}”` : `Added “${entry.name}” to your collection`,
      ...(collection.binders.length
        ? { label: "Put in binder", run: () => setCardOpen({ id: entry.id }) }
        : { label: "View", run: () => { setBinderOpen(ALL); setTab("binder"); } }),
    });
  };
  const updateCard = (id, patch) => setCollection((c) => ({ ...c, cards: c.cards.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const putInBinder = (binderId, cardIds, on = true) =>
    setCollection((c) => ({
      ...c,
      binders: c.binders.map((b) =>
        b.id !== binderId ? b : { ...b, cards: on ? [...b.cards, ...cardIds.filter((id) => !b.cards.includes(id))] : b.cards.filter((id) => !cardIds.includes(id)) }
      ),
    }));
  const removeCard = (id) => {
    const at = collection.cards.findIndex((x) => x.id === id);
    const card = collection.cards[at];
    if (!card) return;
    const places = collection.binders.filter((b) => b.cards.includes(id)).map((b) => [b.id, b.cards.indexOf(id)]);
    setCollection((c) => ({ cards: c.cards.filter((x) => x.id !== id), binders: c.binders.map((b) => ({ ...b, cards: b.cards.filter((x) => x !== id) })) }));
    setCardOpen(null);
    showToast({
      text: `Removed “${card.name}” from your collection`,
      label: "Undo",
      run: () =>
        setCollection((c) =>
          c.cards.some((x) => x.id === id) ? c : {
            cards: [...c.cards.slice(0, at), card, ...c.cards.slice(at)],
            binders: c.binders.map((b) => {
              const place = places.find(([bid]) => bid === b.id);
              return place ? { ...b, cards: [...b.cards.slice(0, place[1]), id, ...b.cards.slice(place[1])] } : b;
            }),
          }
        ),
    });
  };
  const createBinder = (name) => {
    const id = entryId();
    setCollection((c) => ({ ...c, binders: [...c.binders, { id, name, cards: [], created: Date.now() }] }));
    return id;
  };
  const renameBinder = (id, name) => setCollection((c) => ({ ...c, binders: c.binders.map((b) => (b.id === id ? { ...b, name } : b)) }));
  const deleteBinder = (id) => setCollection((c) => ({ ...c, binders: c.binders.filter((b) => b.id !== id) }));
  // A new label filled from a card you own
  const makeLabel = (card) => {
    const { name, s2, img, link, cardId, setId, lang, number, setCount } = card;
    insert({ ...blank(), name, s1: card.set, s2, img, link, cardId, setId, lang, number, setCount, ...(card.rarity && { rarity: card.rarity }), ...(card.style && { style: card.style }) });
    setCardOpen(null);
    setTab("labels");
  };
  const openCard = cardOpen && collection.cards.find((c) => c.id === cardOpen.id);

  // Find card from My Collection: the card goes to All collection and My Dex, and into the binder you are in (if it is
  // one of yours). The window stays open, so cards can be added quickly one after another: colRef always holds the
  // latest collection, so a quick second add never counts from an old copy.
  const colRef = useRef(collection);
  colRef.current = collection;
  const intoBinder = tab === "binder" && binderOpen && binderOpen !== ALL ? collection.binders.find((b) => b.id === binderOpen) : null;
  // ---- A card you don't own yet, opened from My Dex's missing cards. Its full details load from the card
  // database (as in Find card), then it can be added or made into a label.
  const [missingOpen, setMissingOpen] = useState(null); // { base: what the set list knows, details, error }
  const missingId = missingOpen && !missingOpen.details && !missingOpen.error && `${missingOpen.base.lang}:${missingOpen.base.cardId}`;
  useEffect(() => {
    if (!missingId || !online) return;
    let current = true;
    const { cardId, lang } = missingOpen.base;
    loadCard(cardId, lang)
      .then((pick) => current && setMissingOpen((m) => (m && m.base.cardId === cardId ? { ...m, details: cardDetails(pick) } : m)))
      .catch(() => current && setMissingOpen((m) => (m && m.base.cardId === cardId ? { ...m, error: "This card's details couldn't load. Check your internet, then close and open it again." } : m)));
    return () => {
      current = false;
    };
  }, [missingId, online]); // eslint-disable-line react-hooks/exhaustive-deps
  const addMissing = () => {
    const d = missingOpen?.details;
    if (!d) return;
    const { collection: next, entry } = addCard(colRef.current, cardFromLabel(d));
    colRef.current = next;
    setCollection(next);
    keepData();
    const have = next.cards.filter((c) => c.setId === entry.setId && c.lang === entry.lang).length;
    const total = missingOpen.base.setCount || entry.setCount;
    setMissingOpen(null);
    setCardOpen({ id: entry.id, note: `Added to your collection${total ? ` · ${have}/${total}` : ""}` }); // now the owned view
  };
  const missingCard = (() => {
    if (!missingOpen) return null;
    const { base, details: d } = missingOpen;
    const have = collection.cards.filter((c) => c.setId === base.setId && c.lang === base.lang).length;
    return {
      card: { id: base.cardId, name: d?.name || base.name, set: d?.s1 || base.set, s2: d?.s2 || `#${base.number}`, img: d?.img || base.img, number: base.number, link: d?.link || "", qty: 0 },
      missing: {
        place: base.setCount ? `${base.number} of ${base.setCount} in ${base.set}` : `#${base.number} in ${base.set}`,
        have: base.setCount ? `You have ${have} of the ${base.setCount} cards in this set.` : "",
        ready: Boolean(d),
        error: missingOpen.error,
        onAdd: addMissing,
      },
    };
  })();

  const addFound = (details) => {
    const { collection: next, entry } = addCard(colRef.current, cardFromLabel(details));
    const result = intoBinder
      ? { ...next, binders: next.binders.map((b) => (b.id === intoBinder.id && !b.cards.includes(entry.id) ? { ...b, cards: [...b.cards, entry.id] } : b)) }
      : next;
    colRef.current = result;
    setCollection(result);
    keepData();
    return entry;
  };

  // ---- Backup. Once you have a collection that changed since the last backup, the Backup button gets a red dot
  // and the Backup window says so at the top.
  const print = useMemo(() => fingerprint({ items, collection }), [items, collection]);
  const unsaved = !backupInfo || backupInfo.print !== print;
  const remind = unsaved && (collection.cards.length > 0 || collection.binders.length > 0);
  const backedUp = (file) => {
    const info = { at: Date.now(), print, name: file.name };
    saveBackupInfo(info);
    setBackupInfo(info);
    keepData();
  };
  const restore = (backup, mode) => {
    const before = { items, sheet, collection, info: backupInfo };
    const labels = cleanItems(backup.labels);
    if (mode === "replace") {
      setItems(labels);
      setOpenId(labels[0]?.id);
      if (backup.sheet) setSheet(cleanSheet(backup.sheet));
      setCollection(backup.collection);
      // This device now holds exactly what the backup file holds, so it counts as backed up
      const info = { at: backup.savedAt ? +backup.savedAt : Date.now(), print: fingerprint({ items: labels, collection: backup.collection }), name: "" };
      saveBackupInfo(info);
      setBackupInfo(info);
    } else {
      const have = new Set(items.map(({ id, ...rest }) => JSON.stringify(rest)));
      setItems([...items, ...labels.filter(({ id, ...rest }) => !have.has(JSON.stringify(rest)))]);
      setCollection(mergeCollection(collection, backup.collection));
    }
    setBinderOpen(null);
    setDexOpen(null);
    setCardOpen(null);
    setBackupOpen(false);
    keepData();
    showToast({
      text: mode === "replace" ? "Backup restored" : "Backup added to this device",
      label: "Undo",
      run: () => {
        setItems(before.items);
        setSheet(before.sheet);
        setCollection(before.collection);
        setBackupInfo(before.info);
        saveBackupInfo(before.info);
      },
    });
  };
  const add = () => {
    insert(blank());
    setTab("labels");
  };
  const field = (key) => ({ value: sheet[key], onChange: (e) => setSheet({ ...sheet, [key]: e.target.value }), error: problem(sheet[key], key) });

  const count = items.reduce((n, it) => n + copies(it), 0);
  const finding = items.find((it) => it.id === findId);

  const labels = (
    <div className="space-y-3">
      <Card className="gap-0 py-0">
        <button type="button" onClick={() => setSettingsOpen(!settingsOpen)} aria-expanded={settingsOpen} className="flex items-center gap-3 p-3 text-left">
          <Settings2 className="size-5 text-muted-foreground" />
          <span className="flex-1">
            <span className="block font-bold">Sheet settings</span>
            <span className="block text-xs text-muted-foreground">{width} × {height} mm label · {sheet.paper} paper</span>
          </span>
        </button>
        {settingsOpen && (
          <div className="grid grid-cols-2 gap-3 border-t p-3">
            <Field label="Label width (mm)" type="number" inputMode="decimal" step="0.5" {...field("w")} />
            <Field label="Label height (mm)" type="number" inputMode="decimal" step="0.5" {...field("h")} />
            <Field label="Margin left & right (mm)" type="number" inputMode="decimal" step="0.1" min="0" {...field("mx")} />
            <Field label="Margin top & bottom (mm)" type="number" inputMode="decimal" step="0.1" min="0" {...field("my")} />
            <SelectField className="col-span-2" label="Paper" {...field("paper")}>
              <option>A4</option>
              <option>Letter</option>
            </SelectField>
            <label className="col-span-2 flex min-h-11 items-center gap-3 text-sm">
              <Switch checked={sheet.cut} onCheckedChange={(cut) => setSheet({ ...sheet, cut })} /> Show dashed cut lines
            </label>
            <p className="col-span-2 text-xs text-muted-foreground">
              Cut along the dashed line: the piece is about <b>{round(width + 2 * mx + 0.3)} × {round(height + 2 * my + 0.3)} mm</b>. Most of these cases have a label slot about 69–70 × 20–21 mm.
            </p>
          </div>
        )}
      </Card>

      <SortableLabels
        items={items}
        onMove={move}
        render={(it, i, drag) => (
        <LabelEditor
          key={it.id}
          item={it}
          index={i}
          drag={items.length > 1 ? drag : {}}
          open={openId === it.id}
          owned={owned(it)}
          online={online}
          onCollect={() => collect(it)}
          onToggle={() => setOpenId(openId === it.id ? null : it.id)}
          onChange={(patch) => change(it.id, patch)}
          onDuplicate={() => insert({ ...it, id: newId() }, it.id)}
          onRemove={() => remove(it)}
          onFind={() => setFindId(it.id)}
        />
        )}
      />
      {!items.length && (
        <Card className="items-center gap-1 px-4 text-sm text-muted-foreground">
          <p>No labels yet. Press “Add label”, or</p>
          <Button variant="link" className="h-11 text-base font-bold" onClick={add}>
            <Plus /> click here to add
          </Button>
        </Card>
      )}
    </div>
  );

  const preview = (
    <Card className="gap-4 px-3 sm:px-5">
      <h2 className="font-extrabold">Preview <span className="font-medium text-muted-foreground">(zoomed in)</span></h2>
      <Preview items={items} width={width} height={height} />
      <p className="text-xs text-muted-foreground">
        Print at <b>100%</b> (“Actual size”), not “Fit to page”. A computer is the most reliable for exact sizes. Thick matte or photo paper (160–220 gsm) looks best.
      </p>
    </Card>
  );

  // Two main tabs, each with a switch for its two views. On a wide screen the preview sits beside the labels.
  const section = tab === "dex" || tab === "binder" ? "collection" : "labels";
  const cardCount = collection.cards.reduce((n, c) => n + c.qty, 0);
  const openSection = (s) => setTab(s === "labels" ? lastLabels.current : lastCollection.current);

  return (
    <div className="min-h-dvh pb-24">
      <header ref={header} className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <StatusBar online={online} update={update} saveError={saveError} onInfo={() => setOfflineInfo(true)} onBackup={() => setBackupOpen(true)} />
        <div className="foil h-1.5" />
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg leading-tight font-extrabold sm:text-xl">Dex-Binder App</h1>
            <p className="truncate text-xs text-muted-foreground">Slab labels, binders and your Dex</p>
          </div>
          <Button variant="outline" className="relative h-11 font-bold" onClick={() => setBackupOpen(true)}>
            <DatabaseBackup /> Backup
            {remind && <span className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-background bg-destructive" aria-label="Not backed up" />}
          </Button>
          <Button variant="ghost" size="icon" className="size-11" onClick={toggleTheme} aria-label={dark ? "Light mode" : "Dark mode"}>
            {dark ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-3">
        <Tabs value={section} onValueChange={openSection}>
          <TabsList className="grid h-11! w-full grid-cols-2 lg:max-w-md">
            <TabsTrigger value="labels" className="px-1 text-sm">Labels ({items.length})</TabsTrigger>
            <TabsTrigger value="collection" className="px-1 text-sm">My Collection ({cardCount})</TabsTrigger>
          </TabsList>
          <TabsContent value="labels">
            {wide ? (
              <div className="mt-1 grid grid-cols-2 items-start gap-4">
                {labels}
                <div className="sticky top-24 max-h-[calc(100dvh-12rem)] overflow-y-auto">{preview}</div>
              </div>
            ) : (
              <>
                <Views label="Labels" value={tab} onChange={setTab} options={[["labels", "Edit"], ["preview", "Preview"]]} />
                {tab === "preview" ? preview : labels}
              </>
            )}
          </TabsContent>
          <TabsContent value="collection">
            <Views label="My Collection" value={tab} onChange={setTab} options={[["dex", "My Dex"], ["binder", "My Binder"]]} />
            {collection.cards.length > 0 && <SearchBar value={search} onChange={setSearch} />}
            {tab === "dex" ? (
              <MyDex
                collection={collection}
                query={search}
                open={dexOpen}
                setOpen={setDexOpen}
                onOpenCard={(id) => setCardOpen({ id })}
                onOpenMissing={(base) => setMissingOpen({ base })}
              />
            ) : (
            <MyBinder
              collection={collection}
              query={search}
              open={binderOpen}
              setOpen={setBinderOpen}
              onOpenCard={(id, binder) => setCardOpen({ id, binder })}
              onCreate={createBinder}
              onRename={renameBinder}
              onDelete={deleteBinder}
              onAddCards={(binder, ids) => putInBinder(binder, ids)}
            />
            )}
          </TabsContent>
        </Tabs>
      </main>

      {toast && (
        <div
          className="fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-6xl justify-center px-3"
          role="status"
          aria-live="polite"
        >
          <div className="flex w-full max-w-md items-center gap-3 rounded-lg bg-foreground py-1.5 pr-1.5 pl-4 text-sm text-background shadow-lg">
            <span className="min-w-0 flex-1 truncate">{toast.text}</span>
            {toast.label && <Button size="sm" variant="secondary" className="h-9 font-bold" onClick={pressToast}>{toast.label}</Button>}
          </div>
        </div>
      )}

      {offlineInfo && <OfflineInfo online={online} onClose={() => setOfflineInfo(false)} />}

      {backupOpen && (
        <BackupDialog
          summary={{ labels: items.length, cards: collection.cards.reduce((n, c) => n + c.qty, 0), binders: collection.binders.length }}
          info={backupInfo}
          unsaved={unsaved}
          remind={remind}
          hasData={items.length > 0 || collection.cards.length > 0 || collection.binders.length > 0}
          makeFile={(forSending) => makeBackup({ items, sheet, collection }, forSending)}
          onSaved={backedUp}
          onRestore={restore}
          onClose={() => setBackupOpen(false)}
        />
      )}

      {missingCard && (
        <CardSheet
          key={`missing-${missingCard.card.id}`}
          card={missingCard.card}
          missing={missingCard.missing}
          online={online}
          onClose={() => setMissingOpen(null)}
          onLabel={() => {
            insert({ ...blank(), ...missingOpen.details });
            setMissingOpen(null);
            setTab("labels");
          }}
        />
      )}

      {openCard && (
        <CardSheet
          note={cardOpen.note}
          key={openCard.id}
          card={openCard}
          binders={collection.binders}
          binderId={cardOpen.binder}
          online={online}
          onClose={() => setCardOpen(null)}
          onQty={(qty) => updateCard(openCard.id, { qty })}
          onBinder={(binder, on) => putInBinder(binder, [openCard.id], on)}
          onLabel={() => makeLabel(openCard)}
          onRemove={() => removeCard(openCard.id)}
          onLeaveBinder={() => {
            putInBinder(cardOpen.binder, [openCard.id], false);
            setCardOpen(null);
          }}
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 backdrop-blur">
        {section === "labels" ? (
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
            <Button variant="secondary" className="h-12 text-base font-bold" onClick={add}>
              <Plus /> Add label
            </Button>
            <Button className="h-12 text-base font-bold" disabled={!items.length} onClick={() => window.print()}>
              <Printer /> Print ({count})
            </Button>
          </div>
        ) : (
          // My Collection: the same Find card window (Scan is inside it), ending with "Add to My Collection"
          <div className="mx-auto max-w-6xl p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
            <Button className="h-12 w-full text-base font-bold sm:mx-auto sm:flex sm:max-w-md" disabled={!online} onClick={() => setFinding2(true)}>
              <Search /> Find card
            </Button>
            {!online && <p className="mt-1 text-center text-xs text-muted-foreground">Find card needs internet.</p>}
          </div>
        )}
      </div>

      {finding2 && (
        <FindCard
          onClose={() => setFinding2(false)}
          collect={{ add: addFound, binder: intoBinder?.name }}
        />
      )}

      {finding && (
        <FindCard
          key={finding.id}
          onClose={() => setFindId(null)}
          onUse={(patch) => {
            change(finding.id, patch);
            setFindId(null);
          }}
        />
      )}

      {/* What gets printed. It sits directly in <body>, so everything else can be hidden on paper */}
      {createPortal(
        <>
          <style>{`@page{size:${sheet.paper};margin:10mm}`}</style>
          <div id="sheet" dangerouslySetInnerHTML={{ __html: items.flatMap((it) => Array(copies(it)).fill(labelHTML(it, sheet.cut))).join("") }} />
        </>,
        document.body
      )}
    </div>
  );
}
