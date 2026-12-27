// For Sale binders: the type picker (new binder, Edit binder), the price box in the card window, and Set prices
// (every card of the binder in one list). Prices belong to one binder only (collection.js).
import { PreviewBehind } from "./BlurPreview";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { CURRENCIES, formatPrice, parsePrice } from "./collection";
import { loadPricing, versionPricing } from "./MarketPrices";
import { formatMoney, useCurrency } from "./rates";

export const isSale = (b) => b?.type === "sale";
export const TYPES = [
  ["collection", "Collection", "Cards you keep", BookOpen],
  ["sale", "For Sale", "Set a price on each card, just for this binder", Tag],
];

// The binder's total (each priced card once) and how many cards have no price yet
export function saleTotals(binder, cardIds) {
  const priced = cardIds.filter((id) => typeof binder.prices?.[id] === "number");
  const sum = priced.reduce((n, id) => n + binder.prices[id], 0);
  return { total: formatPrice(Math.round(sum * 100) / 100, binder.currency), priced: priced.length, unpriced: cardIds.length - priced.length };
}

export function TypePicker({ value, onChange }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1.5 text-sm font-semibold">Type</legend>
      {TYPES.map(([v, name, hint, Icon]) => (
        <label
          key={v}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
            value === v ? "border-primary bg-primary/5" : "hover:bg-muted"
          )}
        >
          <input type="radio" name="binder-type" value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", v === "sale" ? "bg-gold text-[#3a2a00]" : "bg-primary/10 text-primary")}>
            <Icon className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block font-bold">{name}</span>
            <span className="block text-xs text-muted-foreground">{hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

// The card's market prices: "TCGplayer $41.20 · Cardmarket €38.50"; with a currency picked in the side menu
// (rates.js) "TCGplayer ₱2,646 · Cardmarket ₱2,640", and the shops' own prices for the small line under it.
// The binder's own prices are never converted: they are in the currency the seller chose.
const num = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
function marketParts({ tcgplayer, cardmarket }) {
  const tp = tcgplayer?.variants.find((v) => num(v.market)) || tcgplayer?.variants.find((v) => num(v.mid));
  const cm = cardmarket && [cardmarket.normal?.trend, cardmarket.holo?.trend, cardmarket.normal?.avg30].find(num);
  return [tp && { site: "TCGplayer", value: tp.market ?? tp.mid, unit: tcgplayer.unit }, cm && { site: "Cardmarket", value: cm, unit: cardmarket.unit }].filter(Boolean);
}
// The market line for a card: asked only when wanted (on screen) and online; the answer is shared with the price tabs.
// { text, shops }: shops is the shops' own prices when text is converted, else "".
export function useMarket(card, wanted) {
  const [got, setGot] = useState(null); // { parts } | { none: text }
  const { convert, code } = useCurrency();
  useEffect(() => {
    if (!wanted || !card.cardId || !navigator.onLine) return;
    let live = true;
    loadPricing(card.cardId, card.lang)
      .then((p) => {
        if (!live) return;
        // a card with a version: that version's prices (versions.js); none when the shops have none for it
        const own = card.version ? versionPricing(p.card, card.version) : p;
        const parts = own ? marketParts(own) : [];
        setGot(parts.length ? { parts } : { none: card.version ? "No market price for this version yet" : "No market price yet" });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [wanted, card.cardId, card.lang, card.version]);
  if (!got) return { text: "", shops: "" };
  if (got.none) return { text: got.none, shops: "" };
  const shops = got.parts.map((m) => `${m.site} ${formatMoney(m.value, m.unit)}`).join(" · ");
  const conv = got.parts.map((m) => ({ ...m, c: convert(m.value, m.unit) }));
  if (conv.every((m) => m.c === null)) return { text: shops, shops: "" };
  return {
    text: conv.map((m) => `${m.site} ${m.c === null ? formatMoney(m.value, m.unit) : formatMoney(m.c, code)}`).join(" · "),
    shops: got.parts.map((m) => formatMoney(m.value, m.unit)).join(" · "),
  };
}

function CurrencySelect({ value, onChange, className }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Currency"
      className={cn("h-11 rounded-md border bg-card px-2 text-base font-bold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", className)}
    >
      {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
    </select>
  );
}

// The save button of the price boxes (V 1.11.8). mode: "save" (changes to save: red, says label), "idle" (nothing
// changed: greyed out; a check when a price is already saved, else the label), "done" (just saved: green, a check
// draws itself in the same spot). It keeps its width in every mode, so nothing moves.
function SaveButton({ mode, label, savedLabel = "Saved", hasSaved, bad, className, onClick, type = "button" }) {
  const done = mode === "done";
  const idle = mode === "idle";
  const showCheck = done || (idle && hasSaved);
  return (
    <Button
      type={done || idle ? "button" : type}
      disabled={idle || (mode === "save" && bad)}
      aria-disabled={done || undefined}
      aria-label={showCheck && !savedLabel.trim() ? "Saved" : undefined}
      onClick={done ? undefined : onClick}
      data-save-mode={mode}
      className={cn("font-bold transition-colors duration-200", idle && "disabled:opacity-100 bg-muted text-muted-foreground", done && "bg-emerald-600 text-white hover:bg-emerald-600 dark:bg-emerald-500", className)}
    >
      {done ? (
        <svg className="save-check size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M7.5 12.5l3 3 6-6.5" />
        </svg>
      ) : showCheck ? (
        <Check className="size-5" strokeWidth={2.5} aria-hidden="true" />
      ) : null}
      {(done || showCheck) ? savedLabel.trim() && <span>{savedLabel}</span> : label}
    </Button>
  );
}

// Plays the "done" mode for a moment after a save
function useJustSaved(ms = 1600) {
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(0), ms);
    return () => clearTimeout(t);
  }, [done, ms]);
  return [done > 0, () => setDone((n) => n + 1), () => setDone(0)];
}

// In the card window, when it was opened from a For Sale binder
// locked: the binder is locked: the price is shown, not edited
export function PriceBox({ card, binder, locked, onPrice, onCurrency }) {
  const saved = binder.prices?.[card.id];
  const [typed, setTyped] = useState(typeof saved === "number" ? String(saved) : "");
  const [note, setNote] = useState("");
  const [justSaved, playSaved, stopSaved] = useJustSaved();
  const market = useMarket(card, true);
  const value = parsePrice(typed);
  const bad = Number.isNaN(value);
  const savedValue = typeof saved === "number" ? saved : null;
  const changed = bad || value !== savedValue;
  if (locked) {
    return (
      <div className="flex items-baseline justify-between gap-3 rounded-xl border-2 border-gold/70 bg-gold/10 p-3">
        <span className="text-sm font-bold">{binder.shared ? "Price" : `Price in “${binder.name}”`}</span>
        <span className="text-lg font-extrabold tabular-nums">{typeof saved === "number" ? formatPrice(saved, binder.currency) : "No price"}</span>
      </div>
    );
  }
  const save = (e) => {
    e.preventDefault();
    if (bad || !changed) return;
    onPrice(value);
    setNote(value === null ? "Price cleared." : `Saved: ${formatPrice(value, binder.currency)}`);
    playSaved();
  };
  return (
    <form onSubmit={save} className="space-y-2 rounded-xl border-2 border-gold/70 bg-gold/10 p-3">
      <label htmlFor="sale-price" className="block text-sm font-bold">
        Price in “{binder.name}”
      </label>
      <div className="flex gap-2">
        <CurrencySelect value={binder.currency} onChange={onCurrency} />
        <Input
          id="sale-price"
          inputMode="decimal"
          autoComplete="off"
          className="h-11 flex-1 text-base"
          placeholder="No price yet"
          value={typed}
          aria-invalid={bad}
          onChange={(e) => (setTyped(e.target.value), setNote(""), stopSaved())}
        />
        <SaveButton
          type="submit"
          mode={justSaved ? "done" : changed ? "save" : "idle"}
          label={changed && value === null ? "Remove" : "Save"}
          savedLabel=" "
          hasSaved={savedValue !== null}
          bad={bad}
          className="h-11 w-[5.5rem] shrink-0"
        />
      </div>
      {bad ? (
        <p className="text-xs text-destructive" role="alert">Use numbers only, like 450 or 12.50.</p>
      ) : (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {note || (market.text ? `Market: ${market.text}` : card.cardId ? "Only for this binder. Other binders don't show it." : "")}
          {!note && market.shops && <span className="block tabular-nums">{market.shops}</span>}
        </p>
      )}
      {typeof saved === "number" && !note && (
        <button type="button" className="text-xs font-semibold text-destructive hover:underline" onClick={() => (setTyped(""), onPrice(null), setNote("Price cleared."), playSaved())}>
          Clear the price
        </button>
      )}
    </form>
  );
}

// One row of Set prices. Its market line is asked once the row comes on screen.
function PriceRow({ card, typed, bad, currency, onType }) {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver((seen) => seen.some((x) => x.isIntersecting) && setNear(true), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  const market = useMarket(card, near);
  return (
    <li ref={ref} className="flex items-center gap-3 border-b py-2 last:border-b-0">
      <span className="block aspect-[63/88] w-10 shrink-0 overflow-hidden rounded border bg-muted">
        {card.img && <PreviewBehind src={card.img} className="size-full object-cover" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{card.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{market.text ? `Market: ${market.text}` : [card.number && `#${card.number}`, card.set].filter(Boolean).join(" · ")}</span>
        {market.shops && <span className="block truncate text-[11px] text-muted-foreground tabular-nums">{market.shops}</span>}
      </span>
      <span className="relative w-28 shrink-0">
        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm font-bold text-muted-foreground">{currency}</span>
        <Input
          inputMode="decimal"
          autoComplete="off"
          className={cn("h-10 pl-7 text-base", bad && "border-destructive")}
          placeholder="—"
          value={typed}
          aria-invalid={bad}
          aria-label={`Price of ${card.name}`}
          onChange={(e) => onType(e.target.value)}
        />
      </span>
    </li>
  );
}

// Every card of the binder with a price box. Done saves them all; prices that aren't numbers are pointed out.
export function SetPrices({ binder, cards, onSave, onCurrency, onClose }) {
  const [typed, setTyped] = useState(() => Object.fromEntries(cards.map((c) => [c.id, typeof binder.prices?.[c.id] === "number" ? String(binder.prices[c.id]) : ""])));
  const [tried, setTried] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const values = Object.fromEntries(cards.map((c) => [c.id, parsePrice(typed[c.id])]));
  const bad = cards.filter((c) => Number.isNaN(values[c.id]));
  const priced = cards.filter((c) => typeof values[c.id] === "number" && !Number.isNaN(values[c.id])).length;
  const savedOf = (c) => (typeof binder.prices?.[c.id] === "number" ? binder.prices[c.id] : null);
  const changed = cards.some((c) => values[c.id] !== savedOf(c));
  const anySaved = cards.some((c) => savedOf(c) !== null);
  // after saving, the check draws itself, then the list closes
  useEffect(() => {
    if (!justSaved) return;
    const t = setTimeout(onClose, 900);
    return () => clearTimeout(t);
  }, [justSaved, onClose]);
  const done = () => {
    setTried(true);
    if (bad.length || !changed) return;
    onSave(values);
    setJustSaved(true);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="inset-0 m-auto flex h-dvh max-h-dvh w-full max-w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:h-[88vh] sm:max-w-2xl sm:rounded-xl"
      >
        <div className="shrink-0 space-y-2 border-b p-3">
          <DialogTitle className="truncate pr-10 text-base font-extrabold">Set prices: “{binder.name}”</DialogTitle>
          <DialogDescription className="text-xs">These prices are only for this binder. Leave a box empty for no price.</DialogDescription>
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm font-semibold">
              Currency <CurrencySelect value={binder.currency} onChange={onCurrency} className="h-9" />
            </label>
            <span className="text-xs font-semibold text-muted-foreground" aria-live="polite">{priced} of {cards.length} priced</span>
          </div>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto px-3">
          {cards.map((c) => (
            <PriceRow key={c.id} card={c} typed={typed[c.id]} bad={Number.isNaN(values[c.id])} currency={binder.currency} onType={(v) => setTyped((t) => ({ ...t, [c.id]: v }))} />
          ))}
        </ul>
        <div className="shrink-0 space-y-2 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          {tried && bad.length > 0 && (
            <p className="text-sm text-destructive" role="alert">
              {bad.length === 1 ? `${bad[0].name}'s price isn't a number.` : `${bad.length} prices aren't numbers.`} Use numbers only, like 450 or 12.50.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-12" onClick={onClose}>{changed && !justSaved ? "Cancel" : "Close"}</Button>
            <SaveButton mode={justSaved ? "done" : changed ? "save" : "idle"} label="Save prices" hasSaved={anySaved} className="h-12" onClick={done} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
