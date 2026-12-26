// The card windows' "Where to find" tab (the card window and Find card): the booster packs of the card's set (from
// TCGdex), then every deck, box or collection, promo and Prize Pack that held the same card in any version, from the
// lists built from Bulbapedia and saved on the app's site (where.js), newest first in each kind, 3 at a time. Credit to Bulbapedia at the bottom (CC BY-NC-SA).
// Names, kinds and dates only: no product photos (they carry the Pokémon logo).
import { useEffect, useRef, useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabLoading } from "./LoadingScreen";
import { ProductDrawing, ProductThumb } from "./ProductArt";
import { cn } from "cn";
import { SetArt, artOf, useSetLogos } from "./SetArt";
import { versionsOf } from "./versions";
import { KIND_NAMES, WIKI_PAGE, loadWhere, whereFor } from "./where";

const SHOWN = 3; // each kind shows 3, then "Show all"
export const CREDIT = "https://bulbapedia.bulbagarden.net/wiki/Bulbapedia:Copyrights";

// A Bulbapedia page's address ("Scarlet & Violet TCG Series merchandise#Mimikyu ex Box")
export function pageLink(page) {
  const [title, anchor] = String(page).split("#");
  const part = (s) => encodeURIComponent(s.trim().replace(/ /g, "_"));
  return WIKI_PAGE + part(title) + (anchor ? `#${part(anchor)}` : "");
}
const dateText = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

// Sets whose cards don't come in booster packs, and what to say instead
function notInPacks(setId, setName) {
  if (/Promos?$/i.test(setName || "") || /^(miscp|basep|np|dpp|hgssp|bwp|xyp|smp|swshp|svp|mep)$/.test(setId || "")) return "A promo card: it isn't sold in booster packs. Where it came from is below.";
  if (/^\d{4}[a-z]+$/.test(setId || "") || /McDonald/i.test(setName || "")) return "From McDonald's Happy Meal packs, not booster packs.";
  if (/^tk-/.test(setId || "") || /trainer kit/i.test(setName || "")) return "From a Trainer Kit, not booster packs.";
  if (/^(sve|mee|fut2020)$/.test(setId || "")) return "Not sold in booster packs.";
  return "";
}

// The phone's tab row: full names, sliding sideways when they don't fit
export function TabRow({ tabs, value, onChange, label = "Show" }) {
  const row = useRef(null);
  // keep the chosen tab in view (it may be past the edge)
  useEffect(() => {
    const on = row.current?.querySelector('[aria-selected="true"]');
    on?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [value]);
  return (
    <div ref={row} role="tablist" aria-label={label} className="flex gap-0.5 overflow-x-auto rounded-full border bg-card p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-tabrow>
      {tabs.map(([v, name]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          onClick={() => onChange(v)}
          className={cn("h-9 shrink-0 rounded-full px-3 text-[13px] font-semibold tracking-tight whitespace-nowrap transition-colors", value === v ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted")}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

// card: { name, cardId, setId, set (its set's name), number, lang }; raw: its TCGdex details (versions, attacks)
export default function WhereToFind({ card, raw, online = true, footerClass = "", loadingClass = "" }) {
  const logos = useSetLogos();
  const ja = card.lang === "ja";
  const [state, setState] = useState({ status: "loading" }); // loading | done (list, built) | error (message)
  const [again, setAgain] = useState(0);
  const [open, setOpen] = useState({}); // kinds showing everything
  const rawId = raw?.id || "";
  useEffect(() => {
    if (ja) return;
    let live = true;
    setState({ status: "loading" });
    loadWhere()
      .then(
        async (where) => {
          try {
            const list = await whereFor(card, raw, where);
            if (live) setState({ status: "done", list, built: where.built });
          } catch (e) {
            if (live) setState({ status: "error", match: true, message: String(e?.message || e) });
          }
        },
        (e) => live && setState({ status: "error", message: String(e?.message || e) })
      );
    return () => {
      live = false;
    };
  }, [card.cardId, card.name, rawId, again, ja]); // eslint-disable-line react-hooks/exhaustive-deps

  const versions = raw ? versionsOf(raw).map((v) => v.name).filter(Boolean) : [];
  const packsNote = notInPacks(card.setId, card.set);
  const own = String(card.cardId || "").startsWith(`${card.setId}-`) ? card.cardId.slice(card.setId.length + 1) : card.number;
  const search = `https://bulbapedia.bulbagarden.net/w/index.php?search=${encodeURIComponent(`${card.name} (${card.set || ""} ${String(own || "").replace(/^0+(?=\d)/, "")})`)}`;
  const kinds = state.status === "done" ? [0, 1, 2, 3].map((k) => [k, state.list.filter((e) => e.kind === k)]).filter(([, l]) => l.length) : [];

  // Loading: the whole tab is the loading screen, like the price tabs (a skeleton of this tab under the binder).
  // loadingClass (from the window) stretches it over the window's padding, edge to edge.
  if (!ja && state.status === "loading")
    return (
      <div className={cn("relative min-h-80 flex-1", loadingClass)} data-where>
        <TabLoading kind="where" />
      </div>
    );

  return (
    <div className="flex flex-1 flex-col gap-4 p-1" data-where>
      {/* Booster packs (TCGdex): the set's logo, the versions in packs, or why it isn't in packs */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-muted-foreground">Booster packs</h3>
        <div className="flex items-center gap-3 rounded-lg border p-3">
          {/* A drawn booster pack with the set's own logo (TCGdex) on its front */}
          <span className="relative flex h-[76px] w-[60px] shrink-0 items-center justify-center" data-thumb="pack">
            <ProductDrawing kind="pack" className="absolute inset-0 size-full" />
            <span className="relative flex w-[46px] items-center justify-center [&_img]:h-auto [&_img]:max-h-9 [&_img]:w-full [&>*]:w-full [&>*]:max-w-full">
              <SetArt art={artOf(logos, { setId: card.setId, lang: card.lang })} name={card.set || "Set"} setId={card.setId} lang={card.lang} />
            </span>
          </span>
          <div className="min-w-0 flex-1 text-sm">
            {packsNote ? (
              <p>{packsNote}</p>
            ) : (
              <>
                <p className="font-semibold">{card.set ? `${card.set} booster packs` : "Its set's booster packs"}</p>
                {versions.length > 0 && (
                  <p className="text-muted-foreground">
                    Comes as {versions.join(", ")}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">These packs also come in booster boxes, Elite Trainer Boxes and blisters.</p>
              </>
            )}
          </div>
        </div>
      </section>

      {ja ? (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Decks, boxes and promos for Japanese cards are coming later.</p>
      ) : state.status === "error" ? (
        <div className="space-y-2 rounded-lg border p-3 text-sm" role="alert">
          <p>
            {state.match
              ? "The lists are here, but this card couldn't be looked up in them."
              : !online || state.message === "offline"
                ? "Where to find needs internet the first time. Open it again once you're online."
                : state.message === "not ready"
                  ? "The decks, boxes and promos lists aren't ready yet. Try again later."
                  : "The decks, boxes and promos lists couldn't be loaded right now."}
          </p>
          {online && state.message && !["offline", "not ready"].includes(state.message) && (
            <p className="text-xs break-words text-muted-foreground" data-details>Details: {state.message}</p>
          )}
          {(online || state.message === "offline") && (
            <Button variant="outline" className="h-10" onClick={() => setAgain((n) => n + 1)}>
              <RefreshCw /> Try again
            </Button>
          )}
        </div>
      ) : (
        <>
          {!kinds.length && <p className="text-sm text-muted-foreground">No decks, boxes, promos or Prize Packs listed for this card yet.</p>}
          {kinds.map(([k, list]) => {
            const all = open[k] || list.length <= SHOWN + 1;
            return (
              <section key={k} className="space-y-2" data-kind={k}>
                <h3 className="text-xs font-semibold text-muted-foreground">
                  {KIND_NAMES[k]} <span className="font-normal">· {list.length}</span>
                </h3>
                <ul className="divide-y overflow-hidden rounded-lg border">
                  {(all ? list : list.slice(0, SHOWN)).map((e, i) => (
                    <li key={`${e.name}|${e.version}|${e.via?.set || ""}|${i}`}>
                      <a href={e.page ? pageLink(e.page) : search} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted" data-product>
                        <ProductThumb entry={e} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm leading-snug font-semibold">{e.name}</span>
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            {e.version && <span className="rounded-full bg-gold/25 px-2 py-px font-semibold text-foreground">{e.version}</span>}
                            {e.date && <span>{dateText(e.date)}</span>}
                            {e.via && (
                              <span>
                                as {e.via.set} #{e.via.number}
                              </span>
                            )}
                          </span>
                        </span>
                        <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
                      </a>
                    </li>
                  ))}
                </ul>
                {!all && (
                  <Button variant="ghost" className="h-9 w-full font-semibold" onClick={() => setOpen((o) => ({ ...o, [k]: true }))}>
                    Show all {list.length}
                  </Button>
                )}
              </section>
            );
          })}
        </>
      )}

      {/* The same footer as the price tabs: a bar at the bottom of the tab, edge to edge, the credit on the left and the
          site's link on the right. Short lists push it down (mt-auto), long ones scroll under it (sticky). footerClass
          (from the window) stretches it over the window's padding. */}
      <div className={cn("sticky bottom-0 mt-auto flex min-h-10 shrink-0 items-center justify-between gap-3 border-t bg-background", footerClass)} data-where-footer>
        <p className="min-w-0 py-2 text-[11px] text-muted-foreground">
          From{" "}
          <a href={CREDIT} target="_blank" rel="noreferrer" className="underline underline-offset-2">
            Bulbapedia (CC BY-NC-SA)
          </a>
          {state.status === "done" && state.built ? `, updated ${new Date(state.built).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : ""}
        </p>
        <a
          href={search}
          target="_blank"
          rel="noreferrer"
          aria-label="See every product on Bulbapedia"
          className="flex shrink-0 items-center gap-1 py-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Open in browser <ExternalLink className="size-3.5" />
        </a>
      </div>
    </div>
  );
}
