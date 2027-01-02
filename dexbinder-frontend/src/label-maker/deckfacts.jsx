// What a deck needs to know of its cards (stage, kind, legality), from the card database, and the button that says
// how the check went (V 1.14.17: also on a shared deck's page). "No warnings" only when every card has a real answer:
// a question that failed (the internet dropped) is never saved as an answer.
import { useEffect, useRef, useState } from "react";
import { ChevronRight, CircleCheck, Loader2, TriangleAlert, WifiOff } from "lucide-react";
import { cn } from "cn";
import { Panel } from "./Panel";
import { getCard } from "./cardstore";
import { factsKnown, playOf, warnings } from "./decks";
import { formatOf } from "./formats";

const OLD = 14 * 24 * 3600 * 1000; // asked again after 14 days: legality changes with each rotation
const RETRY = 20_000;
const byName = new Map(); // a Trainer's or special Energy's name → whether any print of it is legal: an older print is too
// where: "standard" | "expanded". → true | false, null when the database doesn't say. Throws when it can't be asked
async function legalNow(raw, where) {
  const own = raw.legal && typeof raw.legal === "object" ? Boolean(raw.legal[where]) : null;
  const name = `${where}:${raw.name}`;
  if (own !== false || raw.category === "Pokemon") return own;
  if (!byName.has(name)) {
    const ask = fetch(`https://api.tcgdex.net/v2/en/cards?name=${encodeURIComponent(`eq:${raw.name}`)}&legal.${where}=true&pagination:page=1&pagination:itemsPerPage=1`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((list) => (Array.isArray(list) ? list.length > 0 : Promise.reject(new Error("no list"))));
    byName.set(name, ask);
    ask.catch(() => byName.delete(name));
  }
  return byName.get(name);
}

// Asks a few cards at a time; the answers go to onFacts(deck id, Map("en:sv01-001" → facts)) and stay with the deck.
// → "done" | "checking" | "off" (some cards couldn't be checked)
export function useDeckFacts(deck, online, onFacts) {
  const asked = useRef(new Set());
  const tries = useRef(new Map());
  const timers = useRef(new Set());
  const [round, setRound] = useState(0);
  const next = () => setRound((n) => n + 1);
  const key = (c) => `${c.lang}:${c.cardId}:${online}`;
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);
  useEffect(() => {
    if (!deck) return;
    const todo = deck.cards.filter((c) => (!c.play || !factsKnown(c) || Date.now() - c.play.at > OLD) && !asked.current.has(key(c))).slice(0, 6);
    if (!todo.length) return;
    let live = true;
    Promise.all(
      todo.map(async (c) => {
        try {
          const raw = await getCard(c.cardId, c.lang);
          const legal = raw && c.lang !== "ja" ? await Promise.all([legalNow(raw, "standard"), legalNow(raw, "expanded")]) : [null, null];
          return raw && [`${c.lang}:${c.cardId}`, { ...playOf(raw, ...legal), rarityName: String(raw.rarity || "") }];
        } catch {
          return null; // not an answer: asked again below, and when the internet is back or the deck is opened again
        }
      })
    ).then((got) => {
      if (!live) return;
      todo.forEach((c, i) => {
        const k = key(c);
        asked.current.add(k);
        const n = (tries.current.get(k) || 0) + 1;
        if (got[i] || !online || n > 3) return;
        tries.current.set(k, n);
        const t = setTimeout(() => (timers.current.delete(t), asked.current.delete(k), next()), RETRY);
        timers.current.add(t);
      });
      const facts = new Map(got.filter(Boolean));
      if (facts.size) onFacts(deck.id, facts);
      next();
    });
    return () => {
      live = false;
    };
  }, [deck, online, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const unknown = deck && formatOf(deck).size ? deck.cards.filter((c) => !factsKnown(c)) : [];
  return !unknown.length ? "done" : online && unknown.some((c) => !asked.current.has(key(c))) ? "checking" : "off";
}

const PILL = "h-9 w-fit items-center gap-1.5 rounded-full px-3 text-xs font-bold";
// deck: null while a shared deck's cards load. state: useDeckFacts' answer. shared: someone else's deck
export function DeckCheck({ deck, state, shared }) {
  const [open, setOpen] = useState(false);
  const warn = deck ? warnings(deck, shared) : [];
  if (deck && !deck.cards.length) return null;
  if (!warn.length) {
    const [Icon, text, look] =
      state === "done"
        ? [CircleCheck, "No warnings", "bg-emerald-600/15 text-emerald-800 dark:text-emerald-300"]
        : state === "checking"
          ? [Loader2, "Checking…", "bg-muted text-muted-foreground"]
          : [WifiOff, "Not checked", "bg-muted text-muted-foreground"];
    return (
      <p className={cn("flex", PILL, look)} role="status" {...(state === "done" ? { "data-deck-fine": true } : { "data-deck-unchecked": state })}>
        <Icon className={cn("size-4", state === "checking" && "animate-spin")} /> {text}
      </p>
    );
  }
  return (
    <div data-deck-warnings>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={cn("inline-flex", PILL, "bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-100")}>
        <TriangleAlert className="size-4" /> {warn.length} warning{warn.length === 1 ? "" : "s"}
        <ChevronRight className="size-4" />
      </button>
      {open && (
        <Panel onClose={() => setOpen(false)} title="Warnings" description="What to check in this deck" hideDescription data="deck-warnings" close>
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
          {state !== "done" && <p className="mt-3 text-xs text-muted-foreground" role="status">{state === "checking" ? "Still checking the other cards…" : "Some cards couldn't be checked."}</p>}
        </Panel>
      )}
    </div>
  );
}
