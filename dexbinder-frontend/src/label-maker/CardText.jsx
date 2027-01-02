import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Cog, Crown, Droplet, Eye, Flame, HandFist, Leaf, Loader2, Moon, Sparkles, Star, WifiOff, X, Zap } from "lucide-react";
import { cn } from "cn";
import { keepCard, useCard } from "./cardstore";
import { useLegal } from "./legal";
import { TYPES } from "./SortFilter";
import { STAGES } from "./finder";

// What is printed on a card, from TCGdex's answer (the one the price tabs use, so no extra download), for the
// card window's Details tab: HP, stage, abilities, attacks, weakness and retreat, or a Trainer's or Energy's effect;
// and whether it is legal in Standard and Expanded. Shown, never saved with the card.

const API = "https://api.tcgdex.net/v2/";
const text = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const list = (v) => (Array.isArray(v) ? v : []);
const typeValue = (w) => ({ type: text(w?.type), value: text(w?.value) });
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
    weaknesses: list(c.weaknesses).map(typeValue).filter((w) => w.type),
    resistances: list(c.resistances).map(typeValue).filter((w) => w.type),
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

// Some cards have a wrong stage in TCGdex: "Basic" (or none) though they evolve from something, like Ampharos ex
// from EX Dragon. Then it is worked out from the Pokémon it evolves from: Stage 2 if that one is a Stage 1
// anywhere in TCGdex, else Stage 1. One question per name, kept for the visit.
const stageAsked = {};
function stageAfter(evolveFrom, lang) {
  const key = `${lang}:${evolveFrom}`;
  if (!stageAsked[key])
    stageAsked[key] = fetch(`${API}${lang}/cards?name=eq:${encodeURIComponent(evolveFrom)}&stage=eq:Stage1&pagination:itemsPerPage=1`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((l) => (Array.isArray(l) && l.length ? "Stage2" : "Stage1"))
      .catch((e) => {
        delete stageAsked[key];
        throw e;
      });
  return stageAsked[key];
}
const stageWrong = (t) => Boolean(t?.category === "Pokemon" && t.evolveFrom && (!t.stage || t.stage === "Basic"));

// { status: "loading" | "done" | "offline" | "error", data, raw } for a card. known: TCGdex's card when already loaded
// (Find card: kept for later), else the card's kept copy (cardstore.js: at once, offline too; asked when old).
export function useCardText(cardId, lang, online, known) {
  const kept = useCard(known ? "" : cardId, lang, online);
  useEffect(() => {
    if (known && cardId) keepCard(cardId, lang, known);
  }, [known, cardId, lang]);
  const raw = known || kept.card;
  const data = useMemo(() => cardText(raw), [raw]);
  // a wrong stage (see stageAfter) is left out until it is worked out
  const wrong = stageWrong(data);
  const [stages, setStages] = useState({});
  const fixKey = wrong ? `${lang}:${data.evolveFrom}` : "";
  useEffect(() => {
    if (!fixKey || stages[fixKey] || !online) return;
    let live = true;
    stageAfter(data.evolveFrom, lang).then(
      (stage) => live && setStages((s) => ({ ...s, [fixKey]: stage })),
      () => {}
    );
    return () => {
      live = false;
    };
  }, [fixKey, online]); // eslint-disable-line react-hooks/exhaustive-deps
  const status = known ? "done" : kept.status;
  return { status, data: wrong ? { ...data, stage: stages[fixKey] || "" } : data, raw };
}

// ---- Types: the same colors as the type filters (SortFilter's TYPES), each with its own picture.
// (TCG players write Fire as "R", since "F" is Fighting: a picture avoids that.)
const ICONS = { Grass: Leaf, Fire: Flame, Water: Droplet, Lightning: Zap, Psychic: Eye, Fighting: HandFist, Darkness: Moon, Metal: Cog, Dragon: Crown, Fairy: Sparkles, Colorless: Star };
const COLORS = Object.fromEntries(TYPES.map(([t, bg, fg]) => [t, [bg, fg]]));
const colorOf = (type) => COLORS[type] || ["#c9ccd1", "#2a2a2a"];
export function EnergyIcon({ type, className, label = true }) {
  const Icon = ICONS[type] || Star;
  const [bg, fg] = colorOf(type);
  return (
    <span
      className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-full ring-1 ring-black/10", className)}
      style={{ background: bg, color: fg }}
      {...(label ? { role: "img", "aria-label": type, title: type } : { "aria-hidden": true })}
    >
      <Icon className="size-[62%]" strokeWidth={2.5} />
    </span>
  );
}
function TypeBadge({ type }) {
  const [bg, fg] = colorOf(type);
  return (
    <span className="inline-flex items-center gap-1 rounded-full py-0.5 pr-2 pl-0.5 text-xs font-bold" style={{ background: bg, color: fg }}>
      <EnergyIcon type={type} className="size-4 ring-0" label={false} />
      {type}
    </span>
  );
}
const Badge = ({ children }) => <span className="inline-flex items-center rounded-full border bg-card px-2 py-0.5 text-xs font-bold">{children}</span>;

// ---- TCGdex writes some effects with a little HTML: <em>…</em> for reminder text, and
// <span class="energy-symbol Fire" title="Fire">Fire</span> for energy. Shown as italics and energy pictures;
// any other tag is dropped. Never put into the page as HTML.
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
const decode = (s) => s.replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (_, k) => ENTITIES[k]);
const TYPE_NAMES = new Set(Object.keys(ICONS));
export function RichText({ value }) {
  const out = [];
  let italic = 0;
  let bold = 0;
  let last = 0;
  const re = /<span[^>]*class="[^"]*energy-symbol\s+([A-Za-z]+)[^"]*"[^>]*>[^<]*<\/span>|<(\/?)(em|i|b|strong)\s*>|<br\s*\/?>|<[^>]*>/gi;
  const push = (s) => {
    if (!s) return;
    const t = decode(s);
    out.push(italic || bold ? <span key={out.length} className={cn(italic && "italic", bold && "font-bold")}>{t}</span> : t);
  };
  for (let m; (m = re.exec(value)); ) {
    push(value.slice(last, m.index));
    last = re.lastIndex;
    if (m[1]) {
      const type = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
      out.push(TYPE_NAMES.has(type) ? <EnergyIcon key={out.length} type={type} className="mx-0.5 size-4 align-[-3px]" /> : type);
    } else if (m[3]) {
      const step = m[2] ? -1 : 1;
      if (/^(em|i)$/i.test(m[3])) italic = Math.max(0, italic + step);
      else bold = Math.max(0, bold + step);
    } else if (/^<br/i.test(m[0])) out.push(<br key={out.length} />);
  }
  push(value.slice(last));
  return out;
}

// ---- An attack's cost: the energy pictures. Tap (or point at it) for what they mean:
// "Energy required for Flamethrower: 2 Fire, 1 Colorless"
function Costs({ cost, attack }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const key = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [open]);
  if (!cost.length) return <span className="shrink-0 text-xs font-semibold text-muted-foreground">Free</span>;
  const counts = [];
  for (const t of cost) {
    const had = counts.find((c) => c[0] === t);
    if (had) had[1]++;
    else counts.push([t, 1]);
  }
  const words = counts.map(([t, n]) => `${n} ${t}`).join(", ");
  return (
    <span ref={box} className="group/cost relative shrink-0">
      <button
        type="button"
        className="flex gap-0.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Energy required for ${attack}: ${words}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {cost.map((t, i) => <EnergyIcon key={i} type={t} label={false} />)}
      </button>
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute top-full left-0 z-20 mt-1.5 w-max max-w-56 rounded-lg border bg-popover p-2.5 text-xs font-normal text-popover-foreground shadow-lg",
          open ? "block" : "hidden [@media(hover:hover)]:group-hover/cost:block"
        )}
      >
        <span className="mb-1.5 block font-bold">Energy required for {attack}:</span>
        {counts.map(([t, n]) => (
          <span key={t} className="flex items-center gap-1.5 py-0.5">
            <EnergyIcon type={t} className="size-4" label={false} />
            <b className="tabular-nums">{n}</b> {t}
          </span>
        ))}
      </span>
    </span>
  );
}

// The Legal row of the card's facts: Standard and Expanded (English cards; Japan's tournaments have their own
// rules), and the regulation mark. Nothing until TCGdex has answered.
export const hasLegal = (state, lang) => {
  const t = state.status === "done" ? state.data : null;
  return Boolean(t && (t.mark || (lang !== "ja" && t.legal)));
};
// Always shown for a card from the card database, so the facts don't jump about: while it loads, when it has never
// been loaded (offline), or when TCGdex doesn't say, it says so.
// given: a deck's own answers. An older print that is legal by a newer one says so: "Standard (reprinted)" (V 1.14.18)
export function LegalTags({ state, lang, given }) {
  const is = useLegal(lang === "ja" ? null : state.raw, lang === "ja" || state.status !== "done" ? null : state.data?.legal, given);
  const t = state.status === "done" ? state.data : null;
  const quiet = (text) => <span className="font-normal text-muted-foreground">{text}</span>;
  if (state.status === "loading") return quiet("Loading…");
  if (state.status === "offline") return quiet("Needs internet once");
  if (!hasLegal(state, lang)) return quiet("Not known");
  const tag = (name, how) => {
    const ok = how === "yes" || how === "reprint";
    const Icon = ok ? Check : how === "checking" ? Loader2 : how === "off" ? WifiOff : X;
    return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold", ok ? "bg-emerald-600/15 text-emerald-800 dark:text-emerald-300" : "bg-muted text-muted-foreground")}>
      <Icon className={cn("size-3", how === "checking" && "animate-spin")} />
      {name}{how === "reprint" && " (reprinted)"}
      <span className="sr-only">{ok ? " legal" : how === "no" ? " not legal" : how === "off" ? " not checked" : " checking"}</span>
    </span>
    );
  };
  return (
    <span className="flex flex-wrap gap-1">
      {lang !== "ja" && t.legal && tag("Standard", is.standard)}
      {lang !== "ja" && t.legal && tag("Expanded", is.expanded)}
      {t.mark && <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">Mark {t.mark}</span>}
    </span>
  );
}

const stageName = (s) => STAGES.find(([k]) => k === s)?.[1] || s.replace(/^Stage(\d)$/, "Stage $1");
// "Fighting ×2" with its picture
const TypeValues = ({ items }) =>
  items.length ? (
    <span className="flex flex-col gap-1">
      {items.map((w, i) => (
        <span key={i} className="flex items-center gap-1">
          <EnergyIcon type={w.type} className="size-4" label={false} />
          <span className="min-w-0">
            {w.type} {w.value.replace(/^x/i, "×")}
          </span>
        </span>
      ))}
    </span>
  ) : (
    "None"
  );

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
        <WifiOff className="size-4 shrink-0" /> Card text needs internet once. After that it's kept on this device.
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
  const retreat =
    t.retreat > 0 ? (
      <span className="flex flex-wrap gap-0.5" role="img" aria-label={`${t.retreat} Colorless`}>
        {Array.from({ length: t.retreat }, (_, i) => <EnergyIcon key={i} type="Colorless" className="size-4" label={false} />)}
      </span>
    ) : t.retreat === 0 ? (
      "0"
    ) : (
      ""
    );
  const stats = pokemon
    ? [
        ["Weakness", <TypeValues key="w" items={t.weaknesses} />],
        ["Resistance", <TypeValues key="r" items={t.resistances} />],
        ["Retreat", retreat],
      ].filter(([, v]) => v)
    : [];
  return (
    <section aria-label="Card text" className="space-y-2.5 border-t pt-3">
      <div className="space-y-1.5">
        <h3 className="font-extrabold">Card text</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          {pokemon ? (
            <>
              {t.stage && <Badge>{stageName(t.stage)}</Badge>}
              {t.types.map((ty) => <TypeBadge key={ty} type={ty} />)}
              {t.hp > 0 && <Badge>{t.hp} HP</Badge>}
            </>
          ) : (
            <>
              <Badge>{t.category}</Badge>
              {(t.trainerType || t.energyType) && <Badge>{t.trainerType || (t.energyType === "Normal" ? "Basic" : t.energyType)}</Badge>}
            </>
          )}
        </div>
        {t.evolveFrom && <p className="text-sm text-muted-foreground">Evolves from {t.evolveFrom}</p>}
      </div>
      {t.abilities.map((a, i) => (
        <div key={`a${i}`} className="space-y-0.5">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold">
            <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[11px] text-primary">{a.type}</span>
            {a.name}
          </p>
          {a.effect && (
            <p className="text-sm leading-snug text-muted-foreground">
              <RichText value={a.effect} />
            </p>
          )}
        </div>
      ))}
      {t.attacks.map((a, i) => (
        <div key={`t${i}`} className="space-y-0.5">
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <Costs cost={a.cost} attack={a.name || "this attack"} />
            <span className="min-w-0 flex-1 break-words">{a.name}</span>
            {a.damage && <span className="shrink-0 tabular-nums">{a.damage}</span>}
          </div>
          {a.effect && (
            <p className="text-sm leading-snug text-muted-foreground">
              <RichText value={a.effect} />
            </p>
          )}
        </div>
      ))}
      {t.effect && (
        <p className="text-sm leading-snug">
          <RichText value={t.effect} />
        </p>
      )}
      {stats.length > 0 && (
        <dl className="grid grid-cols-3 gap-1.5 text-xs">
          {stats.map(([k, v]) => (
            <div key={k} className="min-w-0 rounded-md bg-muted px-2 py-1.5">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="mt-0.5 font-bold break-words">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {t.description && (
        <p className="text-xs leading-snug text-muted-foreground italic">
          <RichText value={t.description} />
        </p>
      )}
      {missingText && <p className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">The card database (TCGdex) doesn't have this card's text yet.</p>}
    </section>
  );
}
