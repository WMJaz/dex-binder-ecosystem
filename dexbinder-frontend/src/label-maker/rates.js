// Show prices in: the market prices (TCGplayer in US dollars, Cardmarket in euros) converted to the currency picked in
// the side menu, with the shop's own price kept beside it, small. "Default" (no currency picked) converts nothing.
// Never converted: prices a person types (For Sale binders): they are in the currency they chose.
//
// Rates: Frankfurter (api.frankfurter.dev: free, no key, central bank reference rates), asked at most twice a day and
// only when a currency is picked or the picker is open; kept on this device so converting works offline with the last rates. If Frankfurter
// can't be reached, the free currency-api files on jsDelivr. These are reference (mid-market) rates: a guide, not what
// a bank, wallet or card charges.
import { useSyncExternalStore } from "react";

// The currencies where the Pokémon TCG is played most; the US dollar first (the rates are for one US dollar)
export const CURRENCIES = [
  { code: "USD", name: "US dollar" },
  { code: "PHP", name: "Philippine peso" },
  { code: "JPY", name: "Japanese yen" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "British pound" },
  { code: "CAD", name: "Canadian dollar" },
  { code: "AUD", name: "Australian dollar" },
  { code: "SGD", name: "Singapore dollar" },
  { code: "KRW", name: "South Korean won" },
  { code: "MXN", name: "Mexican peso" },
];
const CODES = CURRENCIES.map((c) => c.code);
export const SITE_UNIT = { USD: "US dollars", EUR: "euros" };

const PICK = "dexCurrency";
const KEPT = "dexRates"; // { date: "2026-12-23", at: when asked, source, rates: { USD: 1, EUR: 0.93, PHP: 64.2, … } }
const FRESH = 12 * 3600 * 1000;

const SOURCES = [
  {
    name: "Frankfurter",
    url: `https://api.frankfurter.dev/v2/rates?base=USD&quotes=${CODES.filter((c) => c !== "USD").join(",")}`,
    read: (j) => (Array.isArray(j) ? { date: j[0]?.date, rates: Object.fromEntries(j.map((r) => [r?.quote, r?.rate])) } : null),
  },
  {
    name: "currency-api",
    url: "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json",
    read: (j) => (j?.usd ? { date: j.date, rates: Object.fromEntries(CODES.map((c) => [c, j.usd[c.toLowerCase()]])) } : null),
  },
];

const good = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
function clean(x) {
  if (!x || typeof x !== "object" || !x.rates || typeof x.rates !== "object") return null;
  const rates = { USD: 1 };
  for (const c of CODES) if (good(x.rates[c])) rates[c] = x.rates[c];
  if (!good(rates.EUR)) return null; // Cardmarket's prices need it
  return { date: /^\d{4}-\d\d-\d\d$/.test(x.date) ? x.date : "", at: good(x.at) ? x.at : 0, source: String(x.source || ""), rates };
}
function readJSON(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
function readPick() {
  try {
    const c = localStorage.getItem(PICK) || "";
    return CODES.includes(c) ? c : "";
  } catch {
    return "";
  }
}

// One shared state for every screen; changing it redraws all of them
let state = { code: readPick(), kept: clean(readJSON(KEPT)), asking: false, failed: false };
const listeners = new Set();
const set = (part) => {
  state = { ...state, ...part };
  listeners.forEach((f) => f());
};
const subscribe = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

export function pickCurrency(code) {
  const c = CODES.includes(code) ? code : "";
  try {
    if (c) localStorage.setItem(PICK, c);
    else localStorage.removeItem(PICK);
  } catch {
    /* private mode: for this visit only */
  }
  set({ code: c });
  if (c) refreshRates();
}

// New rates when a currency is picked (or the picker is open: always) and the kept ones are old (or missing);
// quietly keeps the old ones on failure
export async function refreshRates(force = false, always = false) {
  if ((!state.code && !always) || state.asking || !navigator.onLine) return;
  if (!force && state.kept && Date.now() - state.kept.at < FRESH) return;
  set({ asking: true });
  for (const s of SOURCES) {
    try {
      const r = await fetch(s.url, { cache: "no-cache" });
      if (!r.ok) continue;
      const got = clean({ ...s.read(await r.json()), at: Date.now(), source: s.name });
      if (!got) continue;
      try {
        localStorage.setItem(KEPT, JSON.stringify(got));
      } catch {
        /* full: still used for this visit */
      }
      set({ kept: got, asking: false, failed: false });
      return;
    } catch {
      /* the next source */
    }
  }
  set({ asking: false, failed: true });
}

// Money as the device writes it: "$41.20", "₱2,646.32", "¥6,664"
export const formatMoney = (v, unit) => (good(v) ? new Intl.NumberFormat(undefined, { style: "currency", currency: unit }).format(v) : "—");

// { code, kept, asking, failed, convert(value, unit) → number | null, rate(unit) → "$1 = ₱64.23" | "" }
// convert gives null when nothing is to be converted: Default, the same currency, or no rates yet.
export function useCurrency() {
  const s = useSyncExternalStore(subscribe, () => state);
  const rates = s.kept?.rates;
  const factor = (unit) => (s.code && rates && unit !== s.code && good(rates[unit]) && good(rates[s.code]) ? rates[s.code] / rates[unit] : null);
  return {
    ...s,
    convert: (value, unit) => {
      const f = factor(unit);
      return f && good(value) ? value * f : null;
    },
    rate: (unit) => {
      const f = factor(unit);
      if (!f) return "";
      const one = new Intl.NumberFormat(undefined, { style: "currency", currency: unit, maximumFractionDigits: 0 }).format(1);
      return `${one} = ${new Intl.NumberFormat(undefined, { style: "currency", currency: s.code, maximumFractionDigits: f < 0.1 ? 4 : 2 }).format(f)}`;
    },
  };
}

// What one US dollar is worth in a currency, from the kept rates: "₱64.23", "¥161.74", "€0.93"; "" when unknown
export function dollarIn(kept, code) {
  const r = kept?.rates?.[code];
  return good(r) ? new Intl.NumberFormat(undefined, { style: "currency", currency: code, maximumFractionDigits: 2 }).format(r) : "";
}

// The rates' day, for notes: "Dec 23"
export const rateDay = (kept) => (kept?.date ? new Date(`${kept.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "");

// A price as text: "₱21.20 ($0.33)" when converted, "$0.33" when not
export function useMoneyText() {
  const { convert, code } = useCurrency();
  return (value, unit) => {
    const c = convert(value, unit);
    return c === null ? formatMoney(value, unit) : `${formatMoney(c, code)} (${formatMoney(value, unit)})`;
  };
}
