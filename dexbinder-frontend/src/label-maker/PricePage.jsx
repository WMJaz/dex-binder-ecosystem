import { useState } from "react";
import { Construction, ExternalLink, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { Chip } from "./Chip";
import { notify } from "./notify";
import { formatMoney, useCurrency } from "./rates";
import { GRADES, forgetPrice, gradeName, notePrice, putPrice, usePcPrices } from "./pcprices";

// The PriceCharting tab (V 1.12.5). PriceCharting's pages no longer open inside other apps (the site refuses to be
// shown in a frame), so the tab shows the card and the address its label's QR code and the buttons open, a Go to
// PriceCharting button (the browser), and "Your PriceCharting prices": the prices you read there, by grade, in US
// dollars and in the currency picked in the side menu (pcprices.js). The same panel is in Find card, the card window
// and Price Compare. name / sub: the card's name and its set, number and version; noteKey: pcprices.js's priceKey.
export function PricePanel({ url, name, sub, noteKey, className }) {
  return (
    <div className={cn("space-y-3", className)} data-pc-panel>
      <div className="space-y-3 rounded-xl border bg-card p-4">
        <div className="min-w-0">
          {name && <p className="text-base font-extrabold break-words">{name}</p>}
          {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
        </div>
        <p className="rounded-lg bg-muted px-3 py-2 font-mono text-xs break-all text-muted-foreground" data-pc-address>
          {shortAddress(url)}
        </p>
        <Button asChild variant="outline" className="h-11 w-full font-bold hover:bg-muted hover:text-foreground">
          <a href={url} target="_blank" rel="noreferrer" data-pc-go>
            Go to PriceCharting <ExternalLink />
          </a>
        </Button>
        {noteKey && <NotedPrices noteKey={noteKey} />}
      </div>
    </div>
  );
}

// "https://www.pricecharting.com/game/pokemon-destined-rivals/team-rocket's-raticate-148" → without https://www.
export function shortAddress(url) {
  let s = String(url || "").replace(/^https?:\/\/(www\.)?/i, "");
  try {
    s = decodeURI(s);
  } catch {
    /* kept as it is */
  }
  return s;
}

// "1,208.16", "$208.16", "208,16"? → 208.16 (a comma before exactly two last digits is a decimal comma)
const readDollars = (t) => {
  let s = String(t).replace(/[\s$]/g, "");
  s = /,\d{2}$/.test(s) && !s.includes(".") ? s.replace(",", ".") : s.replace(/,/g, "");
  return /^\d*\.?\d+$/.test(s) ? Number(s) : NaN;
};
const noted = (at) => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: new Date(at).getFullYear() === new Date().getFullYear() ? undefined : "numeric" });

// The prices you noted for this card and version, Ungraded first, then PSA 10 down to 1. Tap one to change or remove
// it; + Add price picks a grade (Ungraded first) and takes its dollar price. One price per grade: a grade noted again
// replaces the old price.
function NotedPrices({ noteKey }) {
  const prices = usePcPrices(noteKey);
  const { convert, code, rate } = useCurrency();
  const [form, setForm] = useState(null); // { grade, typed, editing }
  const list = GRADES.filter(([g]) => prices[g]);
  const open = (grade, editing = false) => setForm({ grade, typed: prices[grade] ? String(prices[grade].usd) : "", editing });
  const value = form ? readDollars(form.typed) : NaN;
  const ok = Number.isFinite(value) && value > 0 && value < 1e9;
  const converted = ok ? convert(value, "USD") : null;
  const save = () => {
    if (!ok) return;
    notePrice(noteKey, form.grade, value);
    setForm(null);
  };
  const remove = () => {
    const grade = form.grade;
    const gone = forgetPrice(noteKey, grade);
    setForm(null);
    if (gone) notify({ text: `${gradeName(grade)} price removed`, kind: "undo", label: "Undo", run: () => putPrice(noteKey, grade, gone) });
  };
  return (
    <section className="space-y-1 border-t pt-3" aria-label="Your PriceCharting prices" data-pc-prices>
      <h3 className="text-xs font-bold text-muted-foreground">Your PriceCharting prices</h3>
      {form ? (
        <div className="space-y-3 pt-1" data-pc-form>
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-muted-foreground">Grade</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Grade">
              {GRADES.map(([g, label]) => (
                <Chip
                  key={g}
                  on={form.grade === g}
                  disabled={form.editing && form.grade !== g}
                  onClick={() => setForm({ ...form, grade: g, typed: form.editing ? form.typed : prices[g] ? String(prices[g].usd) : form.typed })}
                  className="h-8 px-2.5 text-xs font-bold"
                >
                  {label}
                </Chip>
              ))}
            </div>
            {!form.editing && prices[form.grade] && <p className="text-xs text-muted-foreground">Replaces the {gradeName(form.grade)} price you noted on {noted(prices[form.grade].at)}.</p>}
          </div>
          <label className="block space-y-1.5">
            <span className="block text-xs font-bold text-muted-foreground">Price on PriceCharting (US dollars)</span>
            <span className="relative block">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base font-bold text-muted-foreground" aria-hidden="true">$</span>
              <input
                autoFocus
                inputMode="decimal"
                autoComplete="off"
                enterKeyHint="done"
                value={form.typed}
                onChange={(e) => setForm({ ...form, typed: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && save()}
                placeholder="4.86"
                aria-label="Price in US dollars"
                className="h-11 w-full rounded-md border bg-background pr-3 pl-7 text-base font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </span>
            {code && code !== "USD" && (
              <span className="block text-xs text-muted-foreground" aria-live="polite">
                {converted !== null ? `= ${formatMoney(converted, code)} · ` : ""}
                {rate("USD")}
              </span>
            )}
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-11 hover:bg-muted hover:text-foreground" onClick={() => setForm(null)}>
              Cancel
            </Button>
            <Button className="h-11 font-bold" disabled={!ok} onClick={save}>
              Save
            </Button>
          </div>
          {form.editing && (
            <Button variant="ghost" className="h-10 w-full text-destructive hover:text-destructive" onClick={remove}>
              Remove this price
            </Button>
          )}
        </div>
      ) : (
        <>
          {list.length ? (
            <ul className="divide-y">
              {list.map(([g, label]) => {
                const p = prices[g];
                const c = code && code !== "USD" ? convert(p.usd, "USD") : null;
                return (
                  <li key={g}>
                    <button type="button" onClick={() => open(g, true)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left" aria-label={`${label}: ${formatMoney(p.usd, "USD")}. Change or remove`} data-pc-price={g}>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold">{label}</span>
                        <span className="block text-xs text-muted-foreground">Noted {noted(p.at)}</span>
                      </span>
                      <span className="text-right tabular-nums">
                        <span className="block text-sm font-extrabold">{formatMoney(p.usd, "USD")}</span>
                        {c !== null && <span className="block text-xs text-muted-foreground">{formatMoney(c, code)}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-1 text-sm text-muted-foreground">None yet. Read them on PriceCharting, then add them here.</p>
          )}
          <Button variant="outline" className="h-10 w-full border-dashed font-bold text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => open("raw")}>
            <Plus /> Add price
          </Button>
        </>
      )}
    </section>
  );
}

// The tab after PriceCharting: a place kept for graded prices, PSA charts and population (source not chosen yet)
export function UnderConstruction() {
  return (
    <div className="m-auto flex max-w-xs flex-col items-center gap-2 p-6 text-center" data-under-construction>
      <Construction className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="text-base font-extrabold">Under construction</p>
      <p className="text-sm text-muted-foreground">Graded prices, PSA charts and population are coming here.</p>
    </div>
  );
}
