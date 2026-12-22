import { useEffect, useState } from "react";
import { Check, Loader2, WifiOff, X } from "lucide-react";
import { cn } from "cn";
import { loadPricing } from "./MarketPrices";

// What is printed on a card, from TCGdex's answer (the one the price tabs use, so no extra download), for the
// card window's Details tab: HP, stage, abilities, attacks, weakness and retreat, or a Trainer's or Energy's effect;
// and whether it is legal in Standard and Expanded. Shown, never saved with the card.

const text = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const list = (v) => (Array.isArray(v) ? v : []);
// TCGdex's card → { category, hp, types, stage, evolveFrom, abilities, attacks, weaknesses, resistances, retreat,
//   effect, trainerType, energyType, description, mark, legal: {standard, expanded} | null }
export function cardText(c) {
  if (!c || typeof c !== "object") return null;
  return {
    category: text(c.category),
    hp: +c.hp > 0 ? +c.hp : 0,
    types: list(c.types).map(text).filter(Boolean),
    stage: text(c.stage),
    evolveFrom: text(c.evolveFrom),
    abilities: list(c.abilities).map((a) => ({ type: text(a?.type) || "Ability", name: text(a?.name), effect: text(a?.effect) })).filter((a) => a.name || a.effect),
    attacks: list(c.attacks).map((a) => ({ cost: list(a?.cost).map(text).filter(Boolean), name: text(a?.name), effect: text(a?.effect), damage: text(a?.damage) })).filter((a) => a.name || a.effect),
    weaknesses: list(c.weaknesses).map((w) => [text(w?.type), text(w?.value)].filter(Boolean).join(" ")).filter(Boolean),
    resistances: list(c.resistances).map((w) => [text(w?.type), text(w?.value)].filter(Boolean).join(" ")).filter(Boolean),
    retreat: Number.isFinite(c.retreat) ? c.retreat : -1,
    effect: text(c.effect),
    trainerType: text(c.trainerType),
    energyType: text(c.energyType),
    description: text(c.description),
    mark: text(c.regulationMark),
    legal: c.legal && typeof c.legal === "object" ? { standard: Boolean(c.legal.standard), expanded: Boolean(c.legal.expanded) } : null,
  };
}
const hasText = (t) => Boolean(t && (t.abilities.length || t.attacks.length || t.effect));

// { status: "loading" | "done" | "offline" | "error", data } for a card. known: TCGdex's card when already loaded
// (Find card), else it is asked (the same answer as the TCGplayer and Cardmarket tabs, asked once).
export function useCardText(cardId, lang, online, known) {
  const [state, setState] = useState(() => (known ? { status: "done", data: cardText(known) } : { status: "loading" }));
  useEffect(() => {
    if (known) return setState({ status: "done", data: cardText(known) });
    if (!cardId) return setState({ status: "done", data: null });
    if (!online) return setState((s) => (s.status === "done" && s.id === cardId ? s : { status: "offline" }));
    let live = true;
    setState((s) => (s.status === "done" && s.id === cardId ? s : { status: "loading" }));
    loadPricing(cardId, lang).then(
      (d) => live && setState({ status: "done", data: cardText(d.card), id: cardId }),
      () => live && setState({ status: "error" })
    );
    return () => {
      live = false;
    };
  }, [cardId, lang, online, known]);
  return state;
}

// Energy symbols: a colored dot with the type's letter
const ENERGY = {
  Grass: ["G", "#3fa34d", "#fff"], Fire: ["R", "#e4572e", "#fff"], Water: ["W", "#2f8fdd", "#fff"], Lightning: ["L", "#f2c200", "#2a2100"],
  Psychic: ["P", "#a45ec7", "#fff"], Fighting: ["F", "#b3653b", "#fff"], Darkness: ["D", "#3b3b4f", "#fff"], Metal: ["M", "#8a96a3", "#fff"],
  Fairy: ["Y", "#e07bb0", "#fff"], Dragon: ["N", "#b89a2c", "#fff"], Colorless: ["C", "#e4e1da", "#3a3630"],
};
function Energy({ type }) {
  const [letter, bg, fg] = ENERGY[type] || [type.slice(0, 1).toUpperCase(), "#e4e1da", "#3a3630"];
  return (
    <span title={type} className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ring-1 ring-black/10" style={{ background: bg, color: fg }}>
      {letter}
    </span>
  );
}
const Costs = ({ cost }) =>
  cost.length ? (
    <span className="flex shrink-0 gap-0.5" role="img" aria-label={`Cost: ${cost.join(", ")}`}>
      {cost.map((t, i) => <Energy key={i} type={t} />)}
    </span>
  ) : (
    <span className="text-xs text-muted-foreground">Free</span>
  );

// The Legal row of the card's facts: Standard and Expanded (English cards; Japan's tournaments have their own
// rules), and the regulation mark. Nothing until TCGdex has answered.
export const hasLegal = (state, lang) => {
  const t = state.status === "done" ? state.data : null;
  return Boolean(t && (t.mark || (lang !== "ja" && t.legal)));
};
export function LegalTags({ state, lang }) {
  const t = state.status === "done" ? state.data : null;
  if (!hasLegal(state, lang)) return null;
  const tag = (name, ok) => (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold", ok ? "bg-emerald-600/15 text-emerald-800 dark:text-emerald-300" : "bg-muted text-muted-foreground")}>
      {ok ? <Check className="size-3" /> : <X className="size-3" />}
      {name}
      <span className="sr-only">{ok ? " legal" : " not legal"}</span>
    </span>
  );
  return (
    <span className="flex flex-wrap gap-1">
      {lang !== "ja" && t.legal && tag("Standard", t.legal.standard)}
      {lang !== "ja" && t.legal && tag("Expanded", t.legal.expanded)}
      {t.mark && <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">Mark {t.mark}</span>}
    </span>
  );
}

// The card's text, always open, under the facts
export function CardText({ state }) {
  if (state.status === "loading")
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading the card text…
      </p>
    );
  if (state.status === "offline")
    return (
      <p className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm text-muted-foreground">
        <WifiOff className="size-4 shrink-0" /> Card text needs internet
      </p>
    );
  if (state.status === "error") return <p className="text-sm text-muted-foreground">The card text couldn't load. Try again later.</p>;
  const t = state.data;
  if (!t || !t.category) return null;
  // TCGdex hasn't typed in every card's text yet (newest sets, some kits and promos): say so, rather than nothing.
  // A basic Energy has no text to give.
  const basicEnergy = t.category === "Energy" && (t.energyType === "Normal" || !t.energyType);
  const missingText = !hasText(t) && !basicEnergy;
  const pokemon = t.category === "Pokemon";
  const kind = pokemon
    ? [t.stage && (t.stage === "Basic" ? "Basic" : t.stage.replace(/^Stage(\d)$/, "Stage $1")), t.types.join(" / "), t.hp && `${t.hp} HP`]
    : [t.category, t.trainerType || (t.energyType && (t.energyType === "Normal" ? "Basic" : t.energyType))];
  const stats = pokemon
    ? [
        ["Weakness", t.weaknesses.join(", ") || "None"],
        ["Resistance", t.resistances.join(", ") || "None"],
        ["Retreat", t.retreat >= 0 ? String(t.retreat) : ""],
      ].filter(([, v]) => v)
    : [];
  return (
    <section aria-label="Card text" className="space-y-2.5 border-t pt-3">
      <div>
        <h3 className="font-extrabold">Card text</h3>
        <p className="text-sm text-muted-foreground">{kind.filter(Boolean).join(" · ")}</p>
        {t.evolveFrom && <p className="text-sm text-muted-foreground">Evolves from {t.evolveFrom}</p>}
      </div>
      {t.abilities.map((a, i) => (
        <div key={`a${i}`} className="space-y-0.5">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold">
            <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[11px] text-primary">{a.type}</span>
            {a.name}
          </p>
          {a.effect && <p className="text-sm leading-snug text-muted-foreground">{a.effect}</p>}
        </div>
      ))}
      {t.attacks.map((a, i) => (
        <div key={`t${i}`} className="space-y-0.5">
          <p className="flex items-center gap-2 text-sm font-extrabold">
            <Costs cost={a.cost} />
            <span className="min-w-0 flex-1 break-words">{a.name}</span>
            {a.damage && <span className="shrink-0 tabular-nums">{a.damage}</span>}
          </p>
          {a.effect && <p className="text-sm leading-snug text-muted-foreground">{a.effect}</p>}
        </div>
      ))}
      {t.effect && <p className="text-sm leading-snug">{t.effect}</p>}
      {stats.length > 0 && (
        <dl className="grid grid-cols-3 gap-1.5 text-xs">
          {stats.map(([k, v]) => (
            <div key={k} className="min-w-0 rounded-md bg-muted px-2 py-1.5">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-bold break-words">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {t.description && <p className="text-xs leading-snug text-muted-foreground italic">{t.description}</p>}
      {missingText && <p className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">The card database (TCGdex) doesn't have this card's text yet.</p>}
    </section>
  );
}
