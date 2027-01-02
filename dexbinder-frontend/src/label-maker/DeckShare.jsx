// Share a deck (V 1.14.0): as a picture, a list, text for Pokémon TCG Live, or a link; and the page that link
// opens, where anyone can copy the deck (V 1.14.15: Save to my decks, Copy text, Show QR code). "What I have" or "All in color" is chosen here, before sharing: with All in color the link holds nothing
// about what you own, and whoever opens it can't switch.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Copy, Download, Layers, Loader2, QrCode, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Toaster } from "@/components/ui/sonner";
import { ChoiceBar } from "./ChoiceBar";
import { CardSheet } from "./Collection";
import { DeckSections, DeckTile } from "./Decks";
import { FormatTag } from "./Formats";
import { formatOf } from "./formats";
import { Panel } from "./Panel";
import { TabBar } from "./TabBar";
import { saveToDevice } from "./backup";
import { getCard } from "./cardstore";
import { DeckCheck, useDeckFacts } from "./deckfacts";
import { deckPicture } from "./deckpics";
import { cleanDeckCard, freeName, liveText, loadDecks, nameTaken, newDeck, orderFacts, saveDecks } from "./decks";
import { Way } from "./DeckImport";
import { qrSVG } from "./label";
import { notify } from "./notify";
import { deckLink } from "./share";
import { loadTrainer } from "./Trainer";

const QR_MAX = 1200;
const KEY = "dexDeckShare"; // the last choice: "have" | "all"
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const sum = (cards, k = "qty") => cards.reduce((n, c) => n + c[k], 0);
const fileName = (name) => name.replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim() || "Deck";
const copyText = async (text, said) => {
  try {
    await navigator.clipboard.writeText(text);
    notify({ text: said, kind: "success", position: "top-center" });
    return true;
  } catch {
    window.prompt("Copy this:", text);
    return false;
  }
};

// At the top: these drawers have their buttons at the bottom
const download = (f) => {
  saveToDevice(f);
  notify({ text: `Downloading “${f.name}”`, kind: "success", position: "top-center" });
};

// cards: in deck order, with have
export function ShareDeck({ deck, cards, onClose }) {
  const [as, setAs] = useState("pic");
  const [show, setShow] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "all" ? "all" : "have";
    } catch {
      return "have";
    }
  });
  const pick = (v) => {
    setShow(v);
    try {
      localStorage.setItem(KEY, v);
    } catch {
      /* not remembered */
    }
  };
  return (
    <Panel onClose={onClose} title={`Share “${deck.name}”`} description="Anyone who gets it can copy the deck." data="deck-share" close bodyClassName="space-y-3">
      <TabBar label="Share as" tabs={[["pic", "Picture"], ["list", "List"], ["text", "Text"], ["link", "Link"]]} value={as} onChange={setAs} />
      {as !== "text" && (
        <div className="space-y-1.5">
          <ChoiceBar label="Cards shown" value={show} options={[["have", "What I have"], ["all", "All in color"]]} onChange={pick} />
          <p className="text-xs text-muted-foreground">{show === "have" ? "Cards you don't have are gray." : "It doesn't say which cards you have."}</p>
        </div>
      )}
      {(as === "pic" || as === "list") && <AsPicture key={`${as}-${show}`} deck={deck} cards={cards} style={as} showHave={show === "have"} />}
      {as === "text" && <AsText deck={deck} cards={cards} />}
      {as === "link" && <AsLink deck={deck} cards={cards} showHave={show === "have"} />}
    </Panel>
  );
}

function AsPicture({ deck, cards, style, showHave }) {
  const [made, setMade] = useState(null); // { blob, url }
  const [error, setError] = useState(false);
  const [again, setAgain] = useState(0);
  useEffect(() => {
    let live = true;
    let url = "";
    setError(false);
    const info = {
      name: deck.name,
      format: formatOf(deck).name,
      trainer: loadTrainer(),
      count: sum(cards),
      total: showHave ? `I have ${sum(cards, "have")}` : "",
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    };
    deckPicture(info, cards, style, showHave).then(
      (blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setMade({ blob, url });
      },
      () => live && setError(true)
    );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [again]); // eslint-disable-line react-hooks/exhaustive-deps
  const file = () => new File([made.blob], `${fileName(deck.name)}${style === "list" ? " list" : ""}.jpg`, { type: "image/jpeg" });
  const save = () => download(file());
  const share = async () => {
    const files = [file()];
    if (!navigator.canShare?.({ files })) return save();
    try {
      await navigator.share({ files, title: deck.name });
    } catch (e) {
      if (e?.name !== "AbortError") save();
    }
  };
  if (error)
    return (
      <div className="space-y-2 py-6 text-center text-sm" role="alert">
        <p>The picture couldn't be made. Check your internet and try again.</p>
        <Button variant="secondary" className="h-10 font-bold" onClick={() => setAgain((n) => n + 1)}>Try again</Button>
      </div>
    );
  return (
    <>
      <div className="flex min-h-64 items-center justify-center rounded-lg border bg-muted p-2">
        {made ? (
          <img src={made.url} alt={`${deck.name} as a ${style === "list" ? "list" : "picture"}`} className="max-h-[48dvh] w-auto max-w-full rounded" data-deck-picture />
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="size-5 animate-spin" /> Making the picture…</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" className="h-11 font-bold" disabled={!made} onClick={save}><Download /> Save</Button>
        <Button className="h-11 font-bold" disabled={!made} onClick={share}><Share2 /> Share…</Button>
      </div>
    </>
  );
}

function AsText({ deck, cards }) {
  const { text, left } = useMemo(() => liveText(cards), [cards]);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <p className="text-sm text-muted-foreground">For Pokémon TCG Live: copy it, then in the game choose Create a Deck, Import Deck.</p>
      {text ? (
        <pre tabIndex={0} aria-label="Deck list" className="max-h-[40dvh] overflow-auto rounded-lg border bg-muted p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap" data-deck-text>{text}</pre>
      ) : (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm">None of these cards can go in Pokémon TCG Live.</p>
      )}
      {left.length > 0 && (
        <p className="rounded-lg border border-gold bg-gold/15 px-3 py-2 text-xs" data-deck-text-left>
          Not in the text: {left.slice(0, 5).map((c) => c.name).join(", ")}{left.length > 5 ? ` and ${left.length - 5} more` : ""}. Japanese cards and some old sets aren't in the game.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" className="h-11 font-bold" disabled={!text} onClick={() => download(new File([text.replace(/\n/g, "\r\n")], `${fileName(deck.name)}.txt`, { type: "text/plain" }))}><Download /> Download .txt</Button>
        <Button className="h-11 font-bold" disabled={!text} onClick={async () => setCopied(await copyText(text, "Deck list copied"))}>
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy text"}
        </Button>
      </div>
    </>
  );
}

function AsLink({ deck, cards, showHave }) {
  const [link, setLink] = useState("");
  useEffect(() => {
    let live = true;
    deckLink(deck, cards, { trainer: loadTrainer(), showHave }).then((l) => live && setLink(l));
    return () => {
      live = false;
    };
  }, [deck, cards, showHave]);
  const qr = useMemo(() => (link && link.length <= QR_MAX ? qrSVG(link) : ""), [link]);
  const copy = () => copyText(link, "Link copied");
  const share = async () => {
    try {
      await navigator.share({ title: deck.name, text: `${deck.name}: view my deck`, url: link });
    } catch (e) {
      if (e?.name !== "AbortError") copy();
    }
  };
  return (
    <>
      {qr && (
        <div className="space-y-1 text-center">
          <div className="mx-auto w-52 rounded-xl border bg-white p-2" role="img" aria-label="QR code of the link" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="text-xs text-muted-foreground">Scan to view or copy it on another phone.</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" className="h-11 font-bold" disabled={!link} onClick={copy} data-deck-link={link}><Copy /> Copy link</Button>
        <Button className="h-11 font-bold" disabled={!link} onClick={navigator.share ? share : copy}><Share2 /> Share…</Button>
      </div>
      <p className="rounded-lg border border-gold bg-gold/15 px-3 py-2 text-xs">This is a snapshot. Changes after now need a new link. Anyone with the link can view and copy it.</p>
    </>
  );
}

// ---- Copy this deck
// facts: what the page's check found, kept in the copy
function CopyDeck({ shared, cards, facts, ready, failed, onClose }) {
  const [qr, setQr] = useState(false);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const { text } = useMemo(() => liveText(cards), [cards]);
  const code = useMemo(() => (qr && location.href.length <= QR_MAX ? qrSVG(location.href) : ""), [qr]);
  const busy = useRef(false);
  const save = async () => {
    if (busy.current) return;
    busy.current = true;
    const order = await Promise.all(cards.map((c) => getCard(c.cardId, c.lang).then(orderFacts, () => ({})))); // kept already: the page just loaded them
    busy.current = false;
    const decks = loadDecks(); // read now: the app may be open in another tab
    const name = freeName(shared.name || "Shared deck", (n) => nameTaken(decks, n));
    const deck = { ...newDeck(name, shared.format || "standard"), cards: cards.map((c, i) => cleanDeckCard({ ...c, ...order[i], ...facts.get(`${c.lang}:${c.cardId}`), id: "" })) };
    if (!saveDecks([...decks, deck])) return setError("This browser's storage is full, so the deck wasn't saved.");
    try {
      localStorage.setItem("dexView", "decks"); // Open Dex-Binder goes to Deck Builder
    } catch {
      /* it opens where it was */
    }
    setError("");
    setSaved(name);
    notify({ text: `Saved as “${name}”`, kind: "success", position: "top-center" });
  };
  if (qr)
    return (
      <Panel onClose={onClose} title="Scan to copy" description="On the other phone: New deck, Import, Scan a QR code." data="deck-copy" close footer={<Button variant="secondary" className="h-11 w-full font-bold" onClick={() => setQr(false)}>Back</Button>}>
        {code ? (
          <div className="mx-auto w-full max-w-80 rounded-xl border bg-white p-2" role="img" aria-label="QR code of the deck" dangerouslySetInnerHTML={{ __html: code }} />
        ) : (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm">This deck is too big for a QR code. Send its link instead.</p>
        )}
      </Panel>
    );
  return (
    <Panel onClose={onClose} title="Copy this deck" description={shared.name} data="deck-copy" close bodyClassName="space-y-2">
      {saved ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-600/40 bg-emerald-600/10 px-3 py-2.5" role="status" data-deck-saved>
          <Check className="size-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="min-w-0 flex-1 text-sm font-bold break-words">Saved as “{saved}”</span>
          <Button asChild size="sm" className="h-9 font-bold"><a href="./">Open <ChevronRight /></a></Button>
        </div>
      ) : (
        <Way icon={ready ? Layers : Loader2} title="Save to my decks" text={!ready ? "Loading the cards…" : failed ? "Some cards couldn't load. Check your internet and reload." : "In this browser's Dex-Binder"} disabled={!ready || failed} onClick={save} />
      )}
      {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
      <Way icon={Copy} title="Copy text" text="For Pokémon TCG Live or Dex-Binder" disabled={!ready || !text} onClick={() => copyText(text, "Deck list copied")} />
      <Way icon={QrCode} title="Show QR code" text="Scan it in Dex-Binder on another phone" onClick={() => setQr(true)} />
    </Panel>
  );
}

// ---- The page a deck's link opens (Share.jsx looks the cards up). cards: each with qty and have
export function SharedDeck({ shared, cards, online, theme, ready, failed }) {
  const [open, setOpen] = useState(null);
  const [copying, setCopying] = useState(false);
  const card = cards.find((c) => c.id === open);
  // the same check as your own decks, done fresh in this browser each time (V 1.14.17)
  const [facts, setFacts] = useState(() => new Map());
  const deck = useMemo(
    () => (ready ? { id: "shared", format: shared.format || "standard", cards: cards.map((c) => cleanDeckCard({ ...c, ...facts.get(`${c.lang}:${c.cardId}`) })) } : null),
    [shared, ready, facts] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const checked = useDeckFacts(deck, online, (_, got) => setFacts((f) => new Map([...f, ...got])));
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-3 p-3 pb-0 lg:max-w-none lg:px-6" data-shared-deck>
      <Card className="gap-1.5 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-2 py-0.5 text-[11px] font-bold text-background">
            <Layers className="size-3.5" /> Shared deck
          </span>
          {theme}
        </div>
        <h1 className="text-xl leading-tight font-extrabold break-words">{shared.name} {shared.format && <FormatTag deck={shared} className="align-middle" />}</h1>
        <p className="text-sm text-muted-foreground">
          {shared.trainer && `by ${shared.trainer} · `}{plural(sum(cards), "card")}
          {shared.showHave && ` · ${shared.trainer || "this trainer"} has ${sum(cards, "have")}`}
        </p>
        {cards.length > 0 && <div className="mt-1"><DeckCheck deck={deck} state={deck ? checked : online ? "checking" : "off"} shared /></div>}
        <Button className="mt-1 h-11 font-bold sm:self-start sm:px-8" onClick={() => setCopying(true)}><Copy /> Copy this deck</Button>
      </Card>
      {!online && <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">You're offline. The card pictures and details need internet.</p>}
      <DeckSections cards={cards}>{(c) => <DeckTile key={c.id} card={c} showHave={shared.showHave} onClick={() => setOpen(c.id)} />}</DeckSections>
      <p className="sticky bottom-0 z-10 -mx-3 mt-auto border-t bg-background/95 px-3 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] text-center text-xs text-muted-foreground backdrop-blur lg:-mx-6 lg:px-6">
        {shared.at ? `Shared ${new Date(shared.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}. ` : ""}
        Made with <a href="./" className="font-semibold text-primary underline-offset-4 hover:underline">Dex-Binder</a>
      </p>
      <Toaster position="top-center" />
      {copying && <CopyDeck {...{ shared, cards, facts, ready, failed }} onClose={() => setCopying(false)} />}
      {card && <CardSheet key={card.id} card={card} viewOnly={{ copies: true, by: shared.trainer }} online={online} lockedHere onClose={() => setOpen(null)} />}
    </main>
  );
}
