import { useSwipeTabs } from "./Swipe";
import { Toaster } from "@/components/ui/sonner";
import { notify } from "./notify";
import { TabBar } from "./TabBar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookmarkCheck, Camera, CircleHelp, Layers, Menu, Plus, Printer, Scale, Search, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "cn";
import FindCard from "./FindCard";
import LabelEditor from "./LabelEditor";
import SortableLabels from "./SortableLabels";
import MyBinder, { AddCards } from "./MyBinder";
import MyDex from "./MyDex";
import Preview from "./Preview";
import { CardSheet, SearchBar, StickyStrip } from "./Collection";
import { CollectionPicker } from "./Picker";
import { SHINY, SPARKLE_DELAY, THEME_DELAY, applyTheme } from "./ThemeSwitch";
import { useAlwaysShiny } from "./scandebug";
import { playSparkle } from "./sound";
import { allPrices, restorePrices } from "./pcprices";
import { allCollectrFixes, restoreCollectrFixes } from "./collectr";
import Finder from "./Finder";
import ComparePage from "./Compare";
import Decks from "./Decks";
import { addToDeck, loadDecks, mergeDecks, newDeck, isBasicEnergy, roomFor, same as sameInDeck, sameName, saveDecks, limitOf, total as deckTotal } from "./decks";
import { MAX as COMPARE_MAX, fromDetails, inList, loadCompare, saveCompare } from "./compare";
import { BINDER, DEX, FilterChips, SortFilterButton, SortFilterSheet, binderFilters, dexFilters, filterCards, filterSets, rarityOf, useSortFilter } from "./SortFilter";
import { ALL, FAV, WISH, addCard, cardFromLabel, copiesOf, labelFromCard, dexSets, loadCollection, matchCard, mergeCollection, newId as entryId, readSaved, saveCollection, sameCardAnyVersion, setVersion, setWants, setWish, settleWants, wishFor } from "./collection";
import { versionName } from "./versions";
import { SlabMenuIcon } from "./menuIcons";
import BackupDialog from "./BackupDialog";
import { OfflineInfo, StatusBar, useOnline, useUpdate } from "./OfflineInfo";
import { DebugWindow } from "./DebugWindow";
import { CurrencyPicker } from "./Currency";
import { Settings } from "./Settings";
import { refreshRates } from "./rates";
import { NavList, SideMenu } from "./SideMenu";
import LoadingScreen, { hideSplash } from "./LoadingScreen";
import { InstallDialog, useInstallState } from "./Install";
import { TRAINER_KEY, TrainerDialog, loadTrainer, saveTrainer } from "./Trainer";
import { pagePushed, startBack } from "./back";
import { withoutTheirLinks, fingerprint, keepData, loadBackupInfo, makeBackup, saveBackupInfo, saveToDevice } from "./backup";
import { Field, SelectField } from "./fields";
import { labelHTML } from "./label";
import { cardDetails, loadCard } from "./cards";
import { loadPricing } from "./MarketPrices";
import { PAGE_TIPS, Tour, loadTourSeen, saveTourSeen, welcomeSteps } from "./Tour";
import { ReleaseNotes, WhatsNew } from "./WhatsNew";
import { markSeen, seenVersion } from "./releases";
import { version as appVersion } from "./version.json";
import { chartingFix, clearChartingFix, refreshPcSets, setChartingFix, versionLink } from "./pricecharting";
import { refreshSetCodes } from "./setcodes";

const SAMPLES = [
  { name: "Pikachu ex", s1: "Surging Sparks", s2: "#238/191 · 2024 · English", big: "", small: "", rarity: "sir", note: "Ungraded", style: "lightning", qty: 1 },
  { name: "Charizard ex", s1: "Obsidian Flames", s2: "#223/197 · 2023 · English", big: "", small: "", rarity: "sir", note: "Ungraded", style: "fire", qty: 1 },
];
const newId = () => Math.random().toString(36).slice(2, 10);
const blank = () => ({ id: newId(), name: "", link: "", s1: "", s2: "", big: "", small: "", rarity: "r", note: "Ungraded", style: "classic", qty: 1 });
const copies = (it) => Math.max(1, Math.min(40, Math.floor(+it.qty) || 1)); // always a whole number from 1 to 40

// The hidden sheet that gets printed: { ref for its <div>, finish() }. Drawing the QR codes takes a while with many
// labels, so they are drawn a few at a time while the browser has nothing else to do. Printing (the button, or the
// browser's own Print) finishes the rest first, so the paper always has every label.
const whenIdle = window.requestIdleCallback
  ? (run) => { const id = window.requestIdleCallback(run); return () => window.cancelIdleCallback(id); }
  : (run) => { const id = setTimeout(() => { const end = performance.now() + 8; run({ timeRemaining: () => end - performance.now() }); }, 50); return () => clearTimeout(id); };
function usePrintSheet(items, cut) {
  const ref = useRef(null);
  const finishRef = useRef(() => {});
  const finish = useCallback(() => finishRef.current(), []);
  useEffect(() => {
    const parts = [];
    let stop = () => {};
    const draw = () => parts.push(labelHTML(items[parts.length], cut).repeat(copies(items[parts.length])));
    const show = () => {
      if (ref.current) ref.current.innerHTML = parts.join("");
      finishRef.current = () => {};
    };
    const step = (idle) => {
      while (parts.length < items.length && idle.timeRemaining() > 0) draw();
      if (parts.length < items.length) stop = whenIdle(step);
      else show();
    };
    finishRef.current = () => {
      stop();
      while (parts.length < items.length) draw();
      show();
    };
    stop = whenIdle(step);
    return () => stop();
  }, [items, cut]);
  useEffect(() => {
    window.addEventListener("beforeprint", finish);
    return () => window.removeEventListener("beforeprint", finish);
  }, [finish]);
  return { ref, finish };
}
const text = (v) => (v == null ? "" : String(v));

// Same storage key and shape as the old page, so saved labels carry over.
// Only a first visit (or unreadable data) gets the samples: a list you emptied stays empty.
const VIEWS = ["labels", "preview", "dex", "binder", "finder", "compare", "decks"];
function loadView() {
  try {
    const v = localStorage.getItem("dexView");
    if (VIEWS.includes(v)) return v;
  } catch {}
  return "binder"; // a first visit starts on My Binder
}

// The switch inside a main tab: Edit / Preview, or My Dex / My Binder
function Views({ label, value, onChange, options, tour }) {
  return <TabBar label={label} data-tour={tour} className="mt-1 mb-3 sm:max-w-sm" tabs={options} value={value} onChange={onChange} />;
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
  const [pickId, setPickId] = useState(null); // the label getting a card from My collection
  const [menuOpen, setMenuOpen] = useState(false); // the phone's slide-out menu
  const [installOpen, setInstallOpen] = useState(false);
  const install = useInstallState(); // "app" | "installed" | "no"
  const [finding2, setFinding2] = useState(false); // Find card opened from My Dex or My Binder: "find" | "scan" (its Scan tab)
  const [compare, setCompare] = useState(loadCompare); // Price Compare's cards (compare.js)
  const compareRef = useRef(compare); // the latest list, so several quick adds never count from an old copy
  const [decks, setDecksRaw] = useState(loadDecks); // Deck Builder (decks.js)
  const decksRef = useRef(decks); // the latest decks, so several quick adds never count from an old copy
  const setDecks = useCallback((next) => {
    decksRef.current = typeof next === "function" ? next(decksRef.current) : next;
    setDecksRaw(decksRef.current);
  }, []);
  const [deckOpen, setDeckOpen] = useState(null); // the deck open in Deck Builder
  const [deckFind, setDeckFind] = useState(false); // Find card opened from a deck: "find" | "scan"
  const [deckPick, setDeckPick] = useState(false); // My collection opened from a deck
  const [compareFind, setCompareFind] = useState(false); // Find card opened from Price Compare: "find" | "scan"
  // The page on screen: "labels" or "preview" (Slab Label Maker: Edit / Preview), "dex" (My Dex) or "binder" (My Binder). Kept for next time.
  const [tab, setTab] = useState(loadView);
  const [labelSwipe, setLabelSwipe] = useState(null);
  useSwipeTabs(labelSwipe, { tabs: [["labels", "Edit"], ["preview", "Preview"]], value: tab, onChange: setTab });
  const lastLabels = useRef(tab === "preview" ? "preview" : "labels"); // each main tab reopens its last view
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sheet, setSheet] = useState(loadSheet);
  const [collection, setCollectionRaw] = useState(loadCollection);
  // Every change goes through here: wanted cards in binders whose wish has left the Wishlist are settled (the card you
  // got takes their place, or they leave with the wish), wherever the change came from (collection.js settleWants)
  const setCollection = useCallback(
    (next) =>
      setCollectionRaw((prev) => {
        const n = typeof next === "function" ? next(prev) : next;
        return n === prev ? prev : settleWants(n, [...(prev.wish || []), ...(n.wish || [])]);
      }),
    []
  );
  const [binderOpen, setBinderOpen] = useState(null); // the binder open in My Binder
  const [picking, setPicking] = useState(false); // Add from My collection, into the open binder
  const [dexOpen, setDexOpen] = useState(null); // the set open in My Dex
  const [cardOpen, setCardOpen] = useState(null); // { id, binder }: the card whose details are showing
  const [busy, setBusy] = useState(null); // the loading screen's message while something big happens
  useEffect(() => hideSplash(), []); // the app is on screen: the opening screen can go
  const [search, setSearch] = useState(""); // The search on My Dex and My Binder (one search for both)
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
  const [trainer, setTrainerState] = useState(loadTrainer); // the Trainer name ("" = not set yet)
  const [trainerOpen, setTrainerOpen] = useState(false);
  const setTrainer = (name) => {
    setTrainerState(name);
    saveTrainer(name);
  };
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  // the Dark mode switch landed shiny (kept until the next flip); shinyBurst plays its sparkle
  const [shiny, setShiny] = useState(() => {
    try {
      return localStorage.getItem("dexThemeShiny") === "1";
    } catch {
      return false;
    }
  });
  const [shinyBurst, setShinyBurst] = useState(0);
  const forceShiny = useAlwaysShiny();
  const showShiny = shiny || forceShiny;
  const wide = useWide();
  const online = useOnline();
  const [typesTry, setTypesTry] = useState(0); // the card-type fill-in (below) goes on after a round that found nothing
  const update = useUpdate(online); // a newer version of the app is ready
  const [offlineInfo, setOfflineInfo] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [appSettings, setAppSettings] = useState(false);
  // Settings › Currency: new rates at most twice a day, only when a currency is picked (rates.js)
  useEffect(() => {
    if (online) refreshRates();
  }, [online]);
  // The guided tour (Tour.jsx): which tours were seen, and the one on screen ({ key, page })
  // PriceCharting's set list (pricecharting.js) and new set codes (setcodes.js) from the site, newer than this
  // build: asked once, in the background
  useEffect(() => {
    if (navigator.onLine) {
      refreshPcSets();
      refreshSetCodes();
    }
  }, []);
  const [tourSeen, setTourSeen] = useState(loadTourSeen);
  const [tour, setTour] = useState(null);
  // What's new: once after each update (a different version from the one this device saw last). A brand-new user
  // gets the welcome tour instead, so the current version counts as seen.
  const [lastSeen] = useState(seenVersion); // the version this device saw before this visit
  const [whatsNew, setWhatsNew] = useState(() => {
    const seen = seenVersion();
    if (seen === appVersion) return false;
    if (!seen && !loadTourSeen().welcome) {
      markSeen(appVersion);
      return false;
    }
    return true;
  });
  const [newShown, setNewShown] = useState(false); // after the opening screen has gone
  const [releasesOpen, setReleasesOpen] = useState(false);
  useEffect(() => {
    if (!whatsNew) return;
    const wait = setTimeout(() => setNewShown(true), 1000);
    return () => clearTimeout(wait);
  }, [whatsNew]);
  const closeWhatsNew = () => {
    markSeen(appVersion);
    setWhatsNew(false);
  };
  useEffect(() => saveTourSeen(tourSeen), [tourSeen]);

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
  useEffect(() => saved("decks", saveDecks(decks)), [decks]);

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
      if (all || e.key === "dexDecks") setDecks((prev) => { const next = loadDecks(); return JSON.stringify(next) === JSON.stringify(prev) ? prev : next; });
      if (all || e.key === "dexBackup") setBackupInfo(loadBackupInfo());
      if (all || e.key === TRAINER_KEY) setTrainerState(loadTrainer());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [setCollection, setDecks]);

  useEffect(() => {
    if (tab === "labels" || tab === "preview") lastLabels.current = tab;
    try {
      localStorage.setItem("dexView", tab);
    } catch {}
  }, [tab]);

  // Toasts (notify.jsx, shadcn Sonner): kind "undo" (with Undo and a timer bar), "success" (made or added) or
  // "info". Without a kind: Undo → undo, another action → success, none → info
  const showToast = (t, ms) => notify({ ...t, kind: t.kind || (t.label === "Undo" ? "undo" : t.label ? "success" : "info"), ms });

  // ---- Back button (back.js): closes windows, then goes to the page before, then "Press back again to exit"
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const fromBack = useRef(false); // this page change came from Back: it adds no step of its own
  useEffect(
    () =>
      startBack(
        (to) => {
          if (to) {
            fromBack.current = true;
            setMenuOpen(false);
            setTab(to);
          } else showToast({ text: "Press back again to exit" }, 2500);
        },
        () => tabRef.current
      ),
    []
  );
  useEffect(() => {
    if (fromBack.current) fromBack.current = false;
    else pagePushed(tab);
  }, [tab]);

  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty("--w", `${width}mm`);
    root.setProperty("--h", `${height}mm`);
    root.setProperty("--mx", `${mx}mm`);
    root.setProperty("--my", `${my}mm`);
  }, [width, height, mx, my]);

  const toggleTheme = () => {
    const lucky = Math.random() < SHINY; // 1 in 5 flips land shiny (only the switch's colors)
    const shown = lucky || forceShiny; // debug mode's Always shiny: every flip shows it (the real roll is still kept)
    setShiny(lucky);
    if (shown) {
      setShinyBurst((n) => n + 1);
      playSparkle(0.45); // with the sparkle, unless Sound is off
    }
    try {
      if (lucky) localStorage.setItem("dexThemeShiny", "1");
      else localStorage.removeItem("dexThemeShiny");
    } catch {}
    applyTheme(!dark, shown ? SPARKLE_DELAY : THEME_DELAY); // the page follows once the switch has moved (ThemeSwitch.jsx)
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
    return card.name ? copiesOf(collection, card).qty : 0; // every version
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

  // Cards saved before card types were kept: their card type and Pokémon type (for Sort and filter) are filled in
  // quietly while online, a few at a time. Each card is asked once per visit; one that can't be found stays as it is.
  const asked = useRef(new Set());
  useEffect(() => {
    if (!online) return;
    const todo = collection.cards.filter((c) => c.cardId && !c.category && !asked.current.has(c.id)).slice(0, 6);
    if (!todo.length) return;
    const wait = setTimeout(() => {
      todo.forEach((c) => asked.current.add(c.id));
      Promise.all(todo.map((c) => loadPricing(c.cardId, c.lang).then(({ info = {} }) => [c.id, info], () => null))).then((found) => {
        const patches = new Map(found.filter((x) => x && x[1].category));
        if (!patches.size) return setTypesTry((n) => n + 1); // nothing found: go on with the next few
        setCollection((col) => ({
          ...col,
          cards: col.cards.map((x) => {
            const info = patches.get(x.id);
            if (!info) return x;
            return { ...x, category: info.category, types: info.types || [], rarityName: x.rarityName || info.rarityName || "", illustrator: x.illustrator || info.illustrator || "" };
          }),
        }));
      });
    }, 1500);
    return () => clearTimeout(wait);
  }, [collection.cards, online, typesTry, setCollection]);

  // Sort and filter (My Binder, and My Dex's list of sets; inside a set its own Have / All / Missing switch is used)
  const [sorting, changeSort, resetSort] = useSortFilter();
  // Clear filters (a search that found nothing): the filters back to none, the sort kept
  const clearFilters = (page) => changeSort(page, { ...(page === "dex" ? DEX : BINDER), sort: sorting[page].sort });
  const [sortOpen, setSortOpen] = useState(false);
  const sf = (() => {
    if (tab === "dex") {
      const sets = dexSets(collection.cards);
      if (dexOpen && sets.some((g) => g.key === dexOpen)) return null;
      return { page: "dex", f: sorting.dex, on: dexFilters(sorting.dex), shown: filterSets(sets, sorting.dex).length };
    }
    if (tab !== "binder") return null;
    // the cards the choices apply to: the open binder's, or all of them (the shelf shows the matches)
    const own = binderOpen && binderOpen !== ALL && collection.binders.find((b) => b.id === binderOpen);
    const ids = own && new Set(own.cards);
    const from = binderOpen === WISH ? collection.wish || [] : binderOpen === FAV ? collection.cards.filter((c) => c.fav) : ids ? collection.cards.filter((c) => ids.has(c.id)) : collection.cards;
    const list = from.filter((c) => matchCard(c, search));
    const rarities = [...new Set(list.map(rarityOf).filter(Boolean))].sort();
    if (sorting.binder.rarity && !rarities.includes(sorting.binder.rarity)) rarities.push(sorting.binder.rarity);
    return { page: "binder", f: sorting.binder, on: binderFilters(sorting.binder), shown: filterCards(list, sorting.binder).length, rarities };
  })();
  // A locked binder's cards, prices and name stay as they are until it is unlocked
  const putInBinder = (binderId, cardIds, on = true) =>
    setCollection((c) => ({
      ...c,
      binders: c.binders.map((b) =>
        b.id !== binderId || b.locked ? b : { ...b, cards: on ? [...b.cards, ...cardIds.filter((id) => !b.cards.includes(id))] : b.cards.filter((id) => !cardIds.includes(id)) }
      ),
    }));
  const removeCard = (id) => {
    const at = collection.cards.findIndex((x) => x.id === id);
    const card = collection.cards[at];
    if (!card || collection.binders.some((b) => b.locked && b.cards.includes(id))) return;
    const places = collection.binders.filter((b) => b.cards.includes(id)).map((b) => [b.id, b.cards.indexOf(id)]);
    setCollection((c) => ({ ...c, cards: c.cards.filter((x) => x.id !== id), binders: c.binders.map((b) => ({ ...b, cards: b.cards.filter((x) => x !== id) })) }));
    setCardOpen(null);
    showToast({
      text: `Removed “${card.name}” from your collection`,
      label: "Undo",
      run: () =>
        setCollection((c) =>
          c.cards.some((x) => x.id === id) ? c : {
            ...c,
            cards: [...c.cards.slice(0, at), card, ...c.cards.slice(at)],
            binders: c.binders.map((b) => {
              const place = places.find(([bid]) => bid === b.id);
              return place ? { ...b, cards: [...b.cards.slice(0, place[1]), id, ...b.cards.slice(place[1])] } : b;
            }),
          }
        ),
    });
  };
  const createBinder = (name, type = "collection") => {
    const id = entryId();
    setCollection((c) => ({ ...c, binders: [...c.binders, { id, name, cards: [], created: Date.now(), type, currency: "$", prices: {} }] }));
    showToast({ text: `Created “${name}”${type === "sale" ? " (For Sale)" : ""}`, kind: "success" });
    return id;
  };
  const changeBinder = (id, change) => setCollection((c) => ({ ...c, binders: c.binders.map((b) => (b.id === id && !b.locked ? change(b) : b)) }));
  const lockBinder = (id, locked) => setCollection((c) => ({ ...c, binders: c.binders.map((b) => (b.id === id ? { ...b, locked } : b)) }));
  const editBinder = (id, { name, type }) => changeBinder(id, (b) => ({ ...b, name, type }));
  // For Sale prices, only for that binder: { card entry id: price, or null to take the price off }
  const setPrices = (id, prices) =>
    changeBinder(id, (b) => {
      const next = { ...b.prices };
      for (const [card, price] of Object.entries(prices)) {
        if (typeof price === "number") next[card] = price;
        else delete next[card];
      }
      return { ...b, prices: next };
    });
  const setCurrency = (id, currency) => changeBinder(id, (b) => ({ ...b, currency }));
  // asked first (ConfirmDialog in MyBinder.jsx), then an Undo toast puts it back where it was
  const deleteBinder = (id) => {
    const at = colRef.current.binders.findIndex((b) => b.id === id && !b.locked);
    if (at < 0) return;
    const gone = colRef.current.binders[at];
    setCollection((c) => ({ ...c, binders: c.binders.filter((b) => b.id !== id || b.locked) }));
    showToast({
      text: `Deleted “${gone.name}”`,
      label: "Undo",
      run: () =>
        setCollection((c) => {
          if (c.binders.some((b) => b.id === gone.id)) return c;
          const binders = [...c.binders];
          binders.splice(Math.min(at, binders.length), 0, gone);
          return { ...c, binders };
        }),
    });
  };
  // A new label filled from a card you own
  const makeLabel = (card) => {
    const { name, s2, img, link, cardId, setId, lang, number, setCount, version } = card;
    insert({ ...blank(), name, s1: card.set, s2, img, link, cardId, setId, lang, number, setCount, version: version || "", ...(card.rarity && { rarity: card.rarity }), ...(card.style && { style: card.style }) });
    setCardOpen(null);
    setTab("labels");
  };
  const openCard = cardOpen && collection.cards.find((c) => c.id === cardOpen.id);
  // opened from a For Sale binder (and still in it): the card window gets that binder's price box
  const saleBinder = openCard && collection.binders.find((b) => b.id === cardOpen.binder && b.type === "sale" && b.cards.includes(openCard.id));
  // opened from a locked binder: read-only there (no copies, price or taking it out)
  const lockedHere = Boolean(openCard && collection.binders.find((b) => b.id === cardOpen.binder && b.locked && b.cards.includes(openCard.id)));

  const printSheet = usePrintSheet(items, sheet.cut);

  // Find card from My Collection: the card goes to All collection and My Dex, and into the binder you are in (if it is
  // one of yours). The window stays open, so cards can be added quickly one after another: colRef always holds the
  // latest collection, so a quick second add never counts from an old copy.
  const colRef = useRef(collection);
  colRef.current = collection;
  const openBinder = tab === "binder" && binderOpen && binderOpen !== ALL ? collection.binders.find((b) => b.id === binderOpen) : null;
  const intoBinder = openBinder && !openBinder.locked ? openBinder : null; // a locked binder gets no new cards
  // ---- A card you don't own yet, opened from My Dex's missing cards. Its full details load from the card
  // database (as in Find card), then it can be added or made into a label.
  const [missingOpen, setMissingOpen] = useState(null); // { base: what the set list knows, details, error }
  const missingId = missingOpen && !missingOpen.details && !missingOpen.error && `${missingOpen.base.lang}:${missingOpen.base.cardId}`;
  useEffect(() => {
    if (!missingId) return;
    let current = true;
    const { cardId, lang } = missingOpen.base;
    // a card opened before comes from the copy kept on this device (cardstore.js), offline too
    loadCard(cardId, lang)
      .then((pick) => current && setMissingOpen((m) => (m && m.base.cardId === cardId ? { ...m, details: cardDetails(pick) } : m)))
      .catch(() => current && online && setMissingOpen((m) => (m && m.base.cardId === cardId ? { ...m, error: "This card's details couldn't load. Check your internet, then close and open it again." } : m)));
    return () => {
      current = false;
    };
  }, [missingId, online]); // eslint-disable-line react-hooks/exhaustive-deps
  const addMissing = (version = "") => {
    const d = missingOpen?.details;
    if (!d) return;
    const link = chartingFix(missingOpen.base.cardId, version) || versionLink(d.link, version); // the version's page
    const { collection: next, entry, wished } = addCard(colRef.current, cardFromLabel({ ...d, version, link }));
    colRef.current = next;
    setCollection(next);
    keepData();
    const have = new Set(next.cards.filter((c) => c.setId === entry.setId && c.lang === entry.lang).map((c) => c.cardId)).size;
    const total = missingOpen.base.setCount || entry.setCount;
    setMissingOpen(null);
    setCardOpen({ id: entry.id }); // now the owned view
    showToast({ text: `Added to your collection${total ? ` · ${have}/${total}` : ""}${wished ? " · taken off your Wishlist" : ""}`, kind: "success" }); // V 1.12.3: a toast, not a note in the window
  };
  const missingCard = (() => {
    if (!missingOpen) return null;
    const { base, details: d } = missingOpen;
    const have = new Set(collection.cards.filter((c) => c.setId === base.setId && c.lang === base.lang).map((c) => c.cardId)).size;
    return {
      card: {
        id: base.cardId, cardId: base.cardId, setId: base.setId || d?.setId || "", lang: base.lang, name: d?.name || base.name, set: d?.s1 || base.set, s2: d?.s2 || "", img: d?.img || base.img,
        number: base.number, setCount: base.setCount || 0, link: chartingFix(base.cardId) || d?.link || "", qty: 0, rarity: d?.rarity || "", rarityName: d?.rarityName || "", year: d?.year || "", illustrator: d?.illustrator || "",
        category: d?.category || "", types: d?.types || [],
      },
      missing: {
        place: base.setCount ? `${base.number} of ${base.setCount} in ${base.set}` : `#${base.number} in ${base.set}`,
        have: base.setCount ? `You have ${have} of the ${base.setCount} cards in this set.` : "",
        ready: Boolean(d),
        error: missingOpen.error,
        onAdd: addMissing,
        wish: base.cardId && {
          version: wishFor(collection, base)?.version ?? null, // null: not on the Wishlist; "": any version
          onWish: (version) => wishCard({ ...base, ...(d && cardFromLabel(d)), cardId: base.cardId, lang: base.lang, setId: base.setId || d?.setId || "", number: base.number, setCount: base.setCount || 0 }, version),
          onUnwish: () => unwishCard(base),
        },
        // opened as a wanted card in one of your binders (unlocked): it can leave that binder
        inBinder: (() => {
          const b = missingOpen.binder && collection.binders.find((x) => x.id === missingOpen.binder && !x.locked);
          const w = b && wishFor(collection, base);
          return w && (b.wants || []).includes(w.id) && { name: b.name, onRemove: () => (setCollection((c) => setWants(c, b.id, [w.id], false)), setMissingOpen(null), showToast({ text: `Took “${base.name}” out of “${b.name}”. It stays on your Wishlist` })) };
        })(),
      },
    };
  })();

  // The Wishlist: a card you don't have, added (with the version picked) or taken off
  const wishCard = (card, version = "") => {
    const next = setWish(colRef.current, card, true, version);
    colRef.current = next;
    setCollection(next);
    keepData();
    showToast({ text: `Added “${card.name}”${version ? ` (${versionName(version)})` : ""} to your Wishlist`, label: "View", run: () => { setMissingOpen(null); setCardOpen(null); setBinderOpen(WISH); setTab("binder"); } });
  };
  const unwishCard = (card) => {
    const before = colRef.current;
    const was = wishFor(before, card);
    const next = setWish(before, card, false);
    colRef.current = next;
    setCollection(next);
    const inBinders = was ? before.binders.filter((b) => (b.wants || []).includes(was.id)).map((b) => b.id) : []; // Undo puts it back there too
    showToast({
      text: `Took “${card.name}” off your Wishlist`,
      label: "Undo",
      run: () =>
        was &&
        setCollection((c) =>
          wishFor(c, was) ? c : { ...c, wish: [...(c.wish || []), was], binders: c.binders.map((b) => (inBinders.includes(b.id) ? { ...b, wants: [...new Set([...(b.wants || []), was.id])] } : b)) }
        ),
    });
  };
  const addFound = (details) => {
    const { collection: next, entry, wished } = addCard(colRef.current, cardFromLabel(details));
    const result = intoBinder
      ? { ...next, binders: next.binders.map((b) => (b.id === intoBinder.id && !b.cards.includes(entry.id) ? { ...b, cards: [...b.cards, entry.id] } : b)) }
      : next;
    colRef.current = result;
    setCollection(result);
    keepData();
    return wished ? { ...entry, note: `taken off your Wishlist · you have ${entry.qty}` } : entry;
  };
  // Find card's Wishlist button: "own" (you have that version: no button), "on" (wished: the version) or "off"
  const findWish = {
    state: (details, version) => {
      const card = cardFromLabel({ ...details, version });
      if (colRef.current.cards.some((c) => sameCardAnyVersion(c, card) && (c.version || "") === (version || ""))) return { state: "own" };
      const w = wishFor(colRef.current, card);
      return w ? { state: "on", version: w.version } : { state: "off" };
    },
    toggle: (details, version) => {
      const card = cardFromLabel({ ...details, version });
      if (wishFor(colRef.current, card)) {
        const next = setWish(colRef.current, card, false);
        colRef.current = next;
        setCollection(next);
        return `Took ${card.name} off your Wishlist.`;
      }
      const next = setWish(colRef.current, card, true, version);
      colRef.current = next;
      setCollection(next);
      keepData();
      return `Added ${card.name}${version ? ` (${versionName(version)})` : ""} to your Wishlist.`;
    },
  };

  // Find card's Details: how many of a card you have, and in which of your binders
  const ownedOf = (details) => {
    // every version of the card: copies added up, and the binders any of them are in
    const { qty, entries } = copiesOf(collection, details);
    const ids = new Set(entries.map((c) => c.id));
    return qty ? { qty, binders: collection.binders.filter((b) => b.cards.some((id) => ids.has(id))).map((b) => b.name) } : null;
  };

  // A card of Price Compare opened in full (View details): your copy if you have it (that version first), else its
  // "Not in your collection" window, as Advance Finder opens it
  const openCompared = (e) => {
    const same = (c) => c.cardId === e.cardId && c.lang === e.lang;
    const mine = collection.cards.find((c) => same(c) && (c.version || "") === (e.version || "")) || collection.cards.find(same);
    if (mine) return setCardOpen({ id: mine.id });
    setMissingOpen({ base: { cardId: e.cardId, lang: e.lang, name: e.name, number: e.number, img: e.img, set: e.set, setId: e.setId, setCount: e.setCount } });
  };

  // "Use default page" (Wrong card? Fix it, V 1.11.10): forgets the page fixed for this card and version; your copies of
  // it in My Collection and Price Compare go back to the default page too (labels already made stay as they are)
  const resetLink = (cardId, version, url) => {
    clearChartingFix(cardId, version);
    if (!cardId || !url) return;
    const same = (e) => e.cardId === cardId && (e.version || "") === (version || "");
    setCollection((c) => ({ ...c, cards: c.cards.map((x) => (same(x) ? { ...x, link: url } : x)) }));
    if (compareRef.current.some(same)) changeCompare(compareRef.current.map((e) => (same(e) ? { ...e, link: url } : e)));
  };

  // ---- Price Compare's list (compare.js): saved as it changes
  const changeCompare = (list) => {
    compareRef.current = list;
    setCompare(list);
    saveCompare(list);
  };
  // Cards from My collection: the ones already in the list (same version) are skipped
  const addCompare = (entries) => {
    const list = [...compareRef.current];
    for (const e of entries) if (list.length < COMPARE_MAX && !inList(list, e)) list.push(e);
    changeCompare(list);
  };
  // Find card's Add to Compare: { name, version, note } for its "Added" line, or null when it can't be added
  const addFoundToCompare = (details) => {
    const e = fromDetails(details);
    const list = compareRef.current;
    if (inList(list, e)) return { skip: `${e.name}${e.version ? ` (${versionName(e.version)})` : ""} is already in the compare list. Pick another version to compare it.` };
    if (list.length >= COMPARE_MAX) return null;
    changeCompare([...list, e]);
    const left = COMPARE_MAX - list.length - 1;
    return { name: e.name, version: e.version, note: left ? `${list.length + 1} of ${COMPARE_MAX} · ${left} more can be added` : `the list is full (${COMPARE_MAX} of ${COMPARE_MAX})` };
  };

  const page = tab === "dex" || tab === "binder" || tab === "finder" || tab === "compare" || tab === "decks" ? tab : "labels";

  // ---- Deck Builder (decks.js)
  const changeDeck = (id, change) => setDecks((list) => list.map((d) => (d.id === id ? change(d) : d)));
  const openDeck = page === "decks" && decks.find((d) => d.id === deckOpen);
  const copyDeck = (id) => {
    const d = decksRef.current.find((x) => x.id === id);
    if (!d) return;
    const names = new Set(decksRef.current.map((x) => x.name.toLowerCase()));
    let name = `${d.name.slice(0, 32)} copy`;
    for (let n = 2; names.has(name.toLowerCase()); n++) name = `${d.name.slice(0, 32)} copy ${n}`;
    const twin = { ...d, ...newDeck(name, d.format), energy: d.energy, cards: d.cards.map((c) => ({ ...c, id: entryId() })) };
    setDecks((list) => [...list, twin]);
    setDeckOpen(twin.id);
    showToast({ text: `Made “${name}”`, kind: "success" });
  };
  const deleteDeck = (id) => {
    const at = decksRef.current.findIndex((d) => d.id === id);
    if (at < 0) return;
    const gone = decksRef.current[at];
    setDecks((list) => list.filter((d) => d.id !== id));
    showToast({ text: `Deleted “${gone.name}”`, label: "Undo", run: () => setDecks((list) => (list.some((d) => d.id === id) ? list : [...list.slice(0, at), gone, ...list.slice(at)])) });
  };
  // Find card and Scan inside a deck: into the deck only, never the collection
  const addFoundToDeck = (details, n) => {
    const d = openDeck && decksRef.current.find((x) => x.id === openDeck.id);
    if (d && details.cardId && roomFor(d, cardFromLabel(details)) < 1) return { skip: `“${openDeck.name}” already has ${sameName(d, details)} ${details.name}. The limit is ${limitOf(d)}.` };
    const r = d && details.cardId && addToDeck(d, { ...cardFromLabel(details), setCount: details.setCount }, n);
    if (!r) return { skip: "This card can't go in the deck." };
    changeDeck(d.id, () => r.deck);
    keepData();
    return { name: r.entry.name, version: r.entry.version, note: `${r.added > 1 ? `${r.added} copies · ` : ""}${sameName(r.deck, r.entry)} in the deck` };
  };
  // A deck's missing cards to the Wishlist. A version you have some copies of can't be wished for (a wish is for a card
  // you don't have), and a card is on the Wishlist once
  const wishMissing = (cards) => {
    let next = colRef.current;
    let added = 0;
    for (const c of cards) {
      if (c.have > 0 || isBasicEnergy(c) || wishFor(next, c)) continue;
      const { qty, have, loose, noVersion, play, id, ...card } = c;
      next = setWish(next, card, true, c.version);
      added++;
    }
    if (added) {
      colRef.current = next;
      setCollection(next);
      keepData();
    }
    showToast(
      added
        ? { text: `Added ${added} ${added === 1 ? "card" : "cards"} to your Wishlist`, label: "View", run: () => (setBinderOpen(WISH), setTab("binder")) }
        : { text: "They're already on your Wishlist, or you have some copies" }
    );
  };

  // ---- Backup. Once you have a collection that changed since the last backup, the Backup button gets a red dot
  // and the Backup window says so at the top.
  const print = useMemo(() => fingerprint({ items, collection, decks }), [items, collection, decks]);
  const unsaved = !backupInfo || backupInfo.print !== print;
  const remind = unsaved && (collection.cards.length > 0 || collection.binders.length > 0 || decks.length > 0);
  const backedUp = (file) => {
    const info = { at: Date.now(), print, name: file.name };
    saveBackupInfo(info);
    setBackupInfo(info);
    keepData();
  };
  const restore = (file, mode) => {
    // Your own backup: Replace, or the same Trainer name. Someone else's never changes your links, pages and prices.
    const mine = mode === "replace" || (Boolean(trainer) && file.trainer === trainer);
    const backup = mine ? file : withoutTheirLinks(file);
    const before = { items, sheet, collection, decks, info: backupInfo, trainer, prices: allPrices(), collectr: allCollectrFixes() };
    if (backup.pcPrices) restorePrices(backup.pcPrices, mine ? mode : "fill"); // the prices noted from PriceCharting (older backups have none)
    if (backup.collectr) restoreCollectrFixes(backup.collectr, mode); // Collectr pages fixed by hand
    // The Trainer name: Replace takes the backup's. Add keeps this device's, or takes the backup's if there is none.
    // A backup without a name (made before names existed) leaves it as it is.
    if (backup.trainer && (mode === "replace" || !trainer)) setTrainer(backup.trainer);
    const labels = cleanItems(backup.labels);
    if (mode === "replace") {
      setItems(labels);
      setOpenId(labels[0]?.id);
      if (backup.sheet) setSheet(cleanSheet(backup.sheet));
      setCollection(backup.collection);
      if (backup.hasDecks) setDecks(backup.decks); // a backup from before decks leaves yours as they are
      const decksNow = backup.hasDecks ? backup.decks : decks;
      // This device now holds exactly what the backup file holds, so it counts as backed up
      const info = { at: backup.savedAt ? +backup.savedAt : Date.now(), print: fingerprint({ items: labels, collection: backup.collection, decks: decksNow }), name: "" };
      saveBackupInfo(info);
      setBackupInfo(info);
    } else {
      const have = new Set(items.map(({ id, ...rest }) => JSON.stringify(rest)));
      setItems([...items, ...labels.filter(({ id, ...rest }) => !have.has(JSON.stringify(rest)))]);
      setCollection(mergeCollection(collection, backup.collection));
      setDecks(mergeDecks(decks, backup.decks));
    }
    setBinderOpen(null);
    setDexOpen(null);
    setDeckOpen(null);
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
        setDecks(before.decks);
        setBackupInfo(before.info);
        saveBackupInfo(before.info);
        setTrainer(before.trainer);
        restorePrices(before.prices, "replace");
        restoreCollectrFixes(before.collectr, "replace");
      },
    });
  };
  const add = () => {
    insert(blank());
    setTab("labels");
    showToast({ text: `Added Label ${items.length + 1}`, kind: "success" });
  };
  const field = (key) => ({ value: sheet[key], onChange: (e) => setSheet({ ...sheet, [key]: e.target.value }), error: problem(sheet[key], key) });

  const count = items.reduce((n, it) => n + copies(it), 0);
  const finding = items.find((it) => it.id === findId);

  // Sheet settings: on a phone, while closed, it stays at the top with the Edit / Preview tabs (sticky)
  const settingsCard = (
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
  );
  const pinSettings = !wide && !settingsOpen;
  const labels = (
    <div className="space-y-3">
      {!pinSettings && settingsCard}

      <SortableLabels
        items={items}
        onMove={move}
        render={(it, i, drag) => (
        <LabelEditor
          key={it.id}
          item={it}
          index={i}
          tour={i === 0 ? "label-first" : undefined}
          drag={items.length > 1 ? drag : {}}
          open={openId === it.id}
          owned={owned(it)}
          online={online}
          onPick={() => setPickId(it.id)}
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
          <SlabMenuIcon className="mb-1 size-20" />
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
      <Preview items={items} width={width} height={height} onAdd={add} />
      <p className="text-xs text-muted-foreground">
        Print at <b>100%</b> (“Actual size”), not “Fit to page”. A computer is the most reliable for exact sizes. Thick matte or photo paper (160–220 gsm) looks best.
      </p>
    </Card>
  );

  // Pages: Labels (Edit / Preview on a phone; side by side on a computer), My Dex, My Binder.
  // A sidebar on a computer, a slide-out menu (☰) on a phone.
  const cardCount = collection.cards.reduce((n, c) => n + c.qty, 0);
  const bare = page === "finder" || page === "compare"; // pages with their own buttons: no bottom bar
  const go = (p) => setTab(p === "labels" ? lastLabels.current : p);
  const titles = {
    labels: ["Slab Label Maker", `${items.length} ${items.length === 1 ? "label" : "labels"}`],
    dex: ["My Dex", `${cardCount} ${cardCount === 1 ? "card" : "cards"}`],
    binder: ["My Binder", `${collection.binders.length + 1} ${collection.binders.length ? "binders" : "binder"}`],
    finder: ["Advance Finder", "Search every card"],
    decks: ["Deck Builder", `${decks.length} ${decks.length === 1 ? "deck" : "decks"}`],
    compare: ["Price Compare", `${compare.length} of ${COMPARE_MAX} cards`],
  };
  // Which tour belongs to the screen: a page's, or (in My Dex) the inside of a set
  const setOpenNow = page === "dex" && Boolean(dexOpen) && dexSets(collection.cards).some((g) => g.key === dexOpen);
  const tourKey = setOpenNow ? "set" : page === "decks" && decks.some((d) => d.id === deckOpen) ? "deck" : page;
  // A brand-new user: the welcome tour, on the page the app opened on
  useEffect(() => {
    if (tourSeen.welcome) return;
    const wait = setTimeout(() => setTour({ key: "welcome", page }), 800);
    return () => clearTimeout(wait);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // After the welcome: each page's own tour, the first time it opens
  useEffect(() => {
    if (tour || whatsNew || !tourSeen.welcome || tourSeen[tourKey]) return;
    const wait = setTimeout(() => setTour({ key: tourKey }), 450);
    return () => clearTimeout(wait);
  }, [tourKey, tour, tourSeen, whatsNew]);
  const endTour = () => {
    setTourSeen((s) => ({ ...s, [tour.key]: 1, ...(tour.key === "welcome" && { [tour.page]: 1 }) }));
    setTour(null);
    setMenuOpen(false);
  };

  const nav = (
    <NavList
      page={page}
      counts={{ labels: items.length, dex: cardCount, binder: collection.binders.length + 1, compare: compare.length || "", decks: decks.length || "" }}
      remind={remind}
      onGo={go}
      onBackup={() => setBackupOpen(true)}
      onSettings={() => setAppSettings(true)}
      onOffline={() => setOfflineInfo(true)}
      onReleases={() => setReleasesOpen(true)}
      trainer={trainer}
      onTrainer={() => setTrainerOpen(true)}
    />
  );

  return (
    <>
    {/* While the phone menu is open, the page behind it can't be reached */}
    <div className={cn("min-h-dvh lg:pl-64", bare ? "pb-[max(1rem,env(safe-area-inset-bottom))]" : "pb-24")} inert={menuOpen || undefined}>
      {wide && <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r bg-card">{nav}</aside>}
      <header ref={header} className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur" data-vt="app-header">
        <StatusBar online={online} update={update} saveError={saveError} onInfo={() => setOfflineInfo(true)} onBackup={() => setBackupOpen(true)} />
        <div className="mx-auto flex max-w-6xl items-center lg:max-w-none lg:px-6 gap-2 px-3 py-2.5">
          {!wide && (
            <Button variant="ghost" size="icon" className="relative -ml-1 size-11 shrink-0" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen} data-tour="menu">
              <Menu className="size-6" />
              {remind && <span className="absolute top-2 right-2 size-2.5 rounded-full border-2 border-background bg-destructive" aria-label="Not backed up" />}
            </Button>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg leading-tight font-extrabold sm:text-xl">{titles[page][0]}</h1>
            <p className="truncate text-xs text-muted-foreground">{titles[page][1]}</p>
          </div>
          <Button variant="ghost" size="icon" className="-mr-1 size-11 shrink-0 text-primary [&_svg:not([class*='size-'])]:size-6" onClick={() => setTour({ key: tourKey })} aria-label="Tips for this page" title="Tips for this page" data-tour="help">
            <CircleHelp />
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-3 lg:max-w-none lg:px-6">
        {page === "labels" ? (
          wide ? (
            <div className="mt-1 grid grid-cols-2 items-start gap-4">
              {labels}
              <div className="sticky top-24 max-h-[calc(100dvh-12rem)] overflow-y-auto">{preview}</div>
            </div>
          ) : (
            <>
              {/* the Edit / Preview tabs (and Sheet settings while closed) stay at the top as the labels scroll */}
              <StickyStrip wrap={tab === "labels" && pinSettings ? "pb-2 mb-1" : undefined}>
                <Views label="Slab Label Maker" tour="label-views" value={tab} onChange={setTab} options={[["labels", "Edit"], ["preview", "Preview"]]} />
                {tab === "labels" && pinSettings && settingsCard}
              </StickyStrip>
              {/* V 1.12.7 (phones): swipe sideways for Edit / Preview */}
              <div ref={setLabelSwipe} data-swipe-move className="relative min-h-[calc(100dvh-16rem)]">
                {tab === "preview" ? preview : labels}
              </div>
            </>
          )
        ) : (
          page === "decks" ? (
            <Decks
              decks={decks}
              collection={collection}
              open={deckOpen}
              setOpen={(id) => (setDeckOpen(id), scrollTo({ top: 0 }))}
              online={online}
              finder={{ owned: ownedOf, onResetLink: resetLink }}
              onCreate={(name, format, cards) => {
                const d = { ...newDeck(name, format), cards };
                setDecks((list) => [...list, d]);
                keepData();
                if (cards.length && saveDecks([...decks, d])) showToast({ text: `Imported “${name}”`, kind: "success" });
                return d.id;
              }}
              onChange={changeDeck}
              onFacts={(id, facts) => changeDeck(id, (d) => ({ ...d, cards: d.cards.map((c) => { const f = facts.get(`${c.lang}:${c.cardId}`); return f ? { ...c, ...f } : c; }) }))}
              onCopy={copyDeck}
              onDelete={deleteDeck}
              onRemoved={(card, before) => showToast({ text: `Took “${card.name}” out of the deck`, label: "Undo", run: () => changeDeck(before.id, (d) => (d.cards.some((c) => sameInDeck(c, card)) ? d : { ...d, cards: before.cards.filter((c) => c.id === card.id || d.cards.some((x) => x.id === c.id)).map((c) => d.cards.find((x) => x.id === c.id) || c).concat(d.cards.filter((x) => !before.cards.some((c) => c.id === x.id))) })) })}
              onFind={setDeckFind}
              onPick={() => setDeckPick(true)}
              onWish={wishMissing}
              onDetails={openCompared}
            />
          ) : page === "compare" ? (
            <ComparePage
              list={compare}
              collection={collection}
              online={online}
              wide={wide}
              onFind={setCompareFind}
              onAddMany={addCompare}
              onRemove={(id) => changeCompare(compareRef.current.filter((e) => e.id !== id))}
              onClear={() => {
                // asked first (Compare.jsx), then an Undo toast brings the list back
                const was = compareRef.current;
                changeCompare([]);
                showToast({ text: `Cleared the compare list (${was.length} card${was.length === 1 ? "" : "s"})`, label: "Undo", run: () => changeCompare(was) });
              }}
              onDetails={openCompared}
              onResetLink={resetLink}
              onLink={(id, url) => {
                // Wrong card? Fix it in Price Compare: the card's page here, and remembered for that card and version
                const e = compareRef.current.find((x) => x.id === id);
                if (e?.cardId) setChartingFix(e.cardId, url, e.version);
                changeCompare(compareRef.current.map((x) => (x.id === id ? { ...x, link: url } : x)));
              }}
              onMove={(id, overId) => {
                const list = [...compareRef.current];
                const from = list.findIndex((e) => e.id === id);
                const to = list.findIndex((e) => e.id === overId);
                if (from < 0 || to < 0) return;
                list.splice(to, 0, list.splice(from, 1)[0]);
                changeCompare(list);
              }}
            />
          ) : page === "finder" ? (
            <Finder
              collection={collection}
              online={online}
              onOpenOwned={(id) => setCardOpen({ id })}
              onOpenMissing={(open) => setMissingOpen(open)}
            />
          ) : (
          <>
            {collection.cards.length > 0 && (
              <SearchBar
                value={search}
                onChange={setSearch}
                tools={sf && <SortFilterButton count={sf.on} onClick={() => setSortOpen(true)} />}
                below={sf && <FilterChips page={sf.page} f={sf.f} onChange={(patch) => changeSort(sf.page, patch)} />}
              />
            )}
            {sortOpen && sf && (
              <SortFilterSheet
                page={sf.page}
                f={sf.f}
                shown={sf.shown}
                rarities={sf.rarities}
                onChange={(patch) => changeSort(sf.page, patch)}
                onReset={() => resetSort(sf.page)}
                onClose={() => setSortOpen(false)}
              />
            )}
            {page === "dex" ? (
              <MyDex
                collection={collection}
                query={search}
                filters={sorting.dex}
                open={dexOpen}
                setOpen={setDexOpen}
                onOpenCard={(id) => setCardOpen({ id })}
                onOpenMissing={(base) => setMissingOpen({ base })}
                onClearSearch={() => setSearch("")}
                onClearFilters={() => clearFilters("dex")}
              />
            ) : (
              <MyBinder
                collection={collection}
                query={search}
                filters={sorting.binder}
                open={binderOpen}
                setOpen={setBinderOpen}
                onOpenCard={(id, binder) => setCardOpen({ id, binder })}
                onOpenWish={(w, binder) => setMissingOpen({ binder, base: { cardId: w.cardId, lang: w.lang, setId: w.setId, name: w.name, set: w.set, number: w.number, setCount: w.setCount, img: w.img } })}
                onCreate={createBinder}
                onEdit={editBinder}
                onPrices={setPrices}
                onCurrency={setCurrency}
                onLock={lockBinder}
                onDelete={deleteBinder}
                onAddCards={(binder, ids) => putInBinder(binder, ids)}
                onClearSearch={() => setSearch("")}
                onClearFilters={() => clearFilters("binder")}
              />
            )}
          </>
          )
        )}
      </main>

      <Toaster position="bottom-center" offset={{ bottom: bare ? 16 : 96, top: 12 }} mobileOffset={{ bottom: bare ? 16 : 96, top: 12 }} />

      <LoadingScreen show={Boolean(busy)} message={busy || ""} delay={0} />

      {offlineInfo && <OfflineInfo online={online} onClose={() => setOfflineInfo(false)} />}
      {debugOpen && <DebugWindow online={online} onClose={() => setDebugOpen(false)} />}
      {whatsNew && newShown && !tour && (
        <WhatsNew
          seen={lastSeen}
          onClose={closeWhatsNew}
          onAll={() => {
            closeWhatsNew();
            setReleasesOpen(true);
          }}
        />
      )}
      {releasesOpen && <ReleaseNotes onClose={() => setReleasesOpen(false)} />}
      {appSettings && (
        <Settings
          dark={dark}
          shiny={showShiny}
          shinyBurst={shinyBurst}
          onTheme={toggleTheme}
          onCurrency={() => (setAppSettings(false), setCurrencyOpen(true))}
          installed={install !== "no"}
          onInstall={() => (setAppSettings(false), setInstallOpen(true))}
          onDebug={() => (setAppSettings(false), setDebugOpen(true))}
          onClose={() => setAppSettings(false)}
        />
      )}
      {currencyOpen && <CurrencyPicker online={online} onClose={() => setCurrencyOpen(false)} />}

      {installOpen && (
        <InstallDialog
          state={install}
          online={online}
          onClose={() => setInstallOpen(false)}
          onSaveBackup={() => {
            // No Trainer name yet: the Backup window asks for it first
            if (!trainer) {
              setInstallOpen(false);
              setBackupOpen(true);
              return;
            }
            const file = makeBackup({ items, sheet, collection, trainer, decks });
            saveToDevice(file);
            backedUp(file);
          }}
        />
      )}

      {trainerOpen && (
        <TrainerDialog
          name={trainer}
          onClose={() => setTrainerOpen(false)}
          onSave={(name) => {
            setTrainer(name);
            setTrainerOpen(false);
            showToast({ text: `Hi, Trainer ${name}!`, kind: "success" });
          }}
        />
      )}

      {backupOpen && (
        <BackupDialog
          summary={{ labels: items.length, cards: collection.cards.reduce((n, c) => n + c.qty, 0), binders: collection.binders.length, decks: decks.length }}
          info={backupInfo}
          unsaved={unsaved}
          remind={remind}
          hasData={items.length > 0 || collection.cards.length > 0 || collection.binders.length > 0 || decks.length > 0}
          trainer={trainer}
          onTrainer={setTrainer}
          makeFile={(forSending, name) => makeBackup({ items, sheet, collection, trainer: name || trainer, decks }, forSending)}
          onSaved={backedUp}
          onRestore={(backup, mode) => {
            // Restoring a big collection takes a moment: the loading screen shows first, then the work starts,
            // and it stays until the restored collection is drawn (and long enough not to flash)
            setBackupOpen(false);
            setBusy("Restoring your backup…");
            setTimeout(() => {
              restore(backup, mode);
              setTimeout(() => setBusy(null), 600);
            }, 80);
          }}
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
          onLink={(link) => setMissingOpen((m) => m && { ...m, details: m.details && { ...m.details, link } })}
          onResetLink={resetLink}
          onLabel={(version = "") => {
            const d = missingOpen.details;
            insert({ ...blank(), ...d, version, link: chartingFix(missingOpen.base.cardId, version) || versionLink(d.link, version) });
            setMissingOpen(null);
            setTab("labels");
          }}
        />
      )}

      {openCard && (
        <CardSheet
          key={openCard.id}
          card={openCard}
          binders={collection.binders}
          binderId={cardOpen.binder}
          lockedHere={lockedHere}
          online={online}
          sale={
            saleBinder && {
              binder: saleBinder,
              onPrice: (price) => setPrices(saleBinder.id, { [openCard.id]: price }),
              onCurrency: (currency) => setCurrency(saleBinder.id, currency),
            }
          }
          onClose={() => setCardOpen(null)}
          onQty={(qty) => updateCard(openCard.id, { qty })}
          onInfo={(patch) => updateCard(openCard.id, patch)}
          onLink={(link) => updateCard(openCard.id, { link })}
          onResetLink={resetLink}
          onBinder={(binder, on) => putInBinder(binder, [openCard.id], on)}
          onLabel={() => makeLabel(openCard)}
          onVersion={(version) => {
            // a version you already have: the two become one entry (collection.js)
            const r = setVersion(colRef.current, openCard.id, version);
            colRef.current = r.collection;
            setCollection(r.collection);
            keepData();
            if (r.joined) {
              setCardOpen({ ...cardOpen, id: r.id });
              showToast({ text: `Joined with your other ${versionName(version) || "copies"}: you have ${r.collection.cards.find((c) => c.id === r.id)?.qty}`, kind: "success" });
            }
          }}
          onRemove={() => removeCard(openCard.id)}
          onFav={(on) => updateCard(openCard.id, { fav: on })}
          onLeaveBinder={() => {
            // asked first (CardSheet), then an Undo toast puts it back in the same spot
            const id = openCard.id, name = openCard.name;
            const b = colRef.current.binders.find((x) => x.id === cardOpen.binder);
            const at = b ? b.cards.indexOf(id) : -1;
            putInBinder(cardOpen.binder, [id], false);
            setCardOpen(null);
            if (b && at >= 0)
              showToast({
                text: `Removed “${name}” from “${b.name}”`,
                label: "Undo",
                run: () =>
                  setCollection((c) => ({
                    ...c,
                    binders: c.binders.map((x) => {
                      if (x.id !== b.id || x.locked || x.cards.includes(id) || !c.cards.some((k) => k.id === id)) return x;
                      const cards = [...x.cards];
                      cards.splice(Math.min(at, cards.length), 0, id);
                      return { ...x, cards };
                    }),
                  })),
              });
          }}
        />
      )}

      {/* Advance Finder has no bottom bar: it searches and scans in the page itself */}
      {!bare && page !== "decks" && <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 backdrop-blur lg:left-64">
        {page === "labels" ? (
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 p-3 lg:max-w-none lg:px-6 pb-[max(.75rem,env(safe-area-inset-bottom))]" data-tour="label-bar">
            <Button variant="secondary" className="h-12 text-base font-bold" onClick={add}>
              <Plus /> Add label
            </Button>
            <Button className="h-12 text-base font-bold" disabled={!items.length} onClick={() => { printSheet.finish(); window.print(); }}>
              <Printer /> Print ({count})
            </Button>
          </div>
        ) : (
          // My Collection: the same Find card window (Scan is inside it), ending with "Add to My Collection".
          // Beside it, a smaller Scan button (camera only) that opens the window on its Scan tab
          <div className="mx-auto max-w-6xl p-3 lg:max-w-none lg:px-6 pb-[max(.75rem,env(safe-area-inset-bottom))]">
            {/* In a binder of yours (unlocked), a third button: add cards you already own, like Price Compare's */}
            <div className={cn("grid gap-3 sm:mx-auto sm:max-w-md", intoBinder ? "grid-cols-[6fr_2fr_2fr] gap-2" : "grid-cols-[7fr_3fr]")} data-tour="add">
              <Button className="h-12 text-base font-bold" disabled={!online} onClick={() => setFinding2("find")}>
                <Search /> Find card
              </Button>
              <Button className="h-12 [&_svg:not([class*='size-'])]:size-6" disabled={!online} aria-label="Scan a card" title="Scan a card" onClick={() => setFinding2("scan")}>
                <Camera />
              </Button>
              {intoBinder && (
                <Button variant="secondary" className="h-12 px-1 [&_svg:not([class*='size-'])]:size-6" aria-label="My collection" title="Add from My collection" onClick={() => setPicking(true)} data-tour="binder-add">
                  <BookmarkCheck />
                </Button>
              )}
            </div>
            {!online && <p className="mt-1 text-center text-xs text-muted-foreground">{intoBinder ? "Find card and Scan need internet. My collection works offline." : "Find card needs internet."}</p>}
          </div>
        )}
      </div>}

      {picking && intoBinder && (
        <AddCards
          binder={intoBinder}
          cards={collection.cards}
          wishes={collection.wish || []}
          onClose={() => setPicking(false)}
          onFind={() => (setPicking(false), setFinding2("find"))}
          online={online}
          onAdd={(ids, wishIds) => {
            if (ids.length) putInBinder(intoBinder.id, ids);
            if (wishIds.length) setCollection((c) => setWants(c, intoBinder.id, wishIds));
            setPicking(false);
          }}
        />
      )}
      {finding2 && (
        <FindCard
          onResetLink={resetLink}
          startScan={finding2 === "scan"}
          onClose={() => setFinding2(false)}
          owned={ownedOf}
          collect={{ add: addFound, wish: findWish, binder: intoBinder?.name, locked: openBinder?.locked ? openBinder.name : "" }}
        />
      )}

      {deckFind && openDeck && (
        <FindCard
          onResetLink={resetLink}
          startScan={deckFind === "scan"}
          onClose={() => setDeckFind(false)}
          owned={ownedOf}
          collect={{
            add: addFoundToDeck,
            label: "Add to deck",
            icon: <Layers />,
            copies: true,
            about: `Search for a card, or scan it, and add it to “${openDeck.name}”.`,
            room: (details) => roomFor(openDeck, details),
            sub: (details) => {
              const n = sameName(openDeck, details);
              return n ? `${n} in this deck` : "";
            },
          }}
        />
      )}
      {deckPick && openDeck && (
        <CollectionPicker
          kind="deck"
          title={`Add cards to “${openDeck.name}”`}
          note={`Tap the cards to add, then press Add. One copy each${limitOf(openDeck) > 1 ? `, up to ${limitOf(openDeck)} of a card` : ""}. Tap a card in the deck to change it.`}
          cards={collection.cards.filter((c) => c.cardId)}
          already={(c) => (openDeck.cards.some((x) => sameInDeck(x, c)) ? "In this deck" : roomFor(openDeck, c) < 1 ? `${limitOf(openDeck)} in this deck` : "")}
          onClose={() => setDeckPick(false)}
          onFind={() => (setDeckPick(false), setDeckFind("find"))}
          online={online}
          onAdd={({ cards: got }) => {
            const before = decksRef.current.find((d) => d.id === openDeck.id) || openDeck;
            const after = got.reduce((x, c) => addToDeck(x, c)?.deck || x, before);
            changeDeck(before.id, () => after);
            keepData();
            setDeckPick(false);
            const n = deckTotal(after) - deckTotal(before);
            const out = got.length - n;
            showToast({ text: `Added ${n} ${n === 1 ? "card" : "cards"} to the deck${out ? `. ${out} left out: the limit is ${limitOf(openDeck)} of a card` : ""}`, kind: "success" });
          }}
        />
      )}

      {compareFind && (
        <FindCard
          onResetLink={resetLink}
          startScan={compareFind === "scan"}
          onClose={() => setCompareFind(false)}
          owned={ownedOf}
          collect={{
            add: addFoundToCompare,
            label: "Add to Compare",
            icon: <Scale />,
            about: "Search for a card, or scan it, and add it to the compare list.",
            full: compare.length >= COMPARE_MAX ? `The list is full (${COMPARE_MAX} cards)` : "",
          }}
        />
      )}

      {pickId && items.some((it) => it.id === pickId) && (
        <CollectionPicker
          kind="label"
          one
          title="Pick from My collection"
          note="Tap a card to put it on this label."
          cards={collection.cards}
          wishes={collection.wish || []}
          onClose={() => setPickId(null)}
          onFind={() => (setFindId(pickId), setPickId(null))}
          online={online}
          onPick={(c) => {
            change(pickId, labelFromCard({ qty: 1, ...c }));
            setPickId(null);
          }}
        />
      )}
      {finding && (
        <FindCard
          onResetLink={resetLink}
          key={finding.id}
          owned={ownedOf}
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
          <div id="sheet" ref={printSheet.ref} />
        </>,
        document.body
      )}
    </div>

    {!wide && (
      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)}>
        <NavList
          page={page}
          counts={{ labels: items.length, dex: cardCount, binder: collection.binders.length + 1, compare: compare.length || "", decks: decks.length || "" }}
          remind={remind}
          onGo={(p) => {
            go(p);
            setMenuOpen(false);
          }}
          onBackup={() => {
            setMenuOpen(false);
            setBackupOpen(true);
          }}
          onSettings={() => {
            setMenuOpen(false);
            setAppSettings(true);
          }}
          onOffline={() => {
            setMenuOpen(false);
            setOfflineInfo(true);
          }}
          onReleases={() => {
            setMenuOpen(false);
            setReleasesOpen(true);
          }}
          trainer={trainer}
          onTrainer={() => {
            setMenuOpen(false);
            setTrainerOpen(true);
          }}
        />
      </SideMenu>
    )}

    {tour && (
      <Tour
        key={tour.key}
        steps={tour.key === "welcome" ? welcomeSteps(tour.page, wide, Boolean(trainer)) : PAGE_TIPS[tour.key === "binder" && (binderOpen === ALL || collection.binders.some((b) => b.id === binderOpen)) ? "binderOpen" : tour.key]}
        onDone={endTour}
      />
    )}
    </>
  );
}
