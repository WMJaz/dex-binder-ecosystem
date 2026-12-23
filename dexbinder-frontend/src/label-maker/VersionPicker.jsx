import { useState } from "react";
import { Check, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { moneyOf, versionPrice } from "./MarketPrices";
import { formatMoney, useCurrency, useMoneyText } from "./rates";
import { EXTRAS, typedVersion, versionBadge, versionName, versionsOf } from "./versions";

// The version of a card on screen (VersionPicker.jsx): its badge, the chips to pick one when adding, and the full list (versions.js).

const TONES = {
  reverse: "bg-sky-100 text-sky-900 dark:bg-sky-900/60 dark:text-sky-100",
  holo: "bg-violet-100 text-violet-900 dark:bg-violet-900/60 dark:text-violet-100",
  stamp: "bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-100",
  prize: "bg-red-100 text-red-900 dark:bg-red-900/60 dark:text-red-100",
  plain: "bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-100",
  unset: "bg-muted text-muted-foreground",
};
export function VersionBadge({ version, className }) {
  const { text, tone } = versionBadge(version);
  return (
    <span title={versionName(version) || text} className={cn("inline-block max-w-full truncate rounded-full px-1.5 py-px text-[10px] leading-4 font-bold", TONES[tone], className)}>
      {text}
    </span>
  );
}

// The whole list: TCGdex's versions (with a price where a shop has one), the extra ones, your own words, and
// (for a card you have) "Version not set". onPick(key) with the key chosen; the window closes.
// A version's price at the right of its row: in the picked currency (rates.js), the shop's price small under it
function RowPrice({ price }) {
  const { convert, code } = useCurrency();
  if (!price) return <span className="shrink-0 text-xs font-semibold text-muted-foreground">No price</span>;
  const c = convert(price.value, price.unit);
  return (
    <span className="shrink-0 text-right text-xs font-bold tabular-nums">
      {c === null ? moneyOf(price) : formatMoney(c, code)}
      {c !== null && <span className="block font-semibold text-muted-foreground">{moneyOf(price)}</span>}
    </span>
  );
}

export function VersionPicker({ open, onOpenChange, card, name, value, onPick, allowUnset }) {
  const list = versionsOf(card);
  const [typing, setTyping] = useState(value?.startsWith("t:") ? value.slice(2) : "");
  const pick = (key) => {
    onPick(key);
    onOpenChange(false);
  };
  // Normal, Holo and Reverse holo are always offered: TCGdex's list misses some (a non-holo copy from a deck)
  const missing = ["normal", "holo", "reverse"].filter((k) => !list.some((v) => v.key === k));
  const row = (key, label, price, note) => (
    <button
      key={key || "unset"}
      type="button"
      aria-pressed={value === key}
      onClick={() => pick(key)}
      className={cn("flex min-h-11 w-full items-center gap-2.5 rounded-lg border bg-card px-3 py-2 text-left text-sm transition-colors hover:bg-muted", value === key && "border-primary ring-1 ring-primary")}
    >
      <VersionBadge version={key} className="shrink-0" />
      <span className="min-w-0 flex-1 break-words">
        {label}
        {note && <span className="block text-xs text-muted-foreground">{note}</span>}
      </span>
      {price !== undefined && <RowPrice price={price} />}
      {value === key && <Check className="size-4 shrink-0 text-primary" />}
    </button>
  );
  const own = typedVersion(typing);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] gap-3 overflow-y-auto sm:max-w-md">
        <DialogTitle>Which version?</DialogTitle>
        <DialogDescription>{name ? `${name}: ` : ""}every version has the same number and picture. Pick the one you have.</DialogDescription>
        {list.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-muted-foreground">From the card database (TCGdex)</p>
            {list.map((v) => row(v.key, v.name, versionPrice(card, v.key)))}
          </div>
        )}
        {missing.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-muted-foreground">{list.length ? "Also" : "Plain versions"}</p>
            {missing.map((k) => row(k, versionName(k), list.length ? null : undefined, list.length ? "Not in TCGdex's list for this card" : ""))}
          </div>
        )}
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-muted-foreground">Not listed? Pick or type it</p>
          <div className="flex flex-wrap gap-1.5">
            {EXTRAS.map(([id, label]) => {
              const key = `x:${id}`;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={value === key}
                  onClick={() => pick(key)}
                  className={cn("h-9 rounded-full border px-3 text-xs font-bold transition-colors", value === key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <form
            className="flex gap-2 pt-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (own) pick(own);
            }}
          >
            <div className="relative min-w-0 flex-1">
              <Pencil className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={typing} onChange={(e) => setTyping(e.target.value)} maxLength={50} placeholder="Type your own" aria-label="Type your own version" className="h-10 pl-9" />
            </div>
            <Button type="submit" className="h-10" disabled={!own}>
              Use
            </Button>
          </form>
        </div>
        {allowUnset && <div className="border-t pt-3">{row("", "Version not set")}</div>}
      </DialogContent>
    </Dialog>
  );
}

// When adding a card: its versions as chips, the most common one picked, and More… for the whole list.
// The price follows the chip.
export function VersionChips({ card, name, value, onChange }) {
  const [more, setMore] = useState(false);
  const moneyText = useMoneyText();
  const list = versionsOf(card);
  const shown = list.slice(0, 4);
  const other = value && !shown.some((v) => v.key === value); // picked from More…: shown as its own chip
  const price = versionPrice(card, value);
  const chip = (key, label) => (
    <button
      key={key}
      type="button"
      aria-pressed={value === key}
      onClick={() => onChange(key)}
      className={cn("h-9 max-w-full truncate rounded-full border px-3 text-xs font-bold transition-colors", value === key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}
    >
      {label}
    </button>
  );
  return (
    <div className="space-y-1.5" role="group" aria-label="Version">
      <p className="text-xs font-bold text-muted-foreground">Version</p>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((v) => chip(v.key, v.name))}
        {other && chip(value, versionName(value))}
        <button type="button" onClick={() => setMore(true)} className="h-9 rounded-full border border-dashed px-3 text-xs font-bold text-muted-foreground hover:bg-muted">
          More…
        </button>
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {!value ? "No version picked." : price ? `${versionName(value)}: ${moneyText(price.value, price.unit)} on ${price.site}` : `${versionName(value)}: no shop price for this version yet.`}
      </p>
      <VersionPicker open={more} onOpenChange={setMore} card={card} name={name} value={value} onPick={onChange} />
    </div>
  );
}
