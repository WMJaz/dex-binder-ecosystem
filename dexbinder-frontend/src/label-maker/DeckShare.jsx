// Share a deck (V 1.14.0): as a picture, a list, text for Pokémon TCG Live, or a view-only link; and the page that
// link opens. "What I have" or "All in color" is chosen here, before sharing: with All in color the link holds nothing
// about what you own, and whoever opens it can't switch.
import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, Eye, Loader2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChoiceBar } from "./ChoiceBar";
import { CardSheet } from "./Collection";
import { DeckSections, DeckTile } from "./Decks";
import { FormatTag } from "./Formats";
import { formatOf } from "./formats";
import { Panel } from "./Panel";
import { TabBar } from "./TabBar";
import { deckPicture } from "./deckpics";
import { liveText } from "./decks";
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
    notify({ text: said, kind: "success" });
    return true;
  } catch {
    window.prompt("Copy this:", text);
    return false;
  }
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
    <Panel onClose={onClose} title={`Share “${deck.name}”`} description="Whoever gets it can only look at it." data="deck-share" close bodyClassName="space-y-3">
      <TabBar label="Share as" tabs={[["pic", "Picture"], ["list", "List"], ["text", "Text"], ["link", "Link"]]} value={as} onChange={setAs} />
      {as !== "text" && (
        <div className="space-y-1.5">
          <ChoiceBar label="Cards shown" value={show} options={[["have", "What I have"], ["all", "All in color"]]} onChange={pick} />
          <p className="text-xs text-muted-foreground">{show === "have" ? "Cards you don't have are gray." : "It doesn't say which cards you have."}</p>
        </div>
      )}
      {(as === "pic" || as === "list") && <AsPicture key={`${as}-${show}`} deck={deck} cards={cards} style={as} showHave={show === "have"} />}
      {as === "text" && <AsText cards={cards} />}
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
  const save = () => {
    const f = file();
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(f), download: f.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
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

function AsText({ cards }) {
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
      <Button className="h-11 w-full font-bold" disabled={!text} onClick={async () => setCopied(await copyText(text, "Deck list copied"))}>
        {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy text"}
      </Button>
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
          <p className="text-xs text-muted-foreground">Scan to view on another phone.</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" className="h-11 font-bold" disabled={!link} onClick={copy} data-deck-link={link}><Copy /> Copy link</Button>
        <Button className="h-11 font-bold" disabled={!link} onClick={navigator.share ? share : copy}><Share2 /> Share…</Button>
      </div>
      <p className="rounded-lg border border-gold bg-gold/15 px-3 py-2 text-xs">This is a snapshot. Changes after now need a new link. Anyone with the link can view it.</p>
    </>
  );
}

// ---- The page a deck's link opens (Share.jsx looks the cards up). cards: each with qty and have
export function SharedDeck({ shared, cards, online, theme }) {
  const [open, setOpen] = useState(null);
  const card = cards.find((c) => c.id === open);
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-3 p-3 pb-0 lg:max-w-none lg:px-6" data-shared-deck>
      <Card className="gap-1.5 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-2 py-0.5 text-[11px] font-bold text-background">
            <Eye className="size-3.5" /> View only
          </span>
          {theme}
        </div>
        <h1 className="text-xl leading-tight font-extrabold break-words">{shared.name} {shared.format && <FormatTag deck={shared} className="align-middle" />}</h1>
        <p className="text-sm text-muted-foreground">
          {shared.trainer && `by ${shared.trainer} · `}Deck · {plural(sum(cards), "card")}
          {shared.showHave && ` · ${shared.trainer || "this trainer"} has ${sum(cards, "have")}`}
        </p>
      </Card>
      {!online && <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">You're offline. The card pictures and details need internet.</p>}
      <DeckSections cards={cards}>{(c) => <DeckTile key={c.id} card={c} showHave={shared.showHave} onClick={() => setOpen(c.id)} />}</DeckSections>
      <p className="sticky bottom-0 z-10 -mx-3 mt-auto border-t bg-background/95 px-3 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] text-center text-xs text-muted-foreground backdrop-blur lg:-mx-6 lg:px-6">
        {shared.at ? `Shared ${new Date(shared.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}. ` : ""}
        Made with <a href="./" className="font-semibold text-primary underline-offset-4 hover:underline">Dex-Binder</a>
      </p>
      {card && <CardSheet key={card.id} card={card} viewOnly={{ copies: true, by: shared.trainer }} online={online} lockedHere onClose={() => setOpen(null)} />}
    </main>
  );
}
