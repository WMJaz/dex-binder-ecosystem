// Deck Builder (V 1.14.0): the list of your decks, and one deck. A deck looks like a set in My Dex: cards you have in
// color, cards you don't greyed (decks.js: exactly that card and version). Adding or taking out cards never changes
// the collection. Rules only warn, behind a small button that opens a panel.
import { useEffect, useMemo, useRef, useState } from "react";
import { BookmarkCheck, Camera, ChevronLeft, ChevronRight, Copy, EllipsisVertical, Heart, Info, Minus, Plus, Search, Share2, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "cn";
import { Chip } from "./Chip";
import { CardImage, ClearButtons, ConfirmDialog, NameDialog, SearchBar, StickyStrip } from "./Collection";
import { CardText, EnergyIcon, LegalTags, useCardText } from "./CardText";
import { EmptyState } from "./EmptyState";
import { Field } from "./fields";
import { HoldButton } from "./HoldButton";
import { Cover } from "./MyBinder";
import { Panel } from "./Panel";
import { FilterChips, Group, SortFilterButton, VERSIONS, one } from "./SortFilter";
import { VersionBadge, VersionChips } from "./VersionPicker";
import { ShareDeck } from "./DeckShare";
import { getCard } from "./cardstore";
import { copiesOf, matchCard } from "./collection";
import { CARDS_ICON, DECK_FILTER, DECK_SORTS, HAVE, SECTIONS, SIZE, deckFilters, deckOrder, energyType, isBasicEnergy, ownedIndex, pickDeckCards, playOf, roomFor, sectionOf, setCopies, setDeckVersion, total, warnings, withHave } from "./decks";
import { DeckMenuIcon } from "./menuIcons";
import { shopPrices } from "./MarketPrices";
import { formatMoney, useCurrency } from "./rates";
import { setCode } from "./setcodes";
import { versionName } from "./versions";

const norm = (s) => String(s || "").toLowerCase().trim();
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const sum = (cards, k = "qty") => cards.reduce((n, c) => n + c[k], 0);
const GRID = "grid grid-cols-3 gap-x-2.5 gap-y-3 sm:grid-cols-4 lg:grid-cols-[repeat(auto-fill,minmax(min(60px+5.6vw,200px),1fr))]";

// One card of a deck: its copies in the corner, or "2/4" (you have 2 of the 4)
// A fan of cards: how many a deck wants (V 1.14.3)
function CardsIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {CARDS_ICON.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

export function DeckTile({ card, onClick, showHave = true }) {
  const short = showHave && card.have < card.qty;
  const none = showHave && !card.have;
  const energy = !card.img && isBasicEnergy(card) && energyType(card);
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-0 flex-col gap-1 text-left"
      aria-label={`${card.name}${card.number ? ` #${card.number}` : ""}${card.version ? `, ${versionName(card.version)}` : ""}, ${showHave ? `have ${card.have} of ${card.qty}` : `${card.qty} copies`}`}
      data-deck-card={card.id}
      data-have={showHave ? card.have : undefined}
    >
      <span className={cn("relative block aspect-[63/88] w-full overflow-hidden rounded-md border bg-muted", none && "border-dashed border-muted-foreground/40")}>
        {energy ? (
          <span className={cn("flex size-full items-center justify-center", none && "opacity-35 grayscale")}>
            <EnergyIcon type={energy} className="size-1/2" label={false} />
          </span>
        ) : (
          <CardImage key={card.img} src={card.img} name={card.name} number={card.number} faded={none} />
        )}
        <span className={cn("absolute top-1 right-1 flex items-center gap-1 rounded-full px-1.5 py-px text-[11px] font-bold tabular-nums shadow-sm", short ? "bg-gold text-[#3a2a00]" : "bg-foreground/85 text-background")} data-deck-badge>
          {/* the ones in your collection (My collection's icon), then how many the deck wants */}
          {showHave && <><BookmarkCheck className="-mr-0.5 size-3" strokeWidth={2.5} aria-hidden="true" />{card.have}<span className="h-3 w-px bg-current opacity-40" /></>}
          <CardsIcon className="-mr-0.5 size-3" />{card.qty}
        </span>
        {card.version && (
          <span className="absolute start-1 bottom-1 flex max-w-[calc(100%-0.5rem)] shadow-sm">
            <VersionBadge version={card.version} />
          </span>
        )}
      </span>
      <span className={cn("truncate text-xs font-semibold", none && "text-muted-foreground")}>{card.name}</span>
      <span className="-mt-1 truncate text-[11px] text-muted-foreground">{setCode(card.lang, card.setId) ? `${setCode(card.lang, card.setId)} ${card.number}` : [card.number && `#${card.number}`, card.set].filter(Boolean).join(" · ")}</span>
    </button>
  );
}
// Pokémon 18 · Trainer 24 · Energy 7, each with its cards
export function DeckSections({ cards, count = (c) => c.qty, children: draw }) {
  return SECTIONS.map(([key, title]) => {
    const list = cards.filter((c) => sectionOf(c) === key);
    if (!list.length) return null;
    return (
      <section key={key} aria-label={title} data-deck-section={key || "other"}>
        <h3 className="mb-2 flex items-center justify-between text-sm font-extrabold">
          {title} <span className="text-muted-foreground tabular-nums">{list.reduce((n, c) => n + count(c), 0)}</span>
        </h3>
        <div className={GRID}>{list.map(draw)}</div>
      </section>
    );
  });
}

// − 4 +, never under 1: taking the card out has its own button
function Stepper({ value, max, onChange, label = "Copies" }) {
  const side = "h-full w-11 text-primary disabled:opacity-35";
  return (
    <div className="inline-flex h-11 items-center rounded-md border bg-card" role="group" aria-label={label}>
      <button type="button" className={side} aria-label="One less" disabled={value < 2} onClick={() => onChange(value - 1)}>
        <Minus className="mx-auto size-4" />
      </button>
      <b className="min-w-7 text-center tabular-nums" aria-live="polite">{value}</b>
      <button type="button" className={side} aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus className="mx-auto size-4" />
      </button>
    </div>
  );
}

// What a deck needs to know of its cards (stage, kind, legality) comes from the card database, a few cards at a time,
// and stays with the deck. Asked again after 14 days (legality changes with each rotation).
const OLD = 14 * 24 * 3600 * 1000;
const byName = new Map(); // a Trainer's or special Energy's name → whether any print of it is legal: an older print is too
async function standardNow(raw) {
  const own = raw.legal && typeof raw.legal === "object" ? Boolean(raw.legal.standard) : null;
  if (own !== false || raw.category === "Pokemon") return own;
  if (!byName.has(raw.name))
    byName.set(
      raw.name,
      fetch(`https://api.tcgdex.net/v2/en/cards?name=${encodeURIComponent(`eq:${raw.name}`)}&legal.standard=true&pagination:page=1&pagination:itemsPerPage=1`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
        .then((list) => Array.isArray(list) && list.length > 0)
    );
  return byName.get(raw.name).catch(() => (byName.delete(raw.name), null));
}
function useDeckFacts(deck, online, onFacts) {
  const asked = useRef(new Set());
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!deck) return;
    const key = (c) => `${c.lang}:${c.cardId}:${online}`;
    const todo = deck.cards.filter((c) => (!c.play || Date.now() - c.play.at > OLD) && !asked.current.has(key(c))).slice(0, 6);
    if (!todo.length) return;
    let live = true;
    Promise.all(
      todo.map(async (c) => {
        try {
          const raw = await getCard(c.cardId, c.lang);
          return raw && [`${c.lang}:${c.cardId}`, { ...playOf(raw, c.lang === "ja" ? null : await standardNow(raw)), rarityName: String(raw.rarity || "") }];
        } catch {
          return null; // offline and never opened: next time
        }
      })
    ).then((got) => {
      if (!live) return;
      todo.forEach((c) => asked.current.add(key(c)));
      const facts = new Map(got.filter(Boolean));
      if (facts.size) onFacts(deck.id, facts);
      setRound((n) => n + 1);
    });
    return () => {
      live = false;
    };
  }, [deck, online, round]); // eslint-disable-line react-hooks/exhaustive-deps
}

// One copy's price of each card, only when asked for: Map(card id → { value, unit })
function useDeckPrices(cards, on, online) {
  const [got, setGot] = useState(() => new Map());
  const wanted = on ? cards.map((c) => `${c.lang}:${c.cardId}|${c.version}`).join(",") : "";
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    Promise.all(
      cards.map((c) =>
        getCard(c.cardId, c.lang).then(
          (raw) => {
            const p = shopPrices(raw, c.version);
            const price = p.tcg ? { value: p.tcg.market, unit: p.tcg.unit } : p.cm ? { value: p.cm.trend, unit: p.cm.unit } : null;
            return [`${c.lang}:${c.cardId}|${c.version}`, price];
          },
          () => null
        )
      )
    ).then((list) => live && setGot(new Map(list.filter(Boolean))));
    return () => {
      live = false;
    };
  }, [wanted, online]); // eslint-disable-line react-hooks/exhaustive-deps
  return got;
}

// ---- A card of the deck: its copies, its version, whether you have it
function DeckCardPanel({ card, deck, collection, others, online, onQty, onVersion, onDetails, onSetVersion, onClose }) {
  const info = useCardText(card.cardId, card.lang, online);
  const raw = info.raw;
  // Standard as the deck's warnings see it: an older print of a Trainer that is still legal counts (playOf)
  const legal = info.data?.legal && typeof card.play?.std === "boolean" ? { ...info, data: { ...info.data, legal: { ...info.data.legal, standard: card.play.std } } } : info;
  const energy = deck.energy && isBasicEnergy(card);
  const { entries } = copiesOf(collection, card);
  const exact = entries.filter((e) => (e.version || "") === (card.version || "")).reduce((n, e) => n + e.qty, 0);
  const { loose, noVersion } = card; // yours with no version set: they count, until it's set (V 1.14.6)
  const mine = exact + loose;
  const rest = entries.filter((e) => e.version && e.version !== card.version);
  const room = roomFor(deck, card);
  const [asking, setAsking] = useState(false);
  return (
    <Panel
      onClose={onClose}
      title={card.name}
      description={[card.set, card.number && `#${card.number}`].filter(Boolean).join(" · ")}
      data="deck-card"
      close
      grow
      bodyClassName="space-y-4"
      lead={
        <span className="relative block aspect-[63/88] w-28 shrink-0 self-start overflow-hidden rounded-md border bg-muted">
          <CardImage key={card.img} src={card.img} name={card.name} number={card.number} faded={!card.have} />
        </span>
      }
      under={
        <>
          <p className="mt-1 text-sm font-bold" data-deck-have>
            {energy ? "Basic Energy: always counted" : mine ? `You have ${mine} in your collection` : "Not in your collection"}
          </p>
          {rest.length > 0 && !energy && (
            <p className="text-xs text-muted-foreground">
              You have {rest.map((e) => `${e.qty} ${versionName(e.version)}`).join(", ")}. Only the same version counts.
            </p>
          )}
          <div className="mt-1 text-xs" data-deck-legal><LegalTags state={legal} lang={card.lang} /></div>
          <div className="mt-auto pt-2">
            <Button variant="secondary" size="sm" className="h-9 font-bold" onClick={onDetails}><Info /> View details</Button>
          </div>
        </>
      }
    >
      {noVersion > 0 && !energy && (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-[#fef3c7] py-1 pr-1 pl-3 text-sm text-[#78350f] dark:bg-[#451a03] dark:text-[#fef3c7]" data-deck-noversion>
          <span>{loose ? `${noVersion} ${noVersion === 1 ? "has" : "have"} no version set` : `${noVersion} already counted, no version set`}</span>
          <Button variant="ghost" size="sm" className="h-9 shrink-0 px-2 font-bold text-current underline underline-offset-4 hover:bg-black/5 hover:text-current dark:hover:bg-white/10" onClick={onSetVersion}>Set version</Button>
        </div>
      )}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <p className="flex-1 text-sm font-bold">In this deck</p>
          <Stepper value={card.qty} max={Math.min(99, card.qty + room)} onChange={onQty} />
          <HoldButton variant="outline" size="icon" className="size-11 shrink-0 text-destructive" aria-label={`Take ${card.name} out of the deck`} title="Take out of the deck" onTap={() => setAsking(true)} onHold={() => onQty(0)}>
            <Trash2 />
          </HoldButton>
        </div>
        {room < 1 && <p className="truncate text-xs text-muted-foreground" data-deck-limit>You've reached the limit for {card.name}</p>}
        {others.length > 0 && <p className="text-sm text-muted-foreground">Also in {others.join(", ")}</p>}
      </div>
      {raw && <VersionChips card={raw} name={card.name} value={card.version} onChange={onVersion} />}
      <CardText state={info} />
      {asking && (
        <ConfirmDialog holdTip title={`Take “${card.name}” out of the deck?`} action="Take out" onClose={() => setAsking(false)} onConfirm={() => (setAsking(false), onQty(0))}>
          {card.qty > 1 ? `All ${card.qty} copies go. ` : ""}Your collection stays as it is.
        </ConfirmDialog>
      )}
    </Panel>
  );
}

function DeckOptions({ deck, taken, onSave, onCopy, onDelete, onClose }) {
  const [name, setName] = useState(deck.name);
  const clean = name.trim();
  const error = !clean ? "Type a name." : clean.length > 40 ? "Keep it to 40 letters or fewer." : taken(clean) ? "You already have a deck with that name." : "";
  const [asking, setAsking] = useState(false);
  const close = () => {
    if (!error && clean !== deck.name) onSave({ name: clean });
    onClose();
  };
  const row = (id, title, about, on, change) => (
    <div className="flex min-h-14 items-center gap-3 py-2">
      <label htmlFor={id} className="min-w-0 flex-1 text-sm font-semibold">
        {title}
        <span className="block text-xs font-normal text-muted-foreground">{about}</span>
      </label>
      <Switch id={id} checked={on} onCheckedChange={change} />
    </div>
  );
  return (
    <Panel onClose={close} title="Deck options" data="deck-options" close bodyClassName="space-y-4">
      <Field label="Deck name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} error={error} />
      <div className="divide-y rounded-lg border px-3">
        {row("deck-energy", "Always count basic Energy", "Off: only the ones in your collection. Special Energy always needs to be yours.", deck.energy, (energy) => onSave({ energy }))}
        {row("deck-small", `Warn under ${SIZE} cards`, "Turn off for smaller decks, like 40 or 20.", !deck.small, (on) => onSave({ small: !on }))}
      </div>
      <Button variant="secondary" className="h-11 w-full font-bold" onClick={onCopy}><Copy /> Copy this deck</Button>
      <HoldButton variant="ghost" className="h-11 w-full font-bold text-destructive" onTap={() => setAsking(true)} onHold={onDelete}>
        <Trash2 /> Delete deck
      </HoldButton>
      {asking && (
        <ConfirmDialog holdTip title={`Delete “${deck.name}”?`} action="Delete" onClose={() => setAsking(false)} onConfirm={onDelete}>
          Only the deck goes. Your collection stays as it is.
        </ConfirmDialog>
      )}
    </Panel>
  );
}

function DeckSortFilter({ f, shown, onChange, onReset, onClose }) {
  return (
    <Panel
      onClose={onClose}
      title="Sort and filter"
      description="Choose the order, and which cards to show."
      hideDescription
      data="deck-sort"
      side="right"
      bodyClassName="space-y-5"
      action={(deckFilters(f) > 0 || f.sort !== "deck") && <Button variant="link" className="h-8 px-0 font-semibold" onClick={onReset}>Reset</Button>}
      footer={<Button className="h-12 w-full text-base font-bold" onClick={onClose}>{shown ? `Show ${plural(shown, "card")}` : "No cards match. Close"}</Button>}
    >
      <Group title="SORT BY">{one(DECK_SORTS, f.sort, (sort) => onChange({ sort }))}</Group>
      <Group title="YOUR CARDS">{one(HAVE, f.have, (have) => onChange({ have }), "All")}</Group>
      <Group title="CARD TYPE">{one(SECTIONS.slice(0, 3), f.cat, (cat) => onChange({ cat }), "All")}</Group>
      <Group title="VERSION (ANY OF THEM)">
        {VERSIONS.map(([k, name]) => (
          <Chip key={k} on={f.versions.includes(k)} onClick={() => onChange({ versions: f.versions.includes(k) ? f.versions.filter((x) => x !== k) : [...f.versions, k] })}>{name}</Chip>
        ))}
      </Group>
    </Panel>
  );
}

// ---- The page
// open: the open deck's id. onFind("find" | "scan"), onPick(): the bottom bar's buttons (App opens the windows)
// onChange(id, deck => deck), onFacts(id, Map), onWish(cards): missing cards to the Wishlist, onDetails(card)
export default function Decks({ decks, collection, open, setOpen, online, onCreate, onChange, onFacts, onCopy, onDelete, onFind, onPick, onWish, onDetails, onRemoved }) {
  const [naming, setNaming] = useState(false);
  const deck = decks.find((d) => d.id === open);
  const taken = (name, except) => decks.some((d) => d.id !== except && norm(d.name) === norm(name));
  const index = useMemo(() => ownedIndex(collection), [collection]);
  useDeckFacts(deck, online, onFacts);
  const bar = (children) => (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 backdrop-blur lg:left-64" data-bar="decks">
      <div className="mx-auto max-w-md p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">{children}</div>
    </div>
  );
  if (deck)
    return (
      <>
        <OneDeck
          key={deck.id}
          {...{ deck, decks, collection, index, online, onChange, onWish, onDetails, onRemoved }}
          taken={(n) => taken(n, deck.id)}
          onBack={() => setOpen(null)}
          onCopy={() => onCopy(deck.id)}
          onDelete={() => (setOpen(null), onDelete(deck.id))}
        />
        {bar(
          <>
            <div className="grid grid-cols-[6fr_2fr_2fr] gap-2" data-tour="deck-add">
              <Button className="h-12 text-base font-bold" disabled={!online} onClick={() => onFind("find")}>
                <Search /> Find card
              </Button>
              <Button className="h-12 px-1 [&_svg:not([class*='size-'])]:size-6" disabled={!online} aria-label="Scan a card" title="Scan a card" onClick={() => onFind("scan")}>
                <Camera />
              </Button>
              <Button variant="secondary" className="h-12 px-1 [&_svg:not([class*='size-'])]:size-6" aria-label="My collection" title="Add from My collection" onClick={onPick}>
                <BookmarkCheck />
              </Button>
            </div>
            {!online && <p className="mt-1 text-center text-xs text-muted-foreground">Find card and Scan need internet. My collection works offline.</p>}
          </>
        )}
      </>
    );
  return (
    <div className="space-y-3">
      {!decks.length ? (
        <Card className="mx-auto max-w-xl items-center gap-1 px-4 py-8 text-center text-sm text-muted-foreground" data-decks-empty>
          <DeckMenuIcon className="mb-1 size-20" />
          <p className="font-bold text-foreground">No decks yet</p>
          <p>Make a deck and see which of its cards you have. It never changes your collection.</p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]" data-tour="deck-list">
          {[...decks].sort((a, b) => b.changed - a.changed).map((d) => {
            const cards = deckOrder(withHave(d, index));
            const n = total(d);
            return (
              <Card key={d.id} className="gap-0 overflow-hidden py-0">
                <button type="button" className="flex items-center gap-3 p-2.5 text-left" onClick={() => setOpen(d.id)} data-deck={d.id}>
                  <span className="block w-32 shrink-0"><Cover cards={cards.filter((c) => c.img)} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-bold break-words">{d.name}</span>
                    <span className="block text-xs text-muted-foreground">{d.small ? plural(n, "card") : `${n}/${SIZE} cards`}</span>
                    {n > 0 && <span className="block text-xs text-muted-foreground">You have {sum(cards, "have")}</span>}
                  </span>
                </button>
              </Card>
            );
          })}
        </div>
      )}
      {bar(
        <Button className="h-12 w-full text-base font-bold" onClick={() => setNaming(true)} data-tour="deck-new">
          <Plus /> New deck
        </Button>
      )}
      {naming && (
        <NameDialog
          noun="deck"
          title="New deck"
          action="Create"
          placeholder="e.g. Dragapult ex"
          taken={(n) => taken(n)}
          onClose={() => setNaming(false)}
          onSave={(name) => {
            setNaming(false);
            setOpen(onCreate(name));
          }}
        />
      )}
    </div>
  );
}

function OneDeck({ deck, decks, collection, index, online, taken, onBack, onChange, onCopy, onDelete, onWish, onDetails, onRemoved }) {
  const [query, setQuery] = useState("");
  const [f, setF] = useState(DECK_FILTER);
  const [dialog, setDialog] = useState(null); // "options" | "share" | "sort" | "warnings"
  const [cardId, setCardId] = useState(null);
  const { convert, code } = useCurrency();
  const change = (patch) => setF((x) => ({ ...x, ...patch }));
  const cards = useMemo(() => deckOrder(withHave(deck, index)), [deck, index]);
  const prices = useDeckPrices(deck.cards, f.have === "miss" || f.sort === "price", online);
  const priceOf = (c) => prices.get(`${c.lang}:${c.cardId}|${c.version}`);
  const worth = (c) => {
    const p = priceOf(c);
    return p ? (convert(p.value, p.unit) ?? p.value) : 0;
  };
  const shown = pickDeckCards(cards.filter((c) => matchCard(c, query)), f, worth);
  const n = total(deck);
  const have = sum(cards, "have");
  const warn = warnings(deck);
  const card = cards.find((c) => c.id === cardId);
  // the price of what's missing: in your currency, or one sum per shop currency
  const missing = cards.filter((c) => c.have < c.qty);
  const cost = (() => {
    const by = new Map();
    let without = 0;
    for (const c of missing) {
      const p = priceOf(c);
      if (!p) {
        without += c.qty - c.have;
        continue;
      }
      const v = convert(p.value, p.unit);
      const unit = v === null ? p.unit : code;
      by.set(unit, (by.get(unit) || 0) + (v === null ? p.value : v) * (c.qty - c.have));
    }
    return { text: [...by].map(([unit, v]) => formatMoney(v, unit)).join(" + "), without };
  })();
  const chips = [
    f.have && [HAVE.find(([k]) => k === f.have)[1], { have: "" }],
    f.cat && [SECTIONS.find(([k]) => k === f.cat)[1], { cat: "" }],
    ...f.versions.map((v) => [VERSIONS.find(([k]) => k === v)[1], { versions: f.versions.filter((x) => x !== v) }]),
  ];
  const tile = (c) => <DeckTile key={c.id} card={c} onClick={() => setCardId(c.id)} />;
  const setQty = (c, qty) => {
    const before = deck;
    onChange(deck.id, (d) => setCopies(d, c.id, qty));
    if (qty < 1) {
      setCardId(null);
      onRemoved(c, before);
    }
  };
  return (
    <div className="space-y-3">
      {n > 0 && (
        <SearchBar
          label="Search this deck"
          value={query}
          onChange={setQuery}
          tools={<SortFilterButton count={deckFilters(f)} onClick={() => setDialog("sort")} />}
          below={<FilterChips given={chips} onChange={change} />}
        />
      )}
      <StickyStrip className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="size-11 shrink-0" onClick={onBack} aria-label="Back to all decks">
          <ChevronLeft className="size-6" />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg leading-tight font-extrabold">{deck.name}</h2>
          <p className="text-xs text-muted-foreground" data-deck-count>
            {deck.small ? plural(n, "card") : `${n}/${SIZE} cards`}
            {n > 0 && ` · you have ${have}`}
          </p>
        </div>
        {n > 0 && (
          <Button variant="ghost" size="icon" className="size-11" onClick={() => setDialog("share")} aria-label="Share deck" title="Share deck" data-tour="deck-share">
            <Share2 />
          </Button>
        )}
        <Button variant="ghost" size="icon" className="size-11" onClick={() => setDialog("options")} aria-label="Deck options" title="Deck options" data-tour="deck-options">
          <EllipsisVertical />
        </Button>
      </StickyStrip>

      {warn.length > 0 && (
        <div data-deck-warnings>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setDialog("warnings")}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-amber-100 px-3 text-xs font-bold text-amber-900 dark:bg-amber-900/60 dark:text-amber-100"
          >
            <TriangleAlert className="size-4" /> {plural(warn.length, "warning")}
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
      {f.have === "miss" && missing.length > 0 && (
        <div className="flex max-w-2xl items-center gap-3 rounded-lg border bg-card p-3" data-deck-missing>
          <p className="min-w-0 flex-1 text-sm font-bold">
            {n - have} missing
            <span className="block text-xs font-normal text-muted-foreground">
              {cost.text ? `About ${cost.text}` : online ? "No prices yet" : "Prices need internet once"}
              {cost.text && cost.without > 0 && ` · ${cost.without} without a price`}
            </span>
          </p>
          <Button variant="secondary" className="h-10 font-bold" onClick={() => onWish(missing)}><Heart /> Add to Wishlist</Button>
        </div>
      )}
      {!n ? (
        <Card className="items-center gap-1 px-4 py-8 text-center text-sm text-muted-foreground" data-deck-empty>
          <DeckMenuIcon className="mb-1 size-20" />
          <p className="font-bold text-foreground">No cards yet</p>
          <p>Add cards with the buttons below. Cards you don't have can go in too.</p>
        </Card>
      ) : !shown.length ? (
        <EmptyState title={query.trim() ? `No card matches “${query.trim()}”` : "No cards match your filters"} text="in this deck." data="deck">
          <ClearButtons query={query.trim()} filtered={deckFilters(f) > 0} onClearSearch={() => setQuery("")} onClearFilters={() => setF({ ...DECK_FILTER, sort: f.sort })} />
        </EmptyState>
      ) : f.sort === "deck" ? (
        <DeckSections cards={shown} count={f.have === "miss" ? (c) => c.qty - c.have : undefined}>{tile}</DeckSections>
      ) : (
        <div className={GRID}>{shown.map(tile)}</div>
      )}

      {card && (
        <DeckCardPanel
          card={card}
          deck={deck}
          collection={collection}
          online={online}
          others={decks.filter((d) => d.id !== deck.id && d.cards.some((x) => x.cardId === card.cardId && x.lang === card.lang && x.version === card.version)).map((d) => d.name)}
          onQty={(qty) => setQty(card, qty)}
          onVersion={(version) => {
            const r = setDeckVersion(deck, card.id, version);
            onChange(deck.id, () => r.deck);
            setCardId(r.id);
          }}
          onDetails={() => (setCardId(null), onDetails(card))}
          onSetVersion={() => (setCardId(null), onDetails({ ...card, version: "" }))}
          onClose={() => setCardId(null)}
        />
      )}
      {dialog === "sort" && <DeckSortFilter f={f} shown={sum(shown)} onChange={change} onReset={() => setF(DECK_FILTER)} onClose={() => setDialog(null)} />}
      {dialog === "warnings" && (
        <Panel onClose={() => setDialog(null)} title="Warnings" description="What to check in this deck" hideDescription data="deck-warnings" close>
          <ul className="list-disc space-y-3 pl-5 marker:text-amber-600 dark:marker:text-amber-400">
            {warn.map((w) => (
              <li key={w.title}>
                <p className="font-bold">{w.title}</p>
                {w.text && <p className="text-sm text-muted-foreground">{w.text}</p>}
                {w.list.length > 0 && (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm marker:text-muted-foreground">
                    {w.list.map((t) => <li key={t}>{t}</li>)}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {dialog === "options" && (
        <DeckOptions
          deck={deck}
          taken={taken}
          onSave={(patch) => onChange(deck.id, (d) => ({ ...d, ...patch, changed: Date.now() }))}
          onCopy={() => (setDialog(null), onCopy())}
          onDelete={onDelete}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "share" && <ShareDeck deck={deck} cards={cards} onClose={() => setDialog(null)} />}
    </div>
  );
}
