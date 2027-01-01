import { useEffect, useMemo, useRef, useState } from "react";
import { BookmarkPlus, Camera, ChevronLeft, CircleCheck, ExternalLink, Eye, Heart, Loader2, Minus, Plus, RefreshCw, Search, Sparkles, WifiOff, X, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { ScanTip } from "./ScanTip";
import { Select } from "./fields";
import { qrSVG } from "./label";
import { isCollectrSearch, useCollectr } from "./collectr";
import { cardDetails, checkedAt, eraOf, loadCard, loadLists, markSeen, num, searchCards, setIdOf, rarityName } from "./cards";
import { SetLine } from "./SetArt";
import { withCode } from "./setcodes";
import { japaneseURL } from "./japan";
import Scanner from "./Scanner";
import { EmptyState } from "./EmptyState";
import { FinderMenuIcon } from "./menuIcons";
import { Card } from "@/components/ui/card";
import { ScanReport } from "./ScanReport";
import { TabLoading } from "./LoadingScreen";
import { MarketPrices } from "./MarketPrices";
import { ChartingPage, PricePanel } from "./PricePage";
import { CollectrTab } from "./CollectrTab";
import { priceKey } from "./pcprices";
import { CardText, LegalTags, useCardText } from "./CardText";
import { VersionChips } from "./VersionPicker";
import { commonVersion, versionName, versionsOf } from "./versions";
import { Preview, usePreview, useSlow } from "./BlurPreview";
import Lightbox from "./Lightbox";
import { chartingFix, chartingSearch, clearChartingFix, madeURL, setChartingFix, versionLink } from "./pricecharting";
import { FixLink } from "./Collection";
import { notify } from "./notify";
import WhereToFind, { TabRow } from "./WhereToFind";
import { TabBar } from "./TabBar";
import { FoldBar, FoldHandle, FoldRows, Shrink, useFold, usePhone } from "./Fold";
import { useSwipeTabs } from "./Swipe";

const OFFLINE = "The card search did not answer. Check your internet and try again.";
// The name read on a scanned card, as its matches show it ("Milotic" for Milotic ex and Milotic V too), for a search
// of every card of that name: only when it was read (a match got the name's points), in the search's own language
const MARKS = /\s+(ex|EX|GX|V|VMAX|VSTAR|V-UNION|LV\.X|BREAK|Prime|LEGEND|δ|Star|☆)$/;
function nameOf(matches) {
  const m = matches.find((x) => x.parts?.name > 0);
  if (!m || m.lang !== "en") return "";
  return String(m.name || "").replace(MARKS, "").trim();
}

// Find card before a card is picked: no card text to ask for
const NO_CARD = {};
// "Checked today", "Checked yesterday", "Checked Dec 3"
function checkedText(t) {
  if (!t) return "";
  const day = (d) => new Date(d).toDateString();
  if (day(t) === day(Date.now())) return "Checked today";
  if (day(t) === day(Date.now() - 864e5)) return "Checked yesterday";
  return `Checked ${new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

// A card's small picture. It shows its blurry preview (previews.js) or a loading spinner until the picture arrives,
// and says so when it cannot be loaded (the preview stays instead when there is one: offline, not kept yet)
function CardPicture({ src }) {
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [under, setUnder] = useState(true); // the preview stays under the picture until it has faded in
  const preview = usePreview(src);
  const slow = useSlow(loaded, src && `${src}/low.webp`);
  const img = useRef(null);
  // a picture already saved by the browser is complete before React can listen for it
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth) setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => setUnder(false), 350);
    return () => clearTimeout(t);
  }, [loaded]);
  if (src && broken && preview) return <span className="block aspect-[63/88] w-full"><Preview src={preview} /></span>;
  if (!src || broken) {
    return <span className="flex aspect-[63/88] w-full items-center justify-center rounded border border-dashed text-muted-foreground">No picture</span>;
  }
  return (
    <span className="relative block aspect-[63/88] w-full">
      {preview
        ? under && slow && (
            <span className="absolute inset-0" role={loaded ? undefined : "status"} aria-label={loaded ? undefined : "Loading the card picture"}>
              <Preview src={preview} />
            </span>
          )
        : !loaded && (
            <span className="absolute inset-0 flex animate-pulse items-center justify-center rounded bg-foreground/10" role="status" aria-label="Loading the card picture">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </span>
          )}
      <img
        ref={img}
        loading="lazy"
        alt=""
        src={`${src}/low.webp`}
        onLoad={() => setLoaded(true)}
        onError={() => setBroken(true)}
        className={cn("relative size-full object-contain", (slow || !preview) && "transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")}
      />
    </span>
  );
}


// Search TCGdex (free card list), check the card, then "Use this Card".
// A picked card has tabs: Details (first) | PriceCharting | TCGplayer | Cardmarket. On a computer the details stay
// on the left and the three price tabs are on the right. PriceCharting always loads in the background: a label's
// QR code is always its PriceCharting page, whichever tab is on screen. A wrong page: "Wrong card? Fix it" under it
// (the card window's FixLink panel), saved at once for that card and version; the card added then gets it.
// owned(details): how many of this card you have and in which binders, or null (shown on Details).
// collect (from My Collection): the final button is "Add to My Collection" instead of "Use this Card".
//   { add(details) -> the card entry (with qty), binder: the binder's name if you are inside one of yours }
//   The window stays open after adding, so the next card can be searched or scanned straight away.
//   wish (optional): the Wishlist button beside it. { state(details, version) -> { state: "own" | "on" | "off",
//   version }, toggle(details, version) -> what to say }
//   copies (optional, Deck Builder): true: a − 1 + beside the button, add gets { copies }
//   room(details, version) (optional): how many more can be added; 0 turns the button off, with full as the reason
//   sub(details, version) (optional): a small line on the button ("2 in this deck")
// startScan: open on the Scan tab (the camera button next to Find card in My Binder and My Dex)
// onResetLink(cardId, version, url): "Use default page" in Wrong card? Fix it (App: forgets the fix, your copies follow)
// "Added Milotic (Holo) · you have 1" (or the add's own note, e.g. for the Wishlist)
const addedText = (a, binder) => `Added ${a.name}${a.version ? ` (${a.version})` : ""}${a.note ? ` · ${a.note}` : `${binder ? ` to ${binder}` : ""} · you have ${a.qty}`}`;

export default function FindCard({ onUse, onClose, collect, owned, startScan = false, onResetLink }) {
  const [added, setAdded] = useState(null); // the last card added to the collection: { name, qty }
  const [lang, setLang] = useState("en"); // "en" English cards, "ja" Japanese cards
  const [scan, setScan] = useState(startScan); // the Scan tab (works for every language)
  const [text, setText] = useState(collect?.text || ""); // text: a deck list's line, ready to search
  const [set, setSet] = useState("");
  const [rarity, setRarity] = useState("");
  const [lists, setLists] = useState(null);
  const [checking, setChecking] = useState(false); // Check for new sets is asking
  const [checkNote, setCheckNote] = useState(""); // its answer when nothing new turned up
  const [told, setTold] = useState([]); // new sets closed or shown in this window
  const [hits, setHits] = useState([]);
  const [fixing, setFixing] = useState(false); // "Wrong card? Fix it" open on the PriceCharting tab
  const [, setFixed] = useState(0); // a fix was saved: pickUrl reads it again
  const [empty, setEmpty] = useState(null); // nothing found: { kind: "search", text, filtered } | { kind: "scan" }
  const [nameRead, setNameRead] = useState(""); // a not-sure scan's name read on the card: "See every Milotic card"
  const [addedSlots, setAddedSlots] = useState(() => new Set()); // several scanned cards: the tiles already added
  const [many, setMany] = useState(null); // several scanned cards: { results, open: the not-sure card shown, or null }
  const chosenSlot = useRef(null); // the tile of several scanned cards that is open
  const [chosen, setChosen] = useState(null); // the tapped result
  const [pick, setPick] = useState(null); // its full details
  // the version to add or label (versions.js): the most common one until another is picked
  const [picked, setPicked] = useState({ id: null, key: "" });
  const [enName, setEnName] = useState(""); // English name typed for a card that has none (Trainer, Energy)
  const [message, setMessage] = useState(startScan ? "Scan a card. It works for English and Japanese cards." : "Type a card name, or choose a set or rarity.");
  const searchNo = useRef(0);
  const pickNo = useRef(0);
  const [view, setView] = useState("details"); // phone: the tab on screen (details | where | a price page)
  const [side, setSide] = useState("details"); // computer: the left side's tab (details | where)
  const [market, setMarket] = useState("price"); // the price page on screen: price (PriceCharting) | tcg | cm
  const [chosenLang, setChosenLang] = useState("en");
  const [zoom, setZoom] = useState(false);
  const [howMany, setHowMany] = useState(1); // copies to add (Deck Builder)
  const show = (v) => {
    setView(v);
    if (v === "price" || v === "collectr" || v === "tcg" || v === "cm") setMarket(v);
  };

  const choose = async (card, language = lang) => {
    const no = ++pickNo.current;
    setHowMany(1);
    chosenSlot.current = card.slot ?? null;
    setChosen(card.id);
    setChosenLang(language);
    setView("details");
    setSide("details");
    setMarket("price");
    setPick(null);
    setEnName("");
    try {
      const details = await loadCard(card.id, language);
      if (no !== pickNo.current) return;
      setPick(details);
      setMessage(
        details.needsName ? "This card has no Pokédex number, so type its English name to get the PriceCharting page."
        : collect ? "Check that this is your card, then add it."
        : "Check that this is your card. Its label's QR code opens the PriceCharting page."
      );
    } catch {
      if (no === pickNo.current) setMessage("Could not load that card. Try again.");
    }
  };

  const back = () => {
    pickNo.current++;
    setMarket("price");
    setChosen(null);
    setPick(null);
    setEnName("");
    setMessage(hits.length ? `Pick your card (${hits.length}).` : "Type a card name, or choose a set or rarity.");
  };

  const search = async (next = {}) => {
    const q = { text, set, rarity, ...next };
    const no = ++searchNo.current;
    pickNo.current++;
    setChosen(null);
    setPick(null);
    setHits([]);
    setEmpty(null);
    setMessage("Searching…");
    try {
      const result = await searchCards(q.text, q.set, q.rarity, lang);
      if (no !== searchNo.current) return;
      if (!result) return setMessage("Type a card name, or choose a set or rarity.");
      const { list, found } = result;
      setHits(list);
      if (!list.length) setEmpty({ kind: "search", text: (q.text || "").trim(), filtered: Boolean(q.set || q.rarity) });
      const noPictures = lang === "ja" && list.some((c) => !c.image) ? " Some newer sets have no pictures in the card database." : "";
      setMessage(
        !list.length ? "No match."
        : (found > list.length ? `Showing ${list.length} of ${found} cards. Add a name or a set to narrow it down.` : `Pick your card (${found}).`) + noPictures
      );
    } catch {
      if (no === searchNo.current) setMessage(OFFLINE);
    }
  };

  useEffect(() => {
    let current = true;
    setLists(null);
    loadLists(lang).then((l) => current && setLists(l)).catch(() => current && setMessage(OFFLINE));
    return () => {
      current = false;
      searchNo.current++;
      pickNo.current++;
    };
  }, [lang]);

  // Check for new sets: the set list again, straight from the internet
  const langNow = useRef(lang); // the language on screen now (a check may finish after a switch)
  langNow.current = lang;
  const checkSets = async () => {
    if (!navigator.onLine) return setCheckNote("You're offline. Connect to the internet to check.");
    const forLang = lang;
    setChecking(true);
    setCheckNote("");
    try {
      const l = await loadLists(forLang, true);
      if (forLang !== langNow.current) return;
      setLists(l);
      if (!l.fresh.length) setCheckNote("No new sets. You have the latest list.");
    } catch {
      setCheckNote("Couldn't check right now. Try again later.");
    } finally {
      setChecking(false);
    }
  };
  const fresh = (lists?.fresh || []).filter((s) => !told.includes(s.id));
  const closeFresh = () => {
    markSeen(lang, fresh.map((s) => s.id));
    setTold((t) => [...t, ...fresh.map((s) => s.id)]);
  };
  const showFresh = () => {
    const first = fresh[0];
    closeFresh();
    setSet(first.id);
    search({ set: first.id });
  };
  const unnamed = lists?.sets.filter((s) => s.unnamed) || [];

  // Sets, rarities and results differ per language, so start over
  const changeLang = (next) => {
    if (next === lang) return setScan(false);
    setScan(false);
    setEmpty(null);
    setLang(next);
    setCheckNote("");
    setSet("");
    setRarity("");
    setHits([]);
    setChosen(null);
    setPick(null);
    setEnName("");
    setMessage(next === "ja" ? "Japanese cards: type the Pokémon's English name, or choose a set." : "Type a card name, or choose a set or rarity.");
  };

  // Opening the Scan tab starts it clean
  const openScan = () => {
    if (scan) return;
    setScan(true);
    setEmpty(null);
    setHits([]);
    setChosen(null);
    setPick(null);
    setEnName("");
    setMessage("Scan a card. It works for English and Japanese cards.");
  };

  // The scanner's answer: one clear winner opens its PriceCharting page, otherwise the closest cards are listed
  const scanned = (matches, clear, read) => {
    const list = matches.map((m) => ({ id: m.id, lang: m.lang, name: m.name, en: m.en, localId: m.localId, image: m.image, setName: m.setName }));
    setMany(null);
    setHits(list);
    setEmpty(list.length ? null : { kind: "scan" });
    if (!list.length) return setMessage("No card found.");
    setNameRead(clear ? "" : nameOf(matches));
    if (clear) {
      setMessage("Found it. Check that the page is your card, or go back to see other matches.");
      choose(list[0], list[0].lang);
    } else {
      setMessage(
        `Not sure which one this is. ${read ? `Number read on the card: ${read}.` : "The card number couldn't be read."} Pick your card from the closest matches, or scan again.`,
      );
    }
  };

  // Several cards scanned at once (Check the cards, View results): one tile per card (its best match; two copies are
  // two tiles), to open and add one by one like a single scan. A card added gets an Added mark on its tile.
  const tileOf = (m, slot) => ({ id: m.id, lang: m.lang, name: m.name, en: m.en, localId: m.localId, image: m.image, setName: m.setName, slot });
  const scannedMany = (results) => {
    const kept = results.filter((r) => r?.matches?.length);
    setMany({ results: kept, open: null });
    setNameRead("");
    setHits(kept.map((r, slot) => tileOf(r.matches[0], slot)));
    setAddedSlots(new Set());
    setEmpty(kept.length ? null : { kind: "scan" });
    if (!kept.length) return setMessage("No card found.");
    const unsure = kept.filter((r) => !r.clear).length;
    setMessage(`${kept.length} cards scanned. Tap a card to check it and add it.${unsure ? ` ${unsure} not sure: tap it to pick from its closest matches.` : ""}`);
    return null;
  };
  // every scanned card again (from a not-sure card's matches, or after adding one)
  const allResults = (m = many, note = "") => {
    if (!m) return;
    setNameRead("");
    setMany({ ...m, open: null });
    setHits(m.results.map((r, slot) => tileOf(r.matches[0], slot)));
    if (note) setMessage(note);
  };
  // a tile: a sure card opens its page; a not-sure one shows its closest matches first, as after a single scan
  const tapTile = (c) => {
    const r = many && many.open === null && c.slot != null ? many.results[c.slot] : null;
    if (r && !r.clear) {
      setNameRead(nameOf(r.matches));
      setMany({ ...many, open: c.slot });
      setHits(r.matches.map((m) => tileOf(m, c.slot)));
      setMessage(`Not sure which one this is. ${r.read ? `Number read on the card: ${r.read}.` : "The card number couldn't be read."} Pick your card from the closest matches.`);
      return;
    }
    choose(c, c.lang || lang);
  };

  // Not sure, but the name was read: every card of that name, from every set (online: also cards the scanner can't
  // know, such as ones with no picture), in the search tab
  const everyCard = () => {
    const name = nameRead;
    setScan(false);
    setMany(null);
    setNameRead("");
    setText(name);
    setSet("");
    setRarity("");
    search({ text: name, set: "", rarity: "" });
  };

  const scanAgain = () => {
    pickNo.current++;
    setEmpty(null);
    setNameRead("");
    setMany(null);
    setAddedSlots(new Set());
    setHits([]);
    setChosen(null);
    setPick(null);
    setEnName("");
    setMessage("Scan a card. It works for English and Japanese cards.");
  };

  const typedName = enName.trim();
  const version = pick ? (picked.id === pick.card.id ? picked.key : commonVersion(versionsOf(pick.card))) : "";
  // the page of the version picked: one fixed by hand for it, or the card's (PriceCharting has reverse holo pages)
  // a page fixed by hand for this card and version comes first
  const fixedUrl = pick ? chartingFix(pick.card.id, version) : "";
  const pickUrl = fixedUrl || (pick?.needsName ? (typedName ? japaneseURL(pick.card.set.id, typedName, num(pick.card.localId)) : "") : pick && versionLink(pick.url, version));
  const preview = pickUrl;
  // the default page (no fix): made by the app for English cards; for Japanese ones only known while not fixed
  const japanPage = pick?.needsName ? (typedName ? japaneseURL(pick.card.set.id, typedName, num(pick.card.localId)) : "") : pick?.url || "";
  const defaultUrl = !pick ? "" : chosenLang === "ja" ? (fixedUrl ? "" : japanPage) : versionLink(madeURL(pick.card), version);
  const viewing = Boolean(chosen); // the page is open below the results
  // V 1.12.7: nothing searched yet (or the search didn't answer): Advance Finder's start card
  const idle = !scan && !hits.length && !chosen && !empty && message !== "Searching…" ? (message === OFFLINE ? "offline" : "start") : "";
  // V 1.12.7 (phones): the handle folds Back to results and the line under it (never by itself here)
  const fold = useFold();
  const phone = usePhone();
  const folded = viewing && fold.folded;
  useEffect(() => {
    if (!chosen) fold.set(false);
  }, [chosen]); // eslint-disable-line react-hooks/exhaustive-deps

  // another card (or none): the fix panel closes
  useEffect(() => setFixing(false), [chosen]);

  // a new address starts loading from the beginning, so the loading screen shows again

  // copies to add: never more than there's room for (a deck's 4 of a card)
  const room = collect?.room && pick ? collect.room({ ...cardDetails(pick, typedName), version }, version) : 99;
  const copies = Math.max(1, Math.min(howMany, room));
  const maxed = room < 1; // the button says Maxed instead, with nothing under it (V 1.14.4)
  const full = collect?.full || "";
  const use = () => {
    const link = { url: pickUrl };
    if (!pick) return setMessage("Pick a card first.");
    // img is cleared when there is no picture, so an older card's picture does not stay
    const details = pick ? { ...cardDetails(pick, typedName), version } : { img: "" };
    if (!collect) return onUse({ ...details, link: link.url || "" });
    // My Collection: add it, say so, and get ready for the next card
    const entry = collect.add({ ...details, link: link.url || "" }, copies);
    if (!entry) return;
    if (entry.skip) return setMessage(entry.skip); // not added (already there): say why, on this screen
    const done = { name: entry.name, qty: entry.qty, version: versionName(entry.version), note: entry.note };
    setAdded(done);
    // V 1.12.0: said in a success toast at the top (it was a bar there), clear of Add, Done and Capture Now
    notify({ text: addedText(done, collect?.binder), kind: "success", position: "top-center" });
    // several scanned cards: back to their tiles, this one marked Added
    if (scan && chosenSlot.current != null && many) {
      const done = new Set(addedSlots).add(chosenSlot.current);
      setAddedSlots(done);
      back();
      const left = many.results.filter((r, slot) => !done.has(slot)).length;
      allResults(many, left ? `${left} card${left === 1 ? "" : "s"} left. Tap a card to check it and add it.` : "All the scanned cards are added. Scan another card, or tap Done.");
    } else if (scan) scanAgain();
    else back();
  };
  const action = collect ? collect.label || "Add to My Collection" : "Use this Card";

  // ---- The tabs of a picked card
  const tabs = Boolean(chosen);
  const pane = tabs ? view : "price"; // phone
  const right = tabs ? market : "price"; // computer, and the phone's price tabs
  const hit = hits.find((c) => c.id === chosen);
  const details = pick ? cardDetails(pick, typedName) : null;
  const priceCard = { cardId: chosen, lang: chosenLang, name: details?.name || hit?.en || hit?.name || "", number: pick ? String(pick.card.localId) : hit?.localId, version };
  const have = details && owned ? owned(details) : null;
  // the Wishlist button's state for the card and version picked (asked on every render: a tap changes the
  // collection, which draws this window again)
  const wishNow = collect?.wish && details ? collect.wish.state(details, version) : { state: "own" };
  // V 1.12.7: the label preview can show the Collectr page's QR code too, to see it (view only: the label still
  // starts with PriceCharting; its QR code link field in the editor changes it)
  const [qrView, setQrView] = useState("price");
  const qrCollectr = useCollectr(pick && !collect ? { cardId: chosen, lang: chosenLang, version, name: pick.card.name } : null, navigator.onLine);
  const qrUrl = qrView === "collectr" ? qrCollectr.url : preview;
  const qr = useMemo(() => (qrUrl && !collect ? qrSVG(qrUrl) : ""), [qrUrl, collect]); // drawing a QR code is slow: only when the link changes
  const MARKETS = [["price", "PriceCharting"], ["collectr", "Collectr"], ["tcg", "TCGplayer"], ["cm", "Cardmarket"]];
  // V 1.12.7 (phones): swipe sideways on a tab's content for the next or previous tab (Swipe.jsx)
  const phoneTabs = [["details", "Details"], ["where", "Where to find"], ...MARKETS];
  const [swipeBox, setSwipeBox] = useState(null);
  useSwipeTabs(tabs ? swipeBox : null, { tabs: phoneTabs, value: view, onChange: show });
  // and on the search's results: English | Japanese | Scan
  const [searchSwipe, setSearchSwipe] = useState(null);
  const findBy = (v) => (v === "scan" ? openScan() : changeLang(v));
  useSwipeTabs(searchSwipe, { tabs: [["en", "English"], ["ja", "Japanese"], ["scan", "Scan"]], value: scan ? "scan" : lang, onChange: findBy });

  // What's printed on the card and its legality: the picked card already has it (CardText.jsx)
  const cardInfo = useCardText(chosen, chosenLang, true, pick?.card || NO_CARD);
  const facts = pick && [
    ["Set", pick.setName && <SetLine setId={pick.card.set?.id} lang={chosenLang} name={pick.setName} />],
    ["Era", eraOf(pick.card.set?.id, chosenLang)],
    ["Number", `#${pick.card.localId}${pick.card.set?.cardCount?.official && /^\d+$/.test(pick.card.localId) ? `/${pick.card.set.cardCount.official}` : ""}`],
    ["Year", pick.year],
    ["Rarity", rarityName(pick.card.rarity)],
    ["Language", pick.language],
    ["Illustrator", pick.card.illustrator],
    ["Legal", <LegalTags key="legal" state={cardInfo} lang={chosenLang} />],
  ].filter(([, v]) => v);

  const detailsPanel = !pick ? (
    <div className="relative h-full min-h-72">
      <TabLoading />
    </div>
  ) : (
    <div className="space-y-3 p-3 sm:p-4">
      <div className="flex gap-3">
        {pick.card.image ? (
          <button
            type="button"
            onClick={() => setZoom(true)}
            className="relative block w-28 shrink-0 cursor-zoom-in self-start overflow-hidden rounded-md border bg-muted"
            aria-label={`View the picture of ${details.name} bigger`}
          >
            <CardPicture key={pick.card.image} src={pick.card.image} />
            <span className="absolute right-1 bottom-1 rounded-full bg-black/60 p-1 text-white">
              <ZoomIn className="size-3.5" />
            </span>
          </button>
        ) : (
          <span className="block w-28 shrink-0 self-start"><CardPicture src="" /></span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-tight font-extrabold">{details.name}</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="min-w-0 font-semibold break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <VersionChips card={pick.card} name={details.name} value={version} onChange={(key) => setPicked({ id: pick.card.id, key })} />
      <CardText state={cardInfo} />
      {have && (
        <p className="flex items-start gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground" role="status">
          <CircleCheck className="mt-0.5 size-4 shrink-0" />
          You have {have.qty} {have.qty === 1 ? "copy" : "copies"}
          {have.binders.length ? ` · in ${have.binders.map((b) => `“${b}”`).join(", ")}` : ""}
        </p>
      )}
      {!collect && (
        <div className="space-y-2 rounded-lg border border-dashed border-input p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-muted-foreground">Your label will say</p>
            {preview && (
              <TabBar label="QR code preview" className="w-auto" triggerClassName="h-7 px-2.5 text-xs" tabs={[["price", "PriceCharting"], ["collectr", "Collectr"]]} value={qrView} onChange={setQrView} data-qr-view />
            )}
          </div>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-bold">{details.name || "—"}</p>
              {details.s1 && <p className="text-muted-foreground">{details.s1}</p>}
              {details.s2 && <p className="text-muted-foreground">{details.s2}</p>}
            </div>
            {preview && (qr ? <div className="size-20 shrink-0 rounded bg-white p-0.5" aria-label={qrView === "collectr" ? "QR code of the Collectr page" : "QR code of the label"} role="img" dangerouslySetInnerHTML={{ __html: qr }} /> : <div className="grid size-20 shrink-0 place-items-center rounded border border-dashed text-center text-[11px] text-muted-foreground">Loading…</div>)}
          </div>
          <p className="text-xs text-muted-foreground">
            {!preview
              ? "No QR code yet: type the card's English name above to get its PriceCharting page."
              : qrView === "collectr"
                ? `The QR code opens ${isCollectrSearch(qrCollectr.url) ? "Collectr's search for this card" : "this card's Collectr page"}.`
                : "The QR code opens this card's PriceCharting page."}{" "}
            {preview && (
              <button type="button" onClick={() => show(qrView)} className="font-semibold text-primary underline-offset-2 hover:underline">
                Check it
              </button>
            )}
          </p>
        </div>
      )}
    </div>
  );

  // Phone, a card open (V 1.12.7): the same buttons; folded, one row with Add wide and the Wishlist as a heart
  const wishTone = wishNow.state === "on" && "border-[#ed93b1] bg-[#fbeaf0] text-[#72243e] hover:bg-[#f4c0d1] hover:text-[#72243e] dark:border-[#ed93b1] dark:bg-[#72243e]/40 dark:text-[#f4c0d1] dark:hover:bg-[#72243e]/60 dark:hover:text-[#f4c0d1]";
  const subNote = collect?.sub && details ? collect.sub(details, version) : "";
  const subLines = collect && !maxed ? [full, subNote, collect.binder && `+ ${collect.binder}`, collect.locked && `“${collect.locked}” is locked: not added there`].filter(Boolean) : [];
  const addTo = action.startsWith("Add to ") ? action.slice(3) : ""; // folded: "Add", the rest shrinks away
  // only once a card is picked (V 1.14.3), and not when it is maxed (V 1.14.5)
  const stepper = collect?.copies && pick && !maxed && (
    <div className="flex size-full min-h-11 items-center justify-between rounded-md border bg-card" role="group" aria-label="Copies to add" data-find-copies>
      <button type="button" className="h-full w-11 text-primary disabled:opacity-35" aria-label="One less" disabled={copies < 2} onClick={() => setHowMany(copies - 1)}><Minus className="mx-auto size-4" /></button>
      <b className="min-w-5 text-center tabular-nums" aria-live="polite">{copies}</b>
      <button type="button" className="h-full w-11 text-primary disabled:opacity-35" aria-label="One more" disabled={copies >= Math.min(room, 60)} onClick={() => setHowMany(copies + 1)}><Plus className="mx-auto size-4" /></button>
    </div>
  );
  const barItems = !collect
    ? [{ key: "use", h: 44, el: () => <Button className="size-full font-bold" disabled={!pick} onClick={use}>{action}</Button> }]
    : [
        { key: "add", h: subLines.length ? 32 + 16 * subLines.length : 44, fh: subLines.length ? 32 + 16 * subLines.length : 44, el: (f) => (
          <Button className="size-full flex-col gap-0 py-1.5 font-bold" disabled={!pick || maxed || Boolean(full)} onClick={use}>
            <span className="flex items-center gap-2">
              {collect.icon || <BookmarkPlus />}
              <span>{maxed ? "Maxed" : addTo ? <>Add<Shrink folded={f}>&nbsp;{addTo.slice(1)}</Shrink></> : action}</span>
            </span>
            {subLines.map((t) => <span key={t} className="max-w-full truncate text-xs font-normal opacity-90">{t}</span>)}
          </Button>
        ) },
        stepper && { key: "copies", h: subLines.length ? 32 + 16 * subLines.length : 44, w: 124, beside: true, el: () => stepper },
        collect.wish && pick && wishNow.state !== "own" && { key: "wish", h: 44, el: (f) => (
          <Button
            variant="outline"
            className={cn("size-full gap-0 px-0 font-bold", wishTone)}
            aria-pressed={wishNow.state === "on"}
            data-wish={wishNow.state}
            onClick={() => setMessage(collect.wish.toggle(details, version))}
          >
            <Heart className={cn(wishNow.state === "on" && "fill-current text-[#993556] dark:text-[#ed93b1]")} />
            <Shrink folded={f} gap>{wishNow.state === "on" ? "On your Wishlist" : "Add to Wishlist"}</Shrink>
          </Button>
        ) },
        added && { key: "done", h: 44, w: 76, el: () => <Button variant="secondary" className="size-full font-bold" onClick={onClose}>Done</Button> },
      ].filter(Boolean);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="inset-0 m-auto flex h-dvh max-h-dvh w-full max-w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:h-[92vh] sm:max-w-4xl sm:rounded-xl xl:max-w-[min(1560px,94vw)] xl:flex-row"
      >
        {/* V 1.13.3, a computer (xl): two sides. Left: the search and its results, which stay while you go through them;
            right: the card picked, at the window's full height. Smaller screens: one column, as if these weren't here */}
        <div className="contents xl:flex xl:w-[340px] xl:shrink-0 xl:flex-col xl:border-r 2xl:w-[420px]" data-find-side="results">
        <div className="shrink-0 space-y-2 p-3">
          <div className="flex items-center pr-10">
            {/* folded: Back to results is this small arrow */}
            {viewing && (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className={cn("h-8 shrink-0 overflow-hidden transition-[width,margin,opacity] duration-300 ease-[cubic-bezier(.3,.7,.2,1)] motion-reduce:transition-none sm:hidden", folded ? "mr-2 w-8 opacity-100" : "w-0 opacity-0")}
                onClick={back}
                aria-label="Back to results"
                aria-hidden={!folded || undefined}
                inert={!folded || undefined}
                data-fold-back
              >
                <ChevronLeft />
              </Button>
            )}
            <DialogTitle className="text-base font-extrabold">Find card</DialogTitle>
          </div>
          <DialogDescription className="sr-only">{collect ? (collect.about || "Search for a card, or scan it, and add it to your collection.") : "Search for a card and use it on your label."}</DialogDescription>
          {/* the toast is outside this window, so screen readers hear it here */}
          {added && (
            <p className="sr-only" role="status" data-find-added>
              {addedText(added, collect?.binder)}
            </p>
          )}
          {/* a tab row like every other (V 1.12.x): English | Japanese | Scan */}
          <TabBar
            label="Find a card by"
            className={cn(viewing && "max-sm:hidden")}
            tabs={[["en", "English"], ["ja", "Japanese"], ["scan", <><Camera /> Scan</>]]}
            value={scan ? "scan" : lang}
            onChange={(v) => (v === "scan" ? openScan() : changeLang(v))}
          />
          <form hidden={scan} className={cn("flex gap-2", viewing && "max-sm:hidden")} onSubmit={(e) => { e.preventDefault(); search(); }}>
            <Input type="search" className="h-11 text-base md:text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name and number, e.g. SCR 111" aria-label="Card name and number" />
            <Button className="h-11" aria-label="Search">
              <Search />
              <span className="hidden sm:inline">Search</span>
            </Button>
          </form>
          <div hidden={scan} className={cn("grid grid-cols-2 gap-2", viewing && "max-sm:hidden")}>
            <Select aria-label="Set" value={set} onChange={(e) => { setSet(e.target.value); search({ set: e.target.value }); }}>
              <option value="">All sets</option>
              {unnamed.length ? (
                <>
                  <optgroup label="New, English name coming">
                    {unnamed.map((s) => <option key={s.id} value={s.id}>{withCode(s.name, lang, s.id)}</option>)}
                  </optgroup>
                  <optgroup label="All Japanese sets">
                    {lists.sets.filter((s) => !s.unnamed).map((s) => <option key={s.id} value={s.id}>{withCode(s.name, lang, s.id)}</option>)}
                  </optgroup>
                </>
              ) : (
                lists?.sets.map((s) => <option key={s.id} value={s.id}>{withCode(s.name, lang, s.id)}</option>)
              )}
            </Select>
            <Select aria-label="Rarity" value={rarity} onChange={(e) => { setRarity(e.target.value); search({ rarity: e.target.value }); }}>
              <option value="">All rarities</option>
              {lists?.rarities.map((r) => <option key={r}>{r}</option>)}
            </Select>
          </div>
          <div hidden={scan} className={cn("space-y-2", viewing && "max-sm:hidden")}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <button type="button" onClick={checkSets} disabled={checking} className="inline-flex items-center gap-1.5 rounded font-bold text-primary hover:underline disabled:opacity-60">
                <RefreshCw className={cn("size-3.5", checking && "animate-spin")} /> {checking ? "Checking…" : "Check for new sets"}
              </button>
              <span className="text-muted-foreground" aria-live="polite">{checkNote || checkedText(lists && checkedAt(lang))}</span>
            </div>
            {fresh.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-[var(--gold)] bg-[var(--gold)]/20 py-1.5 pr-1.5 pl-3 text-sm text-foreground" role="status">
                <Sparkles className="size-4 shrink-0" />
                <span className="min-w-0 flex-1">
                  {fresh.length} new {lang === "ja" ? "Japanese" : "English"} set{fresh.length > 1 ? "s" : ""}:{" "}
                  {fresh.slice(0, 3).map((s) => (s.unnamed ? s.id : s.name)).join(", ")}
                  {fresh.length > 3 ? ` +${fresh.length - 3} more` : ""}
                </span>
                <Button type="button" size="sm" variant="ghost" className="h-8 shrink-0 font-bold" onClick={showFresh}>Show</Button>
                <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" aria-label="Close" onClick={closeFresh}><X /></Button>
              </div>
            )}
          </div>
          {scan && hits.length > 0 && (
            <div className={cn("flex flex-wrap gap-2", viewing && "max-sm:hidden")}>
              {many?.open != null && !viewing && (
                <Button type="button" variant="outline" className="h-10" onClick={() => allResults(many, `${many.results.length} cards scanned. Tap a card to check it and add it.`)}>
                  <ChevronLeft /> All {many.results.length} results
                </Button>
              )}
              <Button type="button" variant="secondary" className="h-10" onClick={scanAgain}>
                <Camera /> Scan another card
              </Button>
              {nameRead && lang === "en" && !viewing && (
                <Button type="button" variant="outline" className="h-10" onClick={everyCard}>
                  <Search /> See every {nameRead} card
                </Button>
              )}
            </div>
          )}
          <FoldRows folded={folded}>
            <div className="space-y-2">
              {viewing && (
                <Button type="button" variant="secondary" className="h-10 sm:hidden" onClick={back}>
                  <ChevronLeft /> Back to results
                </Button>
              )}
              {/* hidden from view (still read out) while the start card below says the same */}
              <p className={cn("text-xs text-muted-foreground", idle === "start" && "sr-only")} role="status">
                {message}
              </p>
              {/* after a scan that wasn't sure: what usually causes it (the message says so; it changes with the next step) */}
              {(message.startsWith("Not sure which one") || message.includes(" not sure: tap it")) && <ScanTip when="unsure" />}
            </div>
          </FoldRows>
        </div>

        {/* Nothing picked: a grid of cards. Picked: a strip, with the PriceCharting page below */}
        {scan && !hits.length && !chosen && (
          // a column the scanner fills (its buttons stay at the bottom); it scrolls only if the screen is tiny
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
            {empty?.kind === "scan" ? (
              <EmptyState title="No card found" text="Hold the card flat inside the frame, in good light, then try again." data="scan">
                <Button className="h-11 font-bold" onClick={scanAgain}>
                  <Camera /> Scan again
                </Button>
              </EmptyState>
            ) : (
              <Scanner onResult={scanned} onCards={collect ? scannedMany : undefined} />
            )}
          </div>
        )}
        <div
          hidden={scan && !hits.length && !chosen}
          ref={setSearchSwipe}
          data-swipe-move={viewing ? undefined : ""}
          className={cn(
            "relative gap-2 px-3 pt-1.5 pb-2",
            viewing
              ? "flex shrink-0 overflow-x-auto max-sm:hidden xl:grid xl:min-h-0 xl:flex-1 xl:shrink xl:grid-cols-3 xl:content-start xl:overflow-x-hidden xl:overflow-y-auto"
              : "grid min-h-0 flex-1 grid-cols-3 content-start overflow-y-auto sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-3"
          )}
        >
          {scan && !viewing && <ScanReport className="col-span-full" />}
          {/* V 1.12.7: before a search, the same card as Advance Finder's (and if the search didn't answer) */}
          {idle && (
            idle === "offline" ? (
              <Card className="col-span-full items-center gap-2 px-4 py-6 text-center text-sm text-muted-foreground" data-find-idle="offline">
                <WifiOff className="size-6" />
                <p className="font-bold text-foreground">Find card needs internet</p>
                <p>The card search didn't answer. Check your internet and try again.</p>
                <Button variant="secondary" className="h-10 font-bold" onClick={() => search()}>
                  <RefreshCw /> Try again
                </Button>
              </Card>
            ) : (
              <Card className="col-span-full items-center gap-1 px-4 py-6 text-center text-sm text-muted-foreground" data-find-idle="start">
                <FinderMenuIcon className="mb-1 size-20" />
                <p className="font-bold text-foreground">Search every {lang === "ja" ? "Japanese" : "English"} card</p>
                <p>{lang === "ja" ? "Type the Pokémon's English name, or choose a set." : "Type a name and number, or choose a set or rarity."}</p>
              </Card>
            )
          )}
          {!scan && empty?.kind === "search" && !hits.length && !chosen && (
            <EmptyState
              className="col-span-full"
              title={empty.text ? `No card matches “${empty.text}”` : "No cards match"}
              text={empty.filtered ? "with this set or rarity. Try only the name." : "Try only the name, or check the spelling."}
              data="find"
            >
              {empty.filtered && (
                <Button variant="outline" className="h-11 font-bold" onClick={() => (setSet(""), setRarity(""), search({ set: "", rarity: "" }))}>
                  Clear filters
                </Button>
              )}
              {empty.text && (
                <Button variant="outline" className="h-11 font-bold" onClick={() => (setText(""), setEmpty(null), setMessage("Type a card name, or choose a set or rarity."))}>
                  Clear search
                </Button>
              )}
            </EmptyState>
          )}
          {hits.map((c) => (
            <button
              key={c.slot != null ? `${c.slot}-${c.id}` : c.id}
              type="button"
              onClick={() => tapTile(c)}
              className={cn(
                "group flex flex-col items-center gap-1 rounded-lg border-2 border-transparent bg-muted p-1.5 text-center text-[11px] leading-tight outline-none transition duration-200",
                "hover:-translate-y-1 hover:border-gold hover:shadow-lg hover:shadow-gold/30 focus-visible:border-gold active:scale-95 active:border-gold",
                viewing && "w-20 shrink-0 sm:w-24 xl:w-auto",
                chosen === c.id && "border-gold bg-accent text-accent-foreground"
              )}
            >
              <span className="relative block w-full overflow-hidden rounded">
                <CardPicture key={c.image} src={c.image} />
                {c.slot != null && many?.open == null && (addedSlots.has(c.slot) ? (
                  <span className="absolute top-1 left-1 flex items-center gap-0.5 rounded-md bg-green-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    <CircleCheck className="size-3" /> Added
                  </span>
                ) : many?.results[c.slot] && !many.results[c.slot].clear ? (
                  <span className="absolute top-1 left-1 rounded-md bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold text-white">Not sure</span>
                ) : null)}
                {/* phones have no hover: a small eye shows the card can be tapped */}
                <span className="absolute right-1 bottom-1 hidden rounded-full bg-black/65 p-1 text-white [@media(hover:none)]:block">
                  <Eye className="size-3.5" />
                </span>
                {chosen !== c.id && (
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/55 text-xs font-bold text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <Eye className="size-5" />
                    Click to view
                  </span>
                )}
              </span>
              <b className="line-clamp-2">{c.en || c.name}</b>
              <span className="line-clamp-2 opacity-75">{withCode(c.setName || lists?.setNames[setIdOf(c)] || setIdOf(c), c.lang || lang, setIdOf(c))} · #{c.localId}</span>
            </button>
          ))}
        </div>

        </div>

        <div className="contents xl:flex xl:min-w-0 xl:flex-1 xl:flex-col" data-find-side="card">
        {!viewing && (
          <div className="hidden flex-1 flex-col items-center justify-center gap-1 p-6 text-center text-sm text-muted-foreground xl:flex" data-find-none>
            <FinderMenuIcon className="mb-1 size-20" />
            <p className="font-bold text-foreground">{scan && !hits.length ? "Scan a card" : "Pick a card"}</p>
            <p>Its details and prices show here.</p>
          </div>
        )}
        {pick?.needsName && (
          <div className="shrink-0 border-t p-3 xl:border-t-0 xl:pr-14">
            <Input className="h-11 text-base md:text-sm" value={enName} onChange={(e) => setEnName(e.target.value)} placeholder="English name of this card, e.g. Boss's Orders" aria-label="English name of this card" />
          </div>
        )}

        {viewing && (
          <div ref={setSwipeBox} className="relative flex min-h-0 flex-1 flex-col border-t sm:grid sm:grid-cols-[340px_minmax(0,1fr)] sm:grid-rows-[minmax(0,1fr)] xl:border-t-0">
            {/* Phone: the handle on this line (V 1.12.7), then Details | Where to find | the price pages */}
            <FoldHandle folded={folded} onToggle={fold.toggle} line={false} />
            {tabs && (
              <div className="shrink-0 border-b px-3 pt-4 pb-2 sm:hidden">
                <TabRow tabs={phoneTabs} value={view} onChange={show} />
              </div>
            )}
            {/* Details and Where to find: the phone's first two tabs; on a computer the left side, with its two tabs */}
            {tabs && (
              <div data-swipe-move className={cn("flex min-h-0 flex-col overflow-y-auto sm:border-r", pane === "details" || pane === "where" ? "flex-1" : "max-sm:hidden")}>
                <div className="hidden p-3 pb-0 sm:block sm:px-4 sm:pt-4">
                  <TabBar label="Card" tabs={[["details", "Details"], ["where", "Where to find"]]} value={side} onChange={setSide} />
                </div>
                <div className={cn(pane !== "details" && "max-sm:hidden", side !== "details" && "sm:hidden")}>{detailsPanel}</div>
                <div className={cn("flex flex-1 flex-col p-3 sm:p-4", pane !== "where" && "max-sm:hidden", side !== "where" && "sm:hidden")}>
                  {pick && (pane === "where" || side === "where") && (
                    <WhereToFind
                      card={{ name: details.name, cardId: chosen, setId: pick.card.set?.id, set: pick.setName, number: String(pick.card.localId), lang: chosenLang }}
                      raw={pick.card}
                      online={navigator.onLine}
                      footerClass="-mx-4 -mb-4 px-4 sm:-mx-5 sm:-mb-5 sm:px-5"
                      loadingClass="-mx-3 -mb-3 max-sm:-mt-3 sm:-mx-4 sm:-mb-4"
                    />
                  )}
                </div>
              </div>
            )}
            {/* The price tabs. PriceCharting: its address (the label's QR code) and the prices you noted from it */}
            <div data-swipe-move className={cn("flex min-h-0 flex-1 flex-col", (pane === "details" || pane === "where") && "max-sm:hidden", !tabs && "sm:col-span-2")}>
              {tabs && (
                <div className="hidden shrink-0 border-b p-2 sm:block xl:pr-14">
                  <TabBar label="Prices" className="max-w-2xl" tabs={MARKETS} value={market} onChange={show} />
                </div>
              )}
              {/* Collectr (V 1.12.7): its page in a frame, loaded the first time the tab is on screen and kept */}
              {tabs && (
                <CollectrTab
                  key={`${chosen}-${chosenLang}`}
                  card={{ cardId: chosen, lang: chosenLang, version, name: priceCard.name, number: priceCard.number, set: pick?.setName || "" }}
                  online={navigator.onLine}
                  active={right === "collectr"}
                  className={right !== "collectr" ? "hidden" : undefined}
                />
              )}
              {(right === "tcg" || right === "cm") && (
                <div className="min-h-0 flex-1">
                  <MarketPrices key={`${right}-${chosenLang}-${chosen}`} site={right} card={priceCard} />
                </div>
              )}
              {right === "price" && pick?.searchLink && preview && (
                <p className="shrink-0 border-b bg-[var(--gold)]/20 px-3 py-2 text-xs text-foreground">
                  New set: this is a PriceCharting search. Find your card there, then use "Wrong card? Fix it" below to keep its page. The exact page comes once the set gets its English name.
                </p>
              )}
              <div className={cn("relative min-h-40 flex-1 sm:min-h-0", right !== "price" && "hidden")}>
                {/* PriceCharting's page, or (Settings, V 1.13.0) the prices you noted from it (PricePage.jsx) */}
                {pick && preview ? (
                  <div className="absolute inset-0 flex flex-col">
                    <ChartingPage url={preview} online={navigator.onLine} active={phone ? pane === "price" : right === "price"}>
                    <PricePanel
                      url={preview}
                      name={details?.name || pick.card.name}
                      sub={[pick.setName, `#${pick.card.localId}`, version && versionName(version)].filter(Boolean).join(" · ")}
                      noteKey={priceKey({ lang: chosenLang, cardId: chosen, version })}
                      modified={Boolean(fixedUrl)}
                    />
                    </ChartingPage>
                  </div>
                ) : pick ? (
                  <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
                    {pick.needsName ? "Type the card's English name above to get its PriceCharting page." : "No PriceCharting page for this card."}
                  </p>
                ) : (
                  <TabLoading />
                )}
                {fixing && pick && (
                  <div className="absolute inset-0 flex flex-col bg-background" data-find-fix>
                    <FixLink
                      card={{ name: details?.name || pick.card.name, number: String(pick.card.localId), set: pick.setName }}
                      current={preview}
                      defaultUrl={defaultUrl}
                      modified={Boolean(fixedUrl)}
                      onReset={
                        defaultUrl
                          ? () => {
                              if (onResetLink) onResetLink(pick.card.id, version, defaultUrl);
                              else clearChartingFix(pick.card.id, version);
                              setFixed((n) => n + 1);
                              setFixing(false);
                              setMessage("Back to the default PriceCharting page.");
                            }
                          : undefined
                      }
                      onCancel={() => setFixing(false)}
                      onSave={(url) => {
                        setChartingFix(pick.card.id, url, version);
                        setFixed((n) => n + 1);
                        setFixing(false);
                        setMessage("This card's PriceCharting page is fixed. It opens next time too.");
                      }}
                    />
                  </div>
                )}
              </div>
              {/* as in the card window: Wrong card? Fix it | Open in browser */}
              {right === "price" && pick && !fixing && (
                <div className="flex min-h-10 shrink-0 items-center justify-between gap-3 border-t px-3" data-find-fixrow>
                  <button type="button" onClick={() => setFixing(true)} className="py-2 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                    {preview ? "Wrong card? Fix it" : "Add its PriceCharting page"}
                  </button>
                  <a
                    href={preview || chartingSearch(details?.name || pick.card.name, String(pick.card.localId), pick.setName)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 py-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Open in browser <ExternalLink className="size-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {phone && viewing ? (
          <FoldBar folded={folded} items={barItems} />
        ) : (
          <div hidden={scan && !hits.length && !chosen} className="mt-auto flex shrink-0 flex-col gap-2 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:flex-row">
            {collect ? (
              <>
                <Button className="h-auto min-h-11 shrink-0 flex-col gap-0 py-1.5 font-bold" disabled={!pick || maxed || Boolean(full)} onClick={use}>
                  <span className="flex items-center gap-2">{collect.icon || <BookmarkPlus />} {maxed ? "Maxed" : action}</span>
                  {full && <span className="text-xs font-normal opacity-90">{full}</span>}
                  {subNote && !maxed && <span className="text-xs font-normal opacity-90">{subNote}</span>}
                  {collect.binder && <span className="text-xs font-normal opacity-90">+ {collect.binder}</span>}
                  {collect.locked && <span className="text-xs font-normal opacity-90">“{collect.locked}” is locked: not added there</span>}
                </Button>
                {stepper && <div className="min-h-11 w-[124px] shrink-0">{stepper}</div>}
                {collect.wish && pick && wishNow.state !== "own" && (
                  <Button
                    variant="outline"
                    className={cn("h-11 shrink-0 font-bold", wishNow.state === "on" && "border-[#ed93b1] bg-[#fbeaf0] text-[#72243e] hover:bg-[#f4c0d1] hover:text-[#72243e] dark:border-[#ed93b1] dark:bg-[#72243e]/40 dark:text-[#f4c0d1] dark:hover:bg-[#72243e]/60 dark:hover:text-[#f4c0d1]")}
                    aria-pressed={wishNow.state === "on"}
                    data-wish={wishNow.state}
                    onClick={() => {
                      setMessage(collect.wish.toggle(details, version));
                    }}
                  >
                    <Heart className={cn(wishNow.state === "on" && "fill-current text-[#993556] dark:text-[#ed93b1]")} /> {wishNow.state === "on" ? "On your Wishlist" : "Add to Wishlist"}
                  </Button>
                )}
                {added && <Button variant="secondary" className="h-11 shrink-0 font-bold" onClick={onClose}>Done</Button>}
              </>
            ) : (
              <Button className="h-11 shrink-0 font-bold" disabled={!pick} onClick={use}>{action}</Button>
            )}
          </div>
        )}
        </div>
        {zoom && pick && <Lightbox src={`${pick.card.image}/low.webp`} name={details.name} caption={[details.s1, details.s2].filter(Boolean).join(" · ")} onClose={() => setZoom(false)} />}
      </DialogContent>
    </Dialog>
  );
}
