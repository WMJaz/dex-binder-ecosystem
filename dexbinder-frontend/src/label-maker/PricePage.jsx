import { useId, useState } from "react";
import { Eraser, ExternalLink, Info, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { ConfirmDialog } from "./Collection";
import { HoldButton } from "./HoldButton";
import { SaveButton } from "./SaveButton";
import { FramePage } from "./FramePage";
import { TabBar } from "./TabBar";
import { notify } from "./notify";
import { formatMoney, useCurrency } from "./rates";
import { usePricePages } from "./pricepages";
import { GRADES, clearPrices, gradeName, putPrices, setPrices, usePcPrices } from "./pcprices";

// The typed prices of the PriceCharting and Collectr tabs (V 1.12.5; Collectr's since V 1.13.0): the prices you read on the
// site (pcprices.js), then the card's address there and a Go to button (the browser). Shown when the site's page is turned
// off in Settings. The same panel is in Find card, the card window and Price Compare. name / sub: the card's name and its
// set, number and version; noteKey: pcprices.js's priceKey. shared (V 1.12.6): someone else's shared binder: { prices, by }
// — their prices, read-only (none: no section).
// The card's PriceCharting link (V 1.12.6): the same box as Wrong card? Fix it's (FixLink in Collection.jsx). modified:
// a page fixed by hand (✎ Modified, amber edge), else Default; tag={false}: no tag (someone else's shared binder).
// extra: under the address (Fix it: the default page, Use default page).
export function LinkBox({ url, modified, tag = true, extra, fix, site = "PriceCharting", className }) {
  return (
    <div className={cn("rounded-lg border bg-muted/60 px-3 py-2 transition-colors duration-300", modified && "border-amber-600/50", className)} data-fix-now={fix ? (modified ? "modified" : "default") : undefined} data-pc-link={modified ? "modified" : "default"} data-pc-address={fix ? undefined : true}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">Link to {site}</span>
        {tag && (
          <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold transition-colors duration-300", modified ? "bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200" : "bg-muted text-muted-foreground")}>
            {modified ? "✎ Modified" : "Default"}
          </span>
        )}
      </div>
      <p className="mt-1 font-mono text-[11px] leading-snug break-all" data-pc-url>{shortAddress(url)}</p>
      {extra}
    </div>
  );
}

export function PricePanel({ url, name, sub, noteKey, shared, modified, className, site = "PriceCharting" }) {
  const prices = shared ? shared.prices : null;
  const showPrices = shared ? Boolean(prices && Object.keys(prices).length) : Boolean(noteKey);
  return (
    <div className={cn("space-y-3", className)} data-pc-panel>
      <div className="space-y-3 rounded-xl border bg-card p-4">
        {(name || sub) && (
          <div className="min-w-0">
            {name && <p className="text-base font-extrabold break-words">{name}</p>}
            {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
          </div>
        )}
        {showPrices && (shared ? <SharedPrices prices={prices} by={shared.by} site={site} /> : <NotedPrices key={noteKey} noteKey={noteKey} site={site} />)}
        <div className={cn("space-y-3", showPrices && "border-t pt-4")}>
          <LinkBox url={url} modified={!shared && modified} tag={!shared} site={site} />
          <Button asChild variant="outline" className="h-11 w-full font-bold hover:bg-muted hover:text-foreground">
            <a href={url} target="_blank" rel="noreferrer" data-pc-go>
              Go to {site} <ExternalLink />
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}

// The PriceCharting tab's middle (V 1.13.0): with Settings › Show PriceCharting's page on, the card's page in a frame, as
// before V 1.12.5 (the site may refuse: the browser then says so in the frame); off, or without internet, the panel
// (children). The page loads the first time the tab is on screen (active) and stays loaded.
export function ChartingPage({ url, online = true, active = true, own, children }) {
  const { pc } = usePricePages();
  const [seen, setSeen] = useState(Boolean(active));
  if (active && !seen) setSeen(true);
  if (!pc || !online || own) return <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">{children}</div>;
  return (
    <div className="relative min-h-40 flex-1 bg-white" data-pc-frame>
      {seen && (
        <div className="absolute inset-0">
          <FramePage key={url} url={url} title="PriceCharting page of the card" />
        </div>
      )}
    </div>
  );
}

// Someone else's shared binder, with the site's page showing: a small switch to the prices its owner noted, and back
// (a visitor has no Settings). Shown only when there are any.
export function OwnPricesButton({ by, own, onChange }) {
  return (
    <button type="button" onClick={() => onChange(!own)} className="py-2 text-left text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" data-own-prices={own ? "on" : "off"}>
      {own ? "Show the page" : `See ${by ? `${by}'s` : "their"} prices`}
    </button>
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
const isPrice = (v) => Number.isFinite(v) && v > 0 && v < 1e9;
const badText = (t) => String(t || "").trim() !== "" && !isPrice(readDollars(t));
const noted = (at) => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: new Date(at).getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
const noteText = (site) => `For easy reference only. Type the prices you see on ${site}.`;

function Note({ children }) {
  return (
    <p className="flex gap-2 rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-100" data-pc-note>
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

// The saved prices, Ungraded first, then PSA 10 down to 1: in the currency picked in the side menu, big, with the
// dollars small under it (Default or US dollar: the dollars, big)
function PriceRows({ prices }) {
  const { convert, code } = useCurrency();
  const list = GRADES.filter(([g]) => prices[g]);
  return (
    <ul className="divide-y">
      {list.map(([g, label]) => {
        const p = prices[g];
        const c = code && code !== "USD" ? convert(p.usd, "USD") : null;
        return (
          <li key={g} className="flex min-h-12 items-center gap-3 py-2" data-pc-price={g}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{label}</span>
              <span className="block text-xs text-muted-foreground">Noted {noted(p.at)}</span>
            </span>
            <span className="text-right tabular-nums">
              {c !== null ? (
                <>
                  <span className="block text-base font-extrabold text-primary" data-pc-main>{formatMoney(c, code)}</span>
                  <span className="block text-xs text-muted-foreground">{formatMoney(p.usd, "USD")}</span>
                </>
              ) : (
                <span className="block text-base font-extrabold" data-pc-main>{formatMoney(p.usd, "USD")}</span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// Someone else's shared binder: the prices its owner noted, read-only
function SharedPrices({ prices, by, site }) {
  const who = by || "The trainer";
  return (
    <section className="space-y-2" aria-label={`${by ? `${by}'s` : "Their"} ${site} prices`} data-pc-prices data-pc-shared>
      <h3 className="text-xs font-bold text-muted-foreground">{by ? `${by}'s` : "Their"} {site} prices</h3>
      <Note>Prices {who} noted from {site}, for easy reference only. Check {site} for the latest.</Note>
      <PriceRows prices={prices} />
    </section>
  );
}

// Your prices. Manage prices (V 1.12.6) edits every grade at once: a tab per grade (its price on the tab), a dollar
// box with an icon-only Clear beside it (tap: asks; hold: clears), Cancel | Save (the check draws itself), and Clear
// all prices (tap: asks; hold: clears at once; Undo). Clearing one grade takes effect on Save.
function NotedPrices({ noteKey, site }) {
  const boxId = useId(); // both sites' panels can be on the page at once
  const prices = usePcPrices(noteKey);
  const { convert, code, rate } = useCurrency();
  const [draft, setDraft] = useState(null); // { grade: typed text } while managing
  const [grade, setGrade] = useState("raw");
  const [saving, setSaving] = useState(false);
  const [ask, setAsk] = useState(null); // "one" | "all"
  const has = Object.keys(prices).length > 0;
  const open = () => {
    setDraft(Object.fromEntries(GRADES.map(([g]) => [g, prices[g] ? String(prices[g].usd) : ""])));
    setGrade("raw");
    setSaving(false);
  };
  const close = () => (setDraft(null), setSaving(false));
  const clearAll = () => {
    setAsk(null);
    const gone = clearPrices(noteKey);
    close();
    if (gone) notify({ text: "All prices cleared", kind: "undo", label: "Undo", run: () => putPrices(noteKey, gone) });
  };

  if (!draft)
    return (
      <section className="space-y-2" aria-label={`Your ${site} prices`} data-pc-prices>
        <h3 className="text-xs font-bold text-muted-foreground">Your {site} prices</h3>
        {has ? (
          <>
            <Note>{noteText(site)}</Note>
            <PriceRows prices={prices} />
          </>
        ) : (
          <p className="py-1 text-sm text-muted-foreground">None yet. Read them on {site}, then add them here.</p>
        )}
        <Button variant="outline" className="h-10 w-full border-dashed font-bold text-muted-foreground hover:bg-muted hover:text-foreground" onClick={open} data-pc-manage>
          <Pencil /> Manage prices
        </Button>
      </section>
    );

  const typed = draft[grade] || "";
  const bad = badText(typed);
  const anyBad = Object.values(draft).some(badText);
  const value = readDollars(typed);
  const converted = !bad && isPrice(value) && code && code !== "USD" ? convert(value, "USD") : null;
  const values = Object.fromEntries(Object.entries(draft).flatMap(([g, t]) => (isPrice(readDollars(t)) ? [[g, Math.round(readDollars(t) * 100) / 100]] : [])));
  const changed = JSON.stringify(values) !== JSON.stringify(Object.fromEntries(Object.entries(prices).map(([g, p]) => [g, p.usd])));
  const save = () => {
    if (anyBad || !changed || saving) return;
    setSaving(true);
    setTimeout(() => {
      setPrices(noteKey, values);
      close();
    }, 900); // the check draws itself first
  };
  const tabs = GRADES.map(([g, label]) => {
    const v = readDollars(draft[g]);
    return [
      g,
      <span key={g} className="flex flex-col items-center leading-tight" aria-label={isPrice(v) ? `${label}: ${formatMoney(v, "USD")}` : `${label}: no price`}>
        <span>{label}</span>
        {isPrice(v) && <span className="text-[11px] font-semibold opacity-80 tabular-nums" data-pc-tabprice>{formatMoney(v, "USD")}</span>}
      </span>,
    ];
  });
  return (
    <section className="space-y-3" aria-label="Manage prices" data-pc-form>
      <h3 className="text-xs font-bold text-muted-foreground">Manage prices</h3>
      <Note>{noteText(site)}</Note>
      <TabBar label="Grade" tabs={tabs} value={grade} onChange={setGrade} scroll triggerClassName="h-auto min-h-9 py-1" />
      <div className="space-y-1.5">
        <label htmlFor={boxId} className="block text-xs font-bold text-muted-foreground">
          {gradeName(grade)} price on {site} (US dollars)
        </label>
        <div className="flex gap-2">
          <span className="relative block flex-1">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base font-bold text-muted-foreground" aria-hidden="true">$</span>
            <input
              id={boxId}
              key={grade}
              autoFocus
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              value={typed}
              aria-invalid={bad || undefined}
              onChange={(e) => setDraft({ ...draft, [grade]: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && save()}
              placeholder="0.00"
              aria-label={`${gradeName(grade)} price in US dollars`}
              className="h-11 w-full rounded-md border bg-background pr-3 pl-7 text-base font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
            />
          </span>
          <HoldButton
            variant="outline"
            size="icon"
            className="size-11 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive disabled:text-muted-foreground"
            disabled={!typed.trim()}
            aria-label={`Clear the ${gradeName(grade)} price`}
            title={`Clear the ${gradeName(grade)} price`}
            onTap={() => setAsk("one")}
            onHold={() => setDraft({ ...draft, [grade]: "" })}
            data-pc-clear
          >
            <Eraser />
          </HoldButton>
        </div>
        {bad ? (
          <p className="text-xs text-destructive">Type a price, like 4.86.</p>
        ) : (
          code && code !== "USD" && (
            <p className="text-xs text-muted-foreground" aria-live="polite" data-pc-conv>
              {converted !== null && (
                <>
                  = <b className="text-sm font-extrabold text-primary">{formatMoney(converted, code)}</b> ·{" "}
                </>
              )}
              {rate("USD")}
            </p>
          )
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11 hover:bg-muted hover:text-foreground" onClick={close} disabled={saving}>
          Cancel
        </Button>
        <SaveButton mode={saving ? "done" : changed ? "save" : "idle"} bad={anyBad} label="Save" savedLabel=" " className="h-11" onClick={save} />
      </div>
      <HoldButton
        variant="outline"
        className="h-11 w-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive disabled:border-border disabled:text-muted-foreground disabled:opacity-60 dark:border-destructive/50"
        disabled={!has || saving}
        holdText="Keep holding to clear…"
        doneText="Cleared"
        onTap={() => setAsk("all")}
        onHold={clearAll}
        data-pc-clearall
      >
        <Eraser /> Clear all prices
      </HoldButton>
      {ask === "one" && (
        <ConfirmDialog holdTip icon={<Eraser />} title={`Clear the ${gradeName(grade)} price?`} action="Clear" onClose={() => setAsk(null)} onConfirm={() => (setAsk(null), setDraft({ ...draft, [grade]: "" }))}>
          It's taken out when you tap Save. Cancel keeps it.
        </ConfirmDialog>
      )}
      {ask === "all" && (
        <ConfirmDialog holdTip icon={<Eraser />} title="Clear all prices for this card?" action="Clear all" onClose={() => setAsk(null)} onConfirm={clearAll}>
          Every grade's price for this card and version is removed. You can undo it for a few seconds.
        </ConfirmDialog>
      )}
    </section>
  );
}
