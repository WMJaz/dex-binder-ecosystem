import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { Select } from "./fields";
import { cardLink } from "./label";
import { labelFields, loadCard, loadLists, num, searchCards, setIdOf } from "./cards";

const OFFLINE = "The card search did not answer. Check your internet, or paste the link below.";

// Search TCGdex (free card list), preview on PriceCharting, then "Use this Card"
export default function FindCard({ item, onUse, onClose }) {
  const number = (String(item.s2).match(/#\s*([A-Za-z0-9]+)/) || [])[1];
  const [text, setText] = useState([item.name, number && num(number)].filter(Boolean).join(" "));
  const [set, setSet] = useState("");
  const [rarity, setRarity] = useState("");
  const [lists, setLists] = useState(null);
  const [hits, setHits] = useState([]);
  const [chosen, setChosen] = useState(null); // the tapped result
  const [pick, setPick] = useState(null); // its full details
  const [own, setOwn] = useState("");
  const [message, setMessage] = useState("Type a card name, or choose a set or rarity.");
  const searchNo = useRef(0);
  const pickNo = useRef(0);

  const choose = async (card) => {
    const no = ++pickNo.current;
    setChosen(card.id);
    setPick(null);
    setOwn("");
    try {
      const details = await loadCard(card.id);
      if (no !== pickNo.current) return;
      setPick(details);
      setMessage("Check that the page is your card. A list of search results means the link is wrong: paste the right one below.");
    } catch {
      if (no === pickNo.current) setMessage("Could not load that card. Try again.");
    }
  };

  const back = () => {
    pickNo.current++;
    setChosen(null);
    setPick(null);
    setMessage(`Pick your card (${hits.length}).`);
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
      const result = await searchCards(q.text, q.set, q.rarity);
      if (no !== searchNo.current) return;
      if (!result) return setMessage("Type a card name, or choose a set or rarity.");
      const { list, found } = result;
      setHits(list);
      setMessage(
        !list.length ? "No match. Clear a filter or try only the name, or paste the link below."
        : found > list.length ? `Showing ${list.length} of ${found} cards. Add a name or a set to narrow it down.`
        : `Pick your card (${found}).`
      );
      if (list.length === 1) choose(list[0]);
    } catch {
      if (no === searchNo.current) setMessage(OFFLINE);
    }
  };

  useEffect(() => {
    loadLists().then(setLists).catch(() => setMessage(OFFLINE));
    if (text) search();
    return () => {
      searchNo.current++;
      pickNo.current++;
    };
  }, []);

  const use = () => {
    const link = own.trim() ? cardLink(own) : { url: pick?.url };
    if (!link.url) return setMessage(link.msg || "Pick a card first.");
    onUse({ ...(pick ? labelFields(pick) : {}), link: link.url });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="inset-0 m-auto flex h-dvh max-h-dvh w-full max-w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:h-[92vh] sm:max-w-4xl sm:rounded-xl"
      >
        <div className="foil h-1.5 shrink-0" />
        <div className="shrink-0 space-y-2 p-3">
          <DialogTitle className="pr-10 text-base font-extrabold">Find card</DialogTitle>
          <DialogDescription className="sr-only">Search for a card and use it on your label.</DialogDescription>
          <form className={cn("flex gap-2", chosen && "max-sm:hidden")} onSubmit={(e) => { e.preventDefault(); search(); }}>
            <Input type="search" className="h-11 text-base md:text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name and number" aria-label="Card name and number" />
            <Button className="h-11" aria-label="Search">
              <Search />
              <span className="hidden sm:inline">Search</span>
            </Button>
          </form>
          <div className={cn("grid grid-cols-2 gap-2", chosen && "max-sm:hidden")}>
            <Select aria-label="Set" value={set} onChange={(e) => { setSet(e.target.value); search({ set: e.target.value }); }}>
              <option value="">All sets</option>
              {lists?.sets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            <Select aria-label="Rarity" value={rarity} onChange={(e) => { setRarity(e.target.value); search({ rarity: e.target.value }); }}>
              <option value="">All rarities</option>
              {lists?.rarities.map((r) => <option key={r}>{r}</option>)}
            </Select>
          </div>
          {chosen && (
            <Button type="button" variant="secondary" className="h-10 sm:hidden" onClick={back}>
              <ChevronLeft /> Back to results
            </Button>
          )}
          <p className="text-xs text-muted-foreground" role="status">{message}</p>
        </div>

        {/* Nothing picked: a grid of cards. Picked: a strip, with the PriceCharting page below */}
        <div
          className={cn(
            "gap-2 px-3 pb-2",
            chosen ? "flex shrink-0 overflow-x-auto max-sm:hidden" : "grid min-h-0 flex-1 grid-cols-3 content-start overflow-y-auto sm:grid-cols-5 md:grid-cols-6"
          )}
        >
          {hits.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => choose(c)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg border-2 border-transparent bg-muted p-1.5 text-center text-[11px] leading-tight transition hover:shadow-md",
                chosen && "w-20 shrink-0 sm:w-24",
                chosen === c.id && "border-gold bg-accent text-accent-foreground"
              )}
            >
              {c.image ? (
                <img loading="lazy" alt="" src={`${c.image}/low.webp`} className="aspect-[63/88] w-full object-contain" />
              ) : (
                <span className="flex aspect-[63/88] w-full items-center justify-center rounded border border-dashed text-muted-foreground">No picture</span>
              )}
              <b className="line-clamp-1">{c.name}</b>
              <span className="line-clamp-2 opacity-75">{lists?.setNames[setIdOf(c)] || setIdOf(c)} · #{c.localId}</span>
            </button>
          ))}
        </div>

        {chosen && (
          <div className="relative min-h-40 flex-1 border-t bg-white">
            {/* Added only once the address is known, so it loads at its final size */}
            {pick && (
              <iframe
                key={pick.url}
                title="PriceCharting page of the picked card"
                src={pick.url}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full border-0"
              />
            )}
          </div>
        )}

        <div className="mt-auto flex shrink-0 flex-col gap-2 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:flex-row">
          <Input type="url" className="h-11 text-base md:text-sm" value={own} onChange={(e) => setOwn(e.target.value)} placeholder="Wrong page? Paste the card's link" aria-label="PriceCharting link" />
          <Button className="h-11 shrink-0 font-bold" disabled={!pick && !own.trim()} onClick={use}>Use this Card</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
