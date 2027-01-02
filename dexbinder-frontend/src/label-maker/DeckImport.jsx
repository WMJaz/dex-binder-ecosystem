// New deck (V 1.14.15): an empty one, or Import: paste a deck list or a Dex-Binder link, upload a .txt file, or scan a
// QR code (deckimport.js, qr.js). An import is checked first: every card found, its version (tap to change it), and
// the lines that weren't found, each with Find card.
import { useEffect, useRef, useState } from "react";
import { ClipboardPaste, FileUp, ImageUp, Layers, Loader2, QrCode, Search } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CardImage, ConfirmDialog, NameDialog } from "./Collection";
import { EnergyIcon } from "./CardText";
import FindCard from "./FindCard";
import { Field } from "./fields";
import { FormatPicker } from "./Formats";
import { Panel } from "./Panel";
import { TabBar } from "./TabBar";
import { VersionBadge, VersionChips } from "./VersionPicker";
import { cardFromLabel } from "./collection";
import { lookUp, readImport } from "./deckimport";
import { addToDeck, energyType, freeName, isBasicEnergy, newDeck, setDeckVersion, total } from "./decks";
import { readPicture, readQR, readyQR, squareOf } from "./qr";
import { setCode } from "./setcodes";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const NET = "The cards couldn't be looked up. Check your internet and try again.";

// A way to import (or to copy a shared deck), as a row
export function Way({ icon: Icon, title, text, ...props }) {
  return (
    <button type="button" className="flex w-full items-center gap-3 rounded-xl border bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50" {...props}>
      <Icon className={cn("size-6 shrink-0 text-primary", Icon === Loader2 && "animate-spin")} />
      <span className="min-w-0">
        <span className="block font-bold">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
    </button>
  );
}

// taken(name), collection, finder: { owned, onResetLink } for Find card, onCreate(name, format, cards)
export function NewDeck({ taken, collection, online, finder, onClose, onCreate }) {
  const [tab, setTab] = useState("empty");
  const [step, setStep] = useState("new"); // "new" | "scan" | "check"
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [got, setGot] = useState(null); // readImport's answer
  const file = useRef(null);
  const kept = useRef(null); // the last check, by what was read: Back, then the same list again finds it as you left it (V 1.14.17)
  // name: a file's, for a list (a link brings its own)
  const read = async (raw, name = "") => {
    setError("");
    try {
      const r = await readImport(raw);
      setGot({ name, key: String(raw).trim(), ...r });
      setStep("check");
      return "";
    } catch (e) {
      setError(e.message);
      return e.message;
    }
  };
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t.trim()) setText(t), setError("");
      else setError("There is nothing to paste. Copy a deck list first.");
    } catch {
      setError("Hold the box above and choose Paste.");
    }
  };
  const upload = async (f) => {
    if (!f) return;
    if (f.size > 200_000) return setError("That file is too big for a deck list.");
    read(await f.text().catch(() => ""), f.name.replace(/\.[^.]*$/, "").slice(0, 40)).then((m) => m && setError(/^Paste/.test(m) ? "That file is empty." : m));
  };
  if (step === "scan") return <ScanQR onText={read} onBack={() => (setError(""), setStep("new"))} onClose={onClose} />;
  if (step === "check") return <CheckList got={got} first={freeName(got.name || "", taken)} {...{ taken, collection, finder, onClose, onCreate }} kept={kept.current?.key === got.key ? kept.current : null} onBack={(left) => ((kept.current = left && { ...left, key: got.key }), setTab("import"), setStep("new"))} />;
  return (
    <NameDialog
      noun="deck"
      title="New deck"
      action="Create"
      placeholder="e.g. Dragapult ex"
      type="standard"
      Picker={FormatPicker}
      taken={taken}
      onClose={onClose}
      onSave={(name, format) => onCreate(name, format, [])}
      top={<TabBar label="New deck" tabs={[["empty", "Empty deck"], ["import", "Import"]]} value={tab} onChange={(t) => (setTab(t), setError(""))} />}
      body={
        tab === "import" && (
          <div className="grid gap-3" data-deck-import>
            <div className="grid gap-1.5">
              <div className="flex items-end justify-between gap-2">
                <label htmlFor="deck-list" className="text-xs font-semibold text-muted-foreground">Deck list or Dex-Binder link</label>
                <Button type="button" variant="ghost" size="sm" className="-my-1 h-9 px-2 font-bold text-primary hover:text-primary" onClick={paste}><ClipboardPaste /> Paste</Button>
              </div>
              <Textarea
                id="deck-list"
                rows={6}
                spellCheck={false}
                value={text}
                onChange={(e) => (setText(e.target.value), setError(""))}
                placeholder={"4 Dreepy TWM 128\n3 Drakloak TWM 129\n2 Dragapult ex TWM 130"}
                className="field-sizing-fixed resize-none bg-card text-base md:text-sm"
                aria-invalid={Boolean(error)}
              />
              {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
            </div>
            <Button type="button" className="h-11 font-bold" disabled={!online} onClick={() => read(text)}>Check the list</Button>
            <div className="grid gap-2">
              <Way icon={FileUp} title="Upload a file" text="A .txt deck list" disabled={!online} onClick={() => file.current.click()} />
              <Way icon={QrCode} title="Scan a QR code" text="With the camera, or from a picture" disabled={!online} onClick={() => (setError(""), setStep("scan"))} />
            </div>
            <input ref={file} type="file" accept=".txt,text/plain" className="hidden" data-deck-file onChange={(e) => (upload(e.target.files[0]), (e.target.value = ""))} />
            {!online && <p className="text-xs text-muted-foreground">Importing needs internet.</p>}
          </div>
        )
      }
    />
  );
}

// ---- The camera. onText(text) → "" when it was a deck, or what to say
function ScanQR({ onText, onBack, onClose }) {
  const video = useRef(null);
  const picture = useRef(null);
  const [note, setNote] = useState("");
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const tell = useRef(onText);
  tell.current = onText;
  useEffect(() => {
    let live = true;
    let stream = null;
    let timer = 0;
    let last = "";
    const look = async () => {
      if (!live) return;
      const v = video.current;
      if (v?.videoWidth && !document.hidden)
        try {
          const text = await readQR(squareOf(v));
          if (!live) return;
          if (text && text !== last) {
            last = text;
            const wrong = await tell.current(text);
            if (!live || !wrong) return;
            setNote(/^http/i.test(text) && !/binder/.test(wrong) ? "This QR code isn't a Dex-Binder deck." : wrong);
          }
        } catch {
          /* the next picture */
        }
      timer = setTimeout(look, 180);
    };
    (async () => {
      try {
        await readyQR();
      } catch {
        return live && setNote("The QR reader couldn't load. Check your internet and try again.");
      }
      if (!live) return;
      if (!navigator.mediaDevices?.getUserMedia) return setNote("This browser can't open the camera here. Use a saved picture.");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      } catch {
        return live && setNote("The camera isn't available or wasn't allowed. Use a saved picture.");
      }
      if (!live) return stream.getTracks().forEach((t) => t.stop());
      stream.getVideoTracks()[0]?.applyConstraints?.({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
      if (video.current) {
        video.current.srcObject = stream;
        video.current.play?.().catch(() => {});
      }
      setOn(true);
      look();
    })();
    return () => {
      live = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  const fromPicture = async (f) => {
    if (!f) return;
    setBusy(true);
    setNote("");
    try {
      const text = await readPicture(f);
      const wrong = text ? await onText(text) : "No QR code found in that picture.";
      if (wrong) setNote(text && /^http/i.test(text) && !/binder/.test(wrong) ? "This QR code isn't a Dex-Binder deck." : wrong);
    } catch {
      setNote("That picture couldn't be read.");
    }
    setBusy(false);
  };
  return (
    <Panel onClose={onClose} title="Scan a QR code" description="Point at the QR code of a shared deck." data="deck-scan" close bodyClassName="space-y-3" footer={<Button variant="secondary" className="h-11 w-full font-bold" onClick={onBack}>Back</Button>}>
      <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-xl bg-black">
        <video ref={video} muted playsInline className="size-full object-cover" aria-label="Camera" />
        <div className="pointer-events-none absolute inset-[12%] rounded-2xl border-4 border-gold/90" />
        {!on && !note && <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-white"><Loader2 className="size-5 animate-spin" /> Opening the camera…</p>}
      </div>
      <p className="min-h-5 text-center text-sm font-semibold" role="status" data-scan-note>{note}</p>
      <Way icon={busy ? Loader2 : ImageUp} title="Use a saved picture" text="Such as a screenshot of the QR code" disabled={busy} onClick={() => picture.current.click()} />
      <input ref={picture} type="file" accept="image/*" className="hidden" data-scan-picture onChange={(e) => (fromPicture(e.target.files[0]), (e.target.value = ""))} />
    </Panel>
  );
}

// ---- The check before it's made
const keyOf = (c) => `${c.lang}:${c.cardId}`;
function Row({ card, raw, open, onOpen, onVersion }) {
  const energy = isBasicEnergy(card) && energyType(card);
  return (
    <li className="py-2" data-import-card={card.cardId}>
      <button type="button" className="flex w-full items-center gap-3 rounded-md text-left" aria-expanded={open} onClick={onOpen}>
        <b className="w-6 shrink-0 text-center tabular-nums">{card.qty}</b>
        <span className="relative flex aspect-[63/88] w-9 shrink-0 items-center justify-center overflow-hidden rounded-sm border bg-muted">
          {card.img || !energy ? <CardImage src={card.img} plain /> : <EnergyIcon type={energy} className="size-6" label={false} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{card.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{setCode(card.lang, card.setId) || card.set} {card.number}</span>
        </span>
        <VersionBadge version={card.version} className="shrink-0" />
      </button>
      {open && <div className="pt-2 pl-9"><VersionChips card={raw} name={card.name} value={card.version} onChange={onVersion} /></div>}
    </li>
  );
}
function CheckList({ got, first, taken, collection, finder, kept, onBack, onClose, onCreate }) {
  const [deck, setDeck] = useState(kept?.deck || null); // a deck not saved yet
  const [missing, setMissing] = useState(kept?.missing || []);
  const [step, setStep] = useState([0, got.entries.length]);
  const [failed, setFailed] = useState(false);
  const [again, setAgain] = useState(0);
  const [name, setName] = useState(kept?.name ?? first);
  const [format, setFormat] = useState(kept?.format || got.format || "standard");
  const [leaving, setLeaving] = useState(false); // "Discard this import?"
  const [tried, setTried] = useState(false);
  const [open, setOpen] = useState(null);
  const [finding, setFinding] = useState(null); // the line Find card is open for
  const raws = useRef(kept?.raws || new Map());
  const nameBox = useRef(null);
  useEffect(() => {
    if (deck) return; // as it was left
    let live = true;
    setFailed(false);
    setStep([0, got.entries.length]);
    lookUp(got.entries, collection, (done, all) => live && setStep([done, all])).then(
      (r) => {
        if (!live) return;
        raws.current = new Map(r.cards.map((c) => [keyOf(c), c.raw]));
        setDeck({ ...newDeck(""), format: "free", cards: r.cards.map(({ raw: _, ...c }) => c) }); // free: nothing is left out here
        setMissing(r.missing);
      },
      () => live && setFailed(true)
    );
    return () => {
      live = false;
    };
  }, [again]); // eslint-disable-line react-hooks/exhaustive-deps
  const clean = name.trim();
  const error = !clean ? "Type a name." : clean.length > 40 ? "Keep it to 40 letters or fewer." : taken(clean) ? "You already have a deck with that name." : "";
  const n = deck ? total(deck) : 0;
  const all = n + missing.reduce((s, e) => s + e.qty, 0);
  const create = () => {
    setTried(true);
    if (error) return nameBox.current?.querySelector("input")?.focus();
    onCreate(clean, format, deck.cards);
  };
  // Find card's answer for a line that wasn't found: as many copies as the line says
  const replace = (details) => {
    const r = details.cardId && addToDeck(deck, { ...cardFromLabel(details), setCount: details.setCount }, finding.qty);
    if (!r) return { skip: "This card can't go in the deck." };
    setDeck(r.deck);
    setMissing((l) => l.filter((e) => e !== finding));
    setFinding(null);
    return { name: r.entry.name, version: r.entry.version, note: `${r.added} in the deck` };
  };
  // X, a swipe down, Back: asked first, once there is something to lose
  const leave = () => {
    if (!n) return onClose();
    setLeaving(true);
    // a swipe left the drawer where the finger let go: back up under the question
    for (const [el, css] of [[document.querySelector("[data-panel=deck-check][data-vaul-drawer]"), { transform: "translate3d(0, 0, 0)", transition: "transform .3s ease" }], [document.querySelector("[data-vaul-overlay]"), { opacity: "1" }]])
      if (el) Object.assign(el.style, css);
  };
  return (
    <Panel
      onClose={leave}
      title="Check the list"
      description={deck ? (missing.length ? `${n} of ${plural(all, "card")} found` : `${plural(n, "card")} found`) : "Looking up the cards"}
      data="deck-check"
      close
      bodyClassName="space-y-3"
      footer={
        <div className="grid w-full grid-cols-2 gap-2">
          <Button variant="secondary" className="h-11 font-bold" onClick={() => onBack(deck && { deck, missing, name, format, raws: raws.current })}>Back</Button>
          <Button className="h-11 font-bold" disabled={!n} onClick={create}>Create</Button>
        </div>
      }
    >
      {failed ? (
        <div className="space-y-2 py-10 text-center text-sm" role="alert">
          <p>{NET}</p>
          <Button variant="secondary" className="h-10 font-bold" onClick={() => setAgain((x) => x + 1)}>Try again</Button>
        </div>
      ) : !deck ? (
        <p className="flex items-center justify-center gap-2 py-14 text-sm text-muted-foreground" role="status"><Loader2 className="size-5 animate-spin" /> Looking up {step[0]} of {step[1]}…</p>
      ) : (
        <>
          <div ref={nameBox}><Field label="Deck name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dragapult ex" error={tried ? error : ""} /></div>
          <FormatPicker value={format} onChange={setFormat} />
          {missing.length > 0 && (
            <section className="rounded-xl border border-gold bg-gold/10 px-3 py-2" data-import-missing>
              <p className="text-sm font-bold">{plural(missing.length, "line")} not found</p>
              <ul className="divide-y divide-gold/40">
                {missing.map((e, i) => (
                  <li key={`${i}-${e.line}`} className="flex items-center gap-2 py-1.5">
                    <span className="min-w-0 flex-1 text-sm break-words">{e.line}</span>
                    <Button variant="secondary" size="sm" className="h-9 shrink-0 font-bold" onClick={() => setFinding(e)}><Search /> Find card</Button>
                  </li>
                ))}
              </ul>
              <p className="pt-1 text-xs text-muted-foreground">Not in the deck until you find {missing.length === 1 ? "it" : "them"}.</p>
            </section>
          )}
          {got.unread?.length > 0 && (
            <section className="rounded-xl border border-gold bg-gold/10 px-3 py-2" data-import-unread>
              <p className="text-sm font-bold">{plural(got.unread.length, "line")} couldn't be read</p>
              <ul className="list-disc pl-5 text-sm marker:text-muted-foreground">
                {got.unread.slice(0, 20).map((l, i) => <li key={i} className="break-words">{l}</li>)}
                {got.unread.length > 20 && <li>And {got.unread.length - 20} more</li>}
              </ul>
              <p className="pt-1 text-xs text-muted-foreground">Each line should look like “4 Dreepy TWM 128”.</p>
            </section>
          )}
          <p className="text-xs text-muted-foreground">{got.from === "link" ? "The name, format and versions come from the shared deck." : "A list doesn't say the versions."} Tap a card to change its version.</p>
          <ul className="divide-y" aria-label="Cards found">
            {deck.cards.map((c) => (
              <Row
                key={c.id}
                card={c}
                raw={raws.current.get(keyOf(c))}
                open={open === c.id && raws.current.has(keyOf(c))}
                onOpen={() => setOpen(open === c.id ? null : c.id)}
                onVersion={(v) => {
                  const r = setDeckVersion(deck, c.id, v);
                  setDeck(r.deck);
                  setOpen(r.id);
                }}
              />
            ))}
          </ul>
        </>
      )}
      {leaving && (
        <ConfirmDialog title="Discard this import?" action="Discard" cancel="Keep editing" onConfirm={onClose} onClose={() => setLeaving(false)}>The deck isn't saved yet.</ConfirmDialog>
      )}
      {finding && (
        <FindCard
          onResetLink={finder.onResetLink}
          owned={finder.owned}
          onClose={() => setFinding(null)}
          collect={{ add: replace, label: "Use this card", icon: <Layers />, text: finding.name, about: `Find the card for “${finding.line}”.` }}
        />
      )}
    </Panel>
  );
}
