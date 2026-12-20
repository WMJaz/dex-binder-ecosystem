import { useEffect, useRef, useState } from "react";
import { BookmarkPlus, Camera, ChevronLeft, CircleCheck, Eye, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { Select } from "./fields";
import { cardLink } from "./label";
import { labelFields, loadCard, loadLists, num, searchCards, setIdOf } from "./cards";
import { japaneseURL } from "./japan";
import Scanner from "./Scanner";

const OFFLINE = "The card search did not answer. Check your internet, or paste the link below.";

// A card's small picture. It shows a loading spinner until the picture arrives, and says so when it cannot be loaded
function CardPicture({ src }) {
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const img = useRef(null);
  // a picture already saved by the browser is complete before React can listen for it
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth) setLoaded(true);
  }, []);
  if (!src || broken) {
    return <span className="flex aspect-[63/88] w-full items-center justify-center rounded border border-dashed text-muted-foreground">No picture</span>;
  }
  return (
    <span className="relative block aspect-[63/88] w-full">
      {!loaded && (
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
        className={cn("size-full object-contain transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")}
      />
    </span>
  );
}

// Stands in for the PriceCharting page while it loads
function PageSkeleton() {
  const bar = "animate-pulse rounded-md bg-muted";
  return (
    <div className="absolute inset-0 space-y-3 overflow-hidden bg-card p-3" role="status" aria-label="Loading the card page">
      <div className={cn(bar, "h-8 w-40")} />
      <div className={cn(bar, "h-10 w-full")} />
      <div className={cn(bar, "h-5 w-2/3")} />
      <div className="flex gap-4">
        <div className={cn(bar, "aspect-[63/88] w-32 shrink-0")} />
        <div className="flex-1 space-y-3">
          <div className={cn(bar, "h-8 w-full max-w-56")} />
          <div className={cn(bar, "h-8 w-full max-w-44")} />
          <div className={cn(bar, "h-8 w-full max-w-32")} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3, 4, 5, 6].map((n) => <div key={n} className={cn(bar, "h-14")} />)}
      </div>
      <p className="text-center text-xs text-muted-foreground">Loading PriceCharting…</p>
    </div>
  );
}

// Search TCGdex (free card list), preview on PriceCharting, then "Use this Card"
// collect (from My Collection): the final button is "Add to My Collection" instead of "Use this Card".
//   { add(details) -> the card entry (with qty), binder: the binder's name if you are inside one of yours }
//   The window stays open after adding, so the next card can be searched or scanned straight away.
export default function FindCard({ onUse, onClose, collect }) {
  const [added, setAdded] = useState(null); // the last card added to the collection: { name, qty }
  const [lang, setLang] = useState("en"); // "en" English cards, "ja" Japanese cards
  const [scan, setScan] = useState(false); // the Scan tab (works for every language)
  const [text, setText] = useState("");
  const [set, setSet] = useState("");
  const [rarity, setRarity] = useState("");
  const [lists, setLists] = useState(null);
  const [hits, setHits] = useState([]);
  const [chosen, setChosen] = useState(null); // the tapped result
  const [pick, setPick] = useState(null); // its full details
  const [own, setOwn] = useState("");
  const [enName, setEnName] = useState(""); // English name typed for a card that has none (Trainer, Energy)
  const [loadedUrl, setLoadedUrl] = useState(null); // the preview that has finished loading
  const [message, setMessage] = useState("Type a card name, or choose a set or rarity.");
  const searchNo = useRef(0);
  const pickNo = useRef(0);

  const choose = async (card, language = lang) => {
    const no = ++pickNo.current;
    setChosen(card.id);
    setPick(null);
    setLoadedUrl(null);
    setOwn("");
    setEnName("");
    try {
      const details = await loadCard(card.id, language);
      if (no !== pickNo.current) return;
      setPick(details);
      setMessage(
        details.needsName ? "This card has no Pokédex number, so type its English name below to get the PriceCharting page."
        : "Check that the page is your card. A list of search results means the link is wrong: paste the right one below."
      );
    } catch {
      if (no === pickNo.current) setMessage("Could not load that card. Try again.");
    }
  };

  const back = () => {
    pickNo.current++;
    setChosen(null);
    setPick(null);
    setOwn("");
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
    setMessage("Searching…");
    try {
      const result = await searchCards(q.text, q.set, q.rarity, lang);
      if (no !== searchNo.current) return;
      if (!result) return setMessage("Type a card name, or choose a set or rarity.");
      const { list, found } = result;
      setHits(list);
      const noPictures = lang === "ja" && list.some((c) => !c.image) ? " Some newer sets have no pictures in the card database." : "";
      setMessage(
        !list.length ? "No match. Clear a filter or try only the name, or paste the link below."
        : (found > list.length ? `Showing ${list.length} of ${found} cards. Add a name or a set to narrow it down.` : `Pick your card (${found}).`) + noPictures
      );
      if (list.length === 1) choose(list[0]);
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

  // Sets, rarities and results differ per language, so start over
  const changeLang = (next) => {
    if (next === lang) return setScan(false);
    setScan(false);
    setLang(next);
    setSet("");
    setRarity("");
    setHits([]);
    setChosen(null);
    setPick(null);
    setOwn("");
    setEnName("");
    setMessage(next === "ja" ? "Japanese cards: type the Pokémon's English name, or choose a set." : "Type a card name, or choose a set or rarity.");
  };

  // Opening the Scan tab starts it clean
  const openScan = () => {
    if (scan) return;
    setScan(true);
    setHits([]);
    setChosen(null);
    setPick(null);
    setOwn("");
    setEnName("");
    setMessage("Scan a card. It works for English and Japanese cards.");
  };

  // The scanner's answer: one clear winner opens its PriceCharting page, otherwise the closest cards are listed
  const scanned = (matches, clear) => {
    const list = matches.map((m) => ({ id: m.id, lang: m.lang, name: m.name, en: m.en, localId: m.localId, image: m.image, setName: m.setName }));
    setHits(list);
    if (clear) {
      setMessage("Found it. Check that the page is your card, or go back to see other matches.");
      choose(list[0], list[0].lang);
    } else {
      setMessage("Not sure which one this is. Pick your card from the closest matches, or scan again.");
    }
  };

  const scanAgain = () => {
    pickNo.current++;
    setHits([]);
    setChosen(null);
    setPick(null);
    setOwn("");
    setEnName("");
    setMessage("Scan a card. It works for English and Japanese cards.");
  };

  // A pasted link takes over the preview, so it can be checked before using it
  const pasted = own.trim() ? cardLink(own) : {};
  const typedName = enName.trim();
  const pickUrl = pick?.needsName ? (typedName ? japaneseURL(pick.card.set.id, typedName, num(pick.card.localId)) : "") : pick?.url;
  const preview = pasted.url || pickUrl;
  const viewing = Boolean(chosen || pasted.url); // the page is open below the results

  // a new address starts loading from the beginning, so the skeleton shows again
  useEffect(() => setLoadedUrl(null), [preview]);

  const use = () => {
    const link = own.trim() ? pasted : { url: pickUrl };
    if (own.trim() ? !link.url : !pick) return setMessage(link.msg || "Pick a card first.");
    // img is cleared when there is no picture, so an older card's picture does not stay
    // cardId, setId, number and setCount let My Dex group the card by its set and count what is missing
    const c = pick?.card;
    const details = pick
      ? {
          ...labelFields(pick), name: pick.needsName && typedName ? typedName : pick.name, img: c.image ? `${c.image}/low.webp` : "",
          cardId: c.id, setId: c.set.id, lang: pick.language === "Japanese" ? "ja" : "en", number: String(c.localId),
          setCount: c.set.cardCount?.total || c.set.cardCount?.official || 0,
        }
      : { img: "" };
    if (!collect) return onUse({ ...details, link: link.url || "" });
    // My Collection: add it, say so, and get ready for the next card
    const entry = collect.add({ ...details, link: link.url || "" });
    setAdded({ name: entry.name, qty: entry.qty });
    if (scan) scanAgain();
    else back();
  };
  const action = collect ? "Add to My Collection" : "Use this Card";

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="inset-0 m-auto flex h-dvh max-h-dvh w-full max-w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:h-[92vh] sm:max-w-4xl sm:rounded-xl"
      >
        <div className="foil h-1.5 shrink-0" />
        <div className="shrink-0 space-y-2 p-3">
          <DialogTitle className="pr-10 text-base font-extrabold">Find card</DialogTitle>
          <DialogDescription className="sr-only">{collect ? "Search for a card, or scan it, and add it to your collection." : "Search for a card and use it on your label."}</DialogDescription>
          {added && (
            <p className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary" role="status">
              <CircleCheck className="size-4 shrink-0" />
              <span className="min-w-0 truncate">
                Added {added.name}
                {collect?.binder ? ` to ${collect.binder}` : ""} · you have {added.qty}
              </span>
            </p>
          )}
          <div className={cn("grid grid-cols-3 gap-1 rounded-lg bg-muted p-1", viewing && "max-sm:hidden")} role="group" aria-label="Find a card by">
            {[["en", "English"], ["ja", "Japanese"]].map(([value, name]) => (
              <Button key={value} type="button" variant={!scan && lang === value ? "default" : "ghost"} className="h-9 font-bold" aria-pressed={!scan && lang === value} onClick={() => changeLang(value)}>
                {name}
              </Button>
            ))}
            <Button type="button" variant={scan ? "default" : "ghost"} className="h-9 font-bold" aria-pressed={scan} onClick={openScan}>
              <Camera /> Scan
            </Button>
          </div>
          <form hidden={scan} className={cn("flex gap-2", viewing && "max-sm:hidden")} onSubmit={(e) => { e.preventDefault(); search(); }}>
            <Input type="search" className="h-11 text-base md:text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name and number" aria-label="Card name and number" />
            <Button className="h-11" aria-label="Search">
              <Search />
              <span className="hidden sm:inline">Search</span>
            </Button>
          </form>
          <div hidden={scan} className={cn("grid grid-cols-2 gap-2", viewing && "max-sm:hidden")}>
            <Select aria-label="Set" value={set} onChange={(e) => { setSet(e.target.value); search({ set: e.target.value }); }}>
              <option value="">All sets</option>
              {lists?.sets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            <Select aria-label="Rarity" value={rarity} onChange={(e) => { setRarity(e.target.value); search({ rarity: e.target.value }); }}>
              <option value="">All rarities</option>
              {lists?.rarities.map((r) => <option key={r}>{r}</option>)}
            </Select>
          </div>
          {scan && hits.length > 0 && (
            <Button type="button" variant="secondary" className={cn("h-10", viewing && "max-sm:hidden")} onClick={scanAgain}>
              <Camera /> Scan another card
            </Button>
          )}
          {viewing && (
            <Button type="button" variant="secondary" className="h-10 sm:hidden" onClick={back}>
              <ChevronLeft /> Back to results
            </Button>
          )}
          <p className="text-xs text-muted-foreground" role="status">
            {pasted.msg || (pasted.url ? (pick ? `Showing your link. If this is your card, press ${action}.` : "Showing your link. Only the QR link changes; the card details stay as they are.") : message)}
          </p>
        </div>

        {/* Nothing picked: a grid of cards. Picked: a strip, with the PriceCharting page below */}
        {scan && !hits.length && !chosen && (
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <Scanner onResult={scanned} />
          </div>
        )}
        <div
          hidden={scan && !hits.length && !chosen}
          className={cn(
            "gap-2 px-3 pt-1.5 pb-2",
            viewing ? "flex shrink-0 overflow-x-auto max-sm:hidden" : "grid min-h-0 flex-1 grid-cols-3 content-start overflow-y-auto sm:grid-cols-5 md:grid-cols-6"
          )}
        >
          {hits.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => choose(c, c.lang || lang)}
              className={cn(
                "group flex flex-col items-center gap-1 rounded-lg border-2 border-transparent bg-muted p-1.5 text-center text-[11px] leading-tight outline-none transition duration-200",
                "hover:-translate-y-1 hover:border-gold hover:shadow-lg hover:shadow-gold/30 focus-visible:border-gold active:scale-95 active:border-gold",
                viewing && "w-20 shrink-0 sm:w-24",
                chosen === c.id && "border-gold bg-accent text-accent-foreground"
              )}
            >
              <span className="relative block w-full overflow-hidden rounded">
                <CardPicture key={c.image} src={c.image} />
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
              <span className="line-clamp-2 opacity-75">{c.setName || lists?.setNames[setIdOf(c)] || setIdOf(c)} · #{c.localId}</span>
            </button>
          ))}
        </div>

        {pick?.needsName && (
          <div className="shrink-0 border-t p-3">
            <Input className="h-11 text-base md:text-sm" value={enName} onChange={(e) => setEnName(e.target.value)} placeholder="English name of this card, e.g. Boss's Orders" aria-label="English name of this card" />
          </div>
        )}

        {viewing && (
          <div className="relative min-h-40 flex-1 border-t bg-white">
            {/* Added only once the address is known, so it loads at its final size */}
            {preview && (
              <iframe
                key={preview}
                title="PriceCharting page of the card"
                src={preview}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                referrerPolicy="no-referrer"
                // the page reports "loaded" a moment before it draws, so hold the skeleton briefly
                onLoad={() => setTimeout(setLoadedUrl, 2000, preview)}
                className="absolute inset-0 h-full w-full border-0"
              />
            )}
            {pick && !preview ? (
              <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-neutral-500">
                {pick.needsName ? "Type the card's English name above to see its PriceCharting page." : "No page to show for this card."}
              </p>
            ) : (
              (!preview || loadedUrl !== preview) && <PageSkeleton />
            )}
          </div>
        )}

        <div hidden={scan && !hits.length && !chosen} className="mt-auto flex shrink-0 flex-col gap-2 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:flex-row">
          <Input type="url" className="h-11 text-base md:text-sm" value={own} onChange={(e) => setOwn(e.target.value)} placeholder="Wrong page? Paste the card's link" aria-label="PriceCharting link" />
          {collect ? (
            <>
              {/* The collection needs the card's details, so a pasted link alone is not enough */}
              <Button className="h-auto min-h-11 shrink-0 flex-col gap-0 py-1.5 font-bold" disabled={!pick} onClick={use}>
                <span className="flex items-center gap-2"><BookmarkPlus /> {action}</span>
                {collect.binder && <span className="text-xs font-normal opacity-90">+ {collect.binder}</span>}
              </Button>
              {added && <Button variant="secondary" className="h-11 shrink-0 font-bold" onClick={onClose}>Done</Button>}
            </>
          ) : (
            <Button className="h-11 shrink-0 font-bold" disabled={!pick && !own.trim()} onClick={use}>{action}</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
