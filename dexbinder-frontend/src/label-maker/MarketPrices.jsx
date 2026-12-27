import { useState } from "react";
import { ExternalLink, RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { TabLoading } from "./LoadingScreen";
import { rarityName } from "./cards";
import { getCard, useCard } from "./cardstore";
import { variantKey, variantOf, versionName, versionType, versionsOf } from "./versions";
import { formatMoney, rateDay, SITE_UNIT, useCurrency } from "./rates";

// TCGplayer and Cardmarket prices of a card, drawn by the app.
// Neither site lets other apps show its pages inside them (they send "frame-ancestors 'self'" / "X-Frame-Options:
// SAMEORIGIN"), so the prices come from TCGdex (free, no key), which copies both sites' prices daily or hourly.
// "Open in browser" (in the footer, like the PriceCharting tab) opens the site itself in a new tab.


const isNum = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
const NAMES = { normal: "Normal", holofoil: "Holofoil", reverse: "Reverse holo", reverseholofoil: "Reverse holo", "1steditionholofoil": "1st Edition holo", "1steditionnormal": "1st Edition", unlimitedholofoil: "Unlimited holo", unlimited: "Unlimited" };
const variantName = (k) => NAMES[k.toLowerCase().replace(/[^a-z0-9]/g, "")] || k.replace(/[-_]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());

// TCGdex's answer, tidied: { tcgplayer: {unit, updated, productId, variants:[{key,name,market,low,mid,high,directLow}]}|null,
//   cardmarket: {unit, updated, idProduct, normal:{trend,avg,low,avg1,avg7,avg30}, holo:{…}|null}|null }
function readPricing(pricing) {
  const tp = pricing?.tcgplayer;
  let tcgplayer = null;
  if (tp && typeof tp === "object") {
    const variants = Object.entries(tp)
      .filter(([, v]) => v && typeof v === "object")
      .map(([key, v]) => ({ key, name: variantName(key), productId: v.productId, market: v.marketPrice, low: v.lowPrice, mid: v.midPrice, high: v.highPrice, directLow: v.directLowPrice }))
      .filter((v) => [v.market, v.low, v.mid, v.high].some(isNum));
    if (variants.length) tcgplayer = { unit: tp.unit || "USD", updated: tp.updated, productId: variants.find((v) => v.productId)?.productId, variants };
  }
  const cm = pricing?.cardmarket;
  let cardmarket = null;
  if (cm && typeof cm === "object") {
    const part = (s) => ({ trend: cm[`trend${s}`], avg: cm[`avg${s}`], low: cm[`low${s}`], avg1: cm[`avg1${s}`], avg7: cm[`avg7${s}`], avg30: cm[`avg30${s}`] });
    const normal = part("");
    const holo = part("-holo");
    const has = (p) => Object.values(p).some(isNum);
    if (has(normal) || has(holo)) cardmarket = { unit: cm.unit || "EUR", updated: cm.updated, idProduct: cm.idProduct, normal: has(normal) ? normal : null, holo: has(holo) ? holo : null };
  }
  return { tcgplayer, cardmarket };
}

// ---- Prices of one version (versions.js). TCGdex gives each version it lists its own prices: TCGplayer splits
// a card into Normal / Holofoil / Reverse holofoil, Cardmarket into the card and its reverse holo ("-holo"), and a
// stamped copy is its own product. Returns { tcgplayer, cardmarket } like readPricing, narrowed to the version,
// or null when the version isn't one TCGdex has prices for (a typed one, or an extra it doesn't list).
const firstEd = (k) => /1st/i.test(k);
function tcgFor(variants, type, first) {
  const norm = (k) => k.toLowerCase().replace(/[^a-z0-9]/g, "");
  const fits = variants.filter((v) => {
    const k = norm(v.key);
    if (type === "reverse") return k.includes("reverse");
    if (type === "holo") return k.includes("holo") && !k.includes("reverse");
    return !k.includes("holo");
  });
  const pool = fits.length ? fits : variants.length === 1 ? variants : [];
  return pool.find((v) => firstEd(v.key) === first) || pool[0] || null;
}
export function versionPricing(card, key) {
  if (!card || !key) return null;
  const variant = variantOf(card, key);
  // a plain version TCGdex doesn't list for this card (picked from "Not in TCGdex's list"): no price, rather than
  // another version's
  if (!variant && versionsOf(card).length) return { tcgplayer: null, cardmarket: null };
  const vkey = variant ? variantKey(variant) : key;
  const type = versionType(vkey);
  if (!type) return null;
  const plain = /^(normal|holo|reverse)(\+1st-edition)?$/.test(vkey);
  const pricing = variant?.pricing || (plain ? card.pricing : null);
  if (!pricing) return { tcgplayer: null, cardmarket: null };
  const data = readPricing(pricing);
  const tv = data.tcgplayer && tcgFor(data.tcgplayer.variants, type, vkey.includes("+1st-edition"));
  const cm = data.cardmarket;
  const part = cm && (type === "reverse" ? cm.holo : cm.normal); // Cardmarket's "-holo" prices are the reverse holo
  return {
    tcgplayer: tv ? { ...data.tcgplayer, productId: tv.productId || data.tcgplayer.productId, variants: [tv] } : null,
    cardmarket: part ? { ...cm, normal: part, holo: null } : null,
  };
}
// One price to show beside a version: TCGplayer's market price, else Cardmarket's trend. { value, unit, site } | null
export function versionPrice(card, key) {
  const p = versionPricing(card, key);
  const t = p?.tcgplayer?.variants[0]?.market;
  if (isNum(t)) return { value: t, unit: p.tcgplayer.unit, site: "TCGplayer" };
  const c = p?.cardmarket?.normal?.trend;
  if (isNum(c)) return { value: c, unit: p.cardmarket.unit, site: "Cardmarket" };
  return null;
}
export const moneyOf = (p) => (p ? formatMoney(p.value, p.unit) : "");

// Price Compare: one card's numbers from each shop, for its version (as the price tabs show them: the version's own
// prices, or the card's when the version is one TCGdex has no type for). Missing numbers are null.
//   { tcg: { market, low, unit, kind } | null, cm: { trend, avg30, low, unit } | null }
const numOr = (...v) => v.find(isNum) ?? null;
export function shopPrices(card, version) {
  if (!card) return { tcg: null, cm: null };
  const p = (version && versionPricing(card, version)) || readPricing(card.pricing);
  const t = p.tcgplayer?.variants[0];
  const c = p.cardmarket ? p.cardmarket.normal || p.cardmarket.holo : null;
  const tMarket = t && numOr(t.market, t.mid);
  const cTrend = c && numOr(c.trend, c.avg);
  return {
    tcg: tMarket ? { market: tMarket, low: numOr(t.low), unit: p.tcgplayer.unit, kind: t.name } : null,
    cm: cTrend ? { trend: cTrend, avg30: numOr(c.avg30), low: numOr(c.low), unit: p.cardmarket.unit } : null,
  };
}

// A card's prices and info from TCGdex (cardstore.js: kept on this device, asked again when old)
const shape = (c) =>
  c
    ? {
        ...readPricing(c.pricing),
        // the same answer also has the card's rarity, illustrator and types (older cards are filled in with them)
        info: { rarityName: rarityName(c.rarity), illustrator: String(c.illustrator || ""), category: String(c.category || ""), types: (c.types || []).map(String).slice(0, 2) },
        card: c, // the whole answer, for the card text and versions
      }
    : { tcgplayer: null, cardmarket: null, info: {}, card: null };
export const loadPricing = (cardId, lang = "en") => getCard(cardId, lang).then(shape);

// The price tabs: the kept copy at once (offline too), a newer one when it is old (cardstore.js)
function usePricing(card, online) {
  const [attempt, setAttempt] = useState(0);
  const got = useCard(card.cardId, card.lang, online, attempt);
  const state = got.status === "done" ? { status: "done", data: shape(got.card) } : { status: got.status === "offline" ? "error" : got.status };
  return [state, () => setAttempt((n) => n + 1)];
}

const money = formatMoney;
const day = (d) => {
  const t = new Date(d);
  return Number.isNaN(+t) ? "" : t.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

const SITES = {
  tcg: {
    name: "TCGplayer",
    where: "United States · US dollars",
    url: (card, data) => (data?.productId ? `https://www.tcgplayer.com/product/${data.productId}` : `https://www.tcgplayer.com/search/pokemon/product?q=${encodeURIComponent([card.name, card.number].filter(Boolean).join(" "))}`),
  },
  cm: {
    name: "Cardmarket",
    where: "Europe · euros",
    url: (card) => `https://www.cardmarket.com/en/Pokemon/Products/Search?searchString=${encodeURIComponent(card.name)}`,
  },
};

// A price in the currency picked in the side menu (rates.js), the shop's own price small under it; as it is on Default
function Amount({ value, unit, className }) {
  const { convert, code } = useCurrency();
  const c = isNum(value) ? convert(value, unit) : null;
  return (
    <>
      <p className={cn("tabular-nums", className)}>{money(c ?? value, c === null ? unit : code)}</p>
      {c !== null && <p className="text-xs font-semibold text-muted-foreground tabular-nums">{money(value, unit)}</p>}
    </>
  );
}

function Stat({ label, value, unit }) {
  return (
    <div className="rounded-lg bg-muted px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <Amount value={value} unit={unit} className="font-bold [overflow-wrap:anywhere]" />
    </div>
  );
}

// Every version (Normal, Holofoil, Reverse holo…) one under the other, like Cardmarket: no switching
function TCGplayerPart({ v, unit, main }) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-muted-foreground">{main ? `Market price · ${v.name}` : `${v.name} · market price`}</p>
        <Amount value={v.market} unit={unit} className={cn("font-extrabold", main ? "text-3xl" : "text-2xl")} />
        {main && <p className="text-xs text-muted-foreground">Average of recent sales on TCGplayer</p>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Low" value={v.low} unit={unit} />
        <Stat label="Mid" value={v.mid} unit={unit} />
        <Stat label="High" value={v.high} unit={unit} />
      </div>
      {isNum(v.directLow) && <DirectLow value={v.directLow} unit={unit} />}
    </div>
  );
}

function DirectLow({ value, unit }) {
  const { convert, code } = useCurrency();
  const c = convert(value, unit);
  return <p className="text-xs text-muted-foreground">TCGplayer Direct lowest: {c === null ? money(value, unit) : `${money(c, code)} (${money(value, unit)})`}</p>;
}

function TCGplayerPrices({ data }) {
  return (
    <div className="space-y-5">
      {data.variants.map((v, i) => (
        <TCGplayerPart key={v.key} v={v} unit={data.unit} main={i === 0} />
      ))}
    </div>
  );
}

function CardmarketPart({ title, p, unit, main }) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-muted-foreground">{title}</p>
        <Amount value={p.trend} unit={unit} className={cn("font-extrabold", main ? "text-3xl" : "text-2xl")} />
        {main && <p className="text-xs text-muted-foreground">Cardmarket's price trend from recent sales</p>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Average" value={p.avg} unit={unit} />
        <Stat label="Lowest" value={p.low} unit={unit} />
        <Stat label="1-day avg" value={p.avg1} unit={unit} />
        <Stat label="7-day avg" value={p.avg7} unit={unit} />
        <Stat label="30-day avg" value={p.avg30} unit={unit} />
      </div>
    </div>
  );
}

function CardmarketPrices({ data }) {
  return (
    <div className="space-y-5">
      {data.normal && <CardmarketPart title="Trend price" p={data.normal} unit={data.unit} main />}
      {data.holo && <CardmarketPart title={data.normal ? "Reverse holo · trend price" : "Trend price · reverse holo"} p={data.holo} unit={data.unit} main={!data.normal} />}
    </div>
  );
}

// One tab's page. site: "tcg" | "cm". The prices come from the card's kept copy (cardstore.js), shared with Details.
// card.version: the version's price comes first (versions.js); the card's other prices follow under "All versions".
export function MarketPrices({ site, card, online = true }) {
  const [state, retry] = usePricing(card, online);
  const cur = useCurrency();
  const s = SITES[site];
  const part = site === "tcg" ? "tcgplayer" : "cardmarket";
  const all = state.status === "done" ? state.data[part] : null;
  const mine = state.status === "done" && card.version ? versionPricing(state.data.card, card.version) : null;
  const own = mine?.[part] || null; // this version's prices on this site
  const data = own || all;
  // The same footer as the PriceCharting tab: a bar at the bottom with the site's link on the right
  const open = (card.cardId || card.name) && (
    <div className="flex min-h-10 shrink-0 items-center justify-between gap-3 border-t px-4">
      <span className="text-xs text-muted-foreground">{site === "cm" ? "Opens a search for this card's name" : ""}</span>
      <a
        href={s.url(card, data)}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open on ${s.name}`}
        className="flex shrink-0 items-center gap-1 py-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        Open in browser <ExternalLink className="size-3.5" />
      </a>
    </div>
  );

  // Loading: the whole tab is the loading screen (a skeleton of this page under the binder)
  if (card.cardId && (state.status === "loading" || state.status === "idle"))
    return (
      <div className="relative h-full min-h-80">
        <TabLoading kind="prices" />
      </div>
    );

  let body;
  if (!card.cardId) body = <p className="text-sm text-muted-foreground">No {s.name} prices for this card. Cards found with Find card get them.</p>;
  else if (state.status === "error")
    body = online ? (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">The prices couldn't load.</p>
        <Button variant="outline" className="h-10" onClick={retry}>
          <RefreshCw /> Try again
        </Button>
      </div>
    ) : (
      <p className="text-sm text-muted-foreground">
        <WifiOff className="mb-2 size-6" />
        Prices need internet. Cards whose prices you opened before still show them offline.
      </p>
    );
  else if (!all && !own)
    // the card data (TCGdex) has no price from this shop yet: say so, not that the shop doesn't sell it (V 1.11.10)
    body = (
      <div className="flex flex-col items-start gap-2 rounded-lg border bg-muted/60 p-4 text-sm" data-no-price={site}>
        <p className="font-bold">No price from {s.name} in our card data yet</p>
        <p className="text-muted-foreground">
          {card.lang === "ja"
            ? `Japanese cards often have none here. ${s.name} may still sell it.`
            : `New cards and promos can take a while to get their price here. ${s.name} may already sell it.`}
        </p>
        <Button asChild variant="outline" className="mt-1 h-10 font-bold text-primary">
          <a href={s.url(card, data)} target="_blank" rel="noreferrer">
            See it on {s.name} <ExternalLink />
          </a>
        </Button>
      </div>
    );
  else if (card.version) {
    // your version first; then every version's prices, for comparing (not when they are the same ones)
    const prices = (d) => (site === "tcg" ? <TCGplayerPrices data={d} /> : <CardmarketPrices data={d} />);
    body = (
      <>
        <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
          Your version: <span className="font-extrabold">{versionName(card.version)}</span>
        </p>
        {own ? prices(own) : <p className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">No {s.name} price for this version yet. Its prices are not the same as the other versions', so none is shown.</p>}
        {all && (
          <details className="group rounded-lg border">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
              All versions of this card <span className="text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
            </summary>
            <div className="border-t p-3">{prices(all)}</div>
          </details>
        )}
      </>
    );
  } else body = site === "tcg" ? <TCGplayerPrices data={data} /> : <CardmarketPrices data={data} />;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-md space-y-4 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-lg font-extrabold">{s.name}</h3>
          <span className="text-xs text-muted-foreground">{s.where}</span>
        </div>
        {body}
        {data && cur.rate(data.unit) && (
          <p className="text-xs text-muted-foreground">
            Converted at {cur.rate(data.unit)}
            {rateDay(cur.kept) && ` (rates of ${rateDay(cur.kept)})`}. {s.name} sells in {SITE_UNIT[data.unit] || data.unit}.
          </p>
        )}
        {data?.updated && <p className="text-xs text-muted-foreground">Updated {day(data.updated)} · from TCGdex</p>}
      </div>
      </div>
      {open}
    </div>
  );
}
