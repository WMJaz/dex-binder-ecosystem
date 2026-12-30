// V 1.12.7: the link that makes a label's QR code, for a label made from a card (Find card, My collection): a combo
// box. The arrow lists the card's PriceCharting page and its Collectr page (your fixed ones when you fixed them in a
// card window, marked Modified); the field still takes a link typed or pasted by hand. A tag under it says what
// the QR code opens. A label typed by hand keeps the plain PriceCharting field (LabelEditor).
import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { qrLink } from "./label";
import { chartingFix, defaultLink, isChartingLink, samePage } from "./pricecharting";
import { isCollectrSearch, useCollectr } from "./collectr";

const short = (u) => String(u || "").replace(/^https?:\/\/(www\.)?/, "");
const TAG = {
  pc: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200",
  cl: "bg-teal-100 text-teal-900 dark:bg-teal-400/15 dark:text-teal-200",
  own: "bg-pink-100 text-pink-900 dark:bg-pink-400/15 dark:text-pink-200",
};

const cardKey = (item) => `${item.lang || "en"}/${item.cardId}|${item.version || ""}`;

// The card's two pages: { key, name, url, note (Default | Modified | Search) }
function usePages(item, online) {
  const card = { cardId: item.cardId, lang: item.lang || "en", version: item.version || "", name: item.name };
  const cl = useCollectr(card, online);
  const fixed = chartingFix(item.cardId, item.version || "");
  const made = defaultLink({ cardId: item.cardId, lang: item.lang, setId: item.setId, name: item.name, number: item.number, set: item.setName || item.s1, version: item.version });
  // the page the label started with (Find card's, the collection's), kept when you switch away from it: only for
  // this card and version (the label can get another card later)
  const kept = item.pcLink?.card === cardKey(item) ? item.pcLink.url : "";
  const first = kept || (isChartingLink(item.link) ? item.link : "");
  const pc = fixed || first || made;
  return [
    pc && { key: "pc", name: "PriceCharting page", url: qrLink(pc, true).url || pc, note: fixed ? "Modified" : "Default" },
    cl.url && { key: "cl", name: "Collectr page", url: cl.url, note: cl.modified ? "Modified" : isCollectrSearch(cl.url) ? "Search" : "Default" },
  ].filter(Boolean);
}

export function QrLinkField({ item, online = true, onChange, className }) {
  const pages = usePages(item, online);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef(null);
  const input = useRef(null);
  const id = useId();
  const checked = qrLink(item.link, true);
  const now = pages.find((p) => samePage(p.url, checked.url || item.link));
  const kind = !item.link ? "" : now ? now.key : "own";

  useEffect(() => {
    if (!open) return;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const choose = (p) => {
    // the PriceCharting page the label had is kept, to offer it again after switching to another page
    const keep = isChartingLink(item.link) ? { pcLink: { card: cardKey(item), url: item.link } } : {};
    onChange({ ...keep, link: p.url });
    setOpen(false);
    input.current?.focus();
  };
  const onKey = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true), setActive(0);
      setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + pages.length) % pages.length);
    } else if (e.key === "Enter" && open && pages[active]) {
      e.preventDefault();
      choose(pages[active]);
    } else if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className={className}>
      <div className="flex items-end gap-2">
        <div ref={box} className="relative min-w-0 flex-1">
          <label htmlFor={`${id}-in`} className="mb-1.5 block text-xs font-semibold text-muted-foreground">
            QR code link
          </label>
          <div className="flex h-11 items-center rounded-md border border-input bg-card focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/40">
            <Input
              ref={input}
              id={`${id}-in`}
              type="url"
              role="combobox"
              aria-expanded={open}
              aria-controls={`${id}-list`}
              aria-autocomplete="none"
              aria-activedescendant={open && active >= 0 ? `${id}-o${active}` : undefined}
              value={item.link || ""}
              onChange={(e) => onChange({ link: e.target.value })}
              onKeyDown={onKey}
              placeholder="Choose a page, or paste a link"
              className="h-full flex-1 border-0 bg-transparent text-base text-ellipsis shadow-none focus-visible:ring-0 md:text-sm dark:bg-transparent"
              data-qr-link
            />
            <button
              type="button"
              onClick={() => (setOpen((o) => !o), setActive(-1))}
              aria-label="Choose a page"
              aria-expanded={open}
              aria-controls={`${id}-list`}
              disabled={!pages.length}
              className="grid h-full w-11 shrink-0 place-items-center border-l text-muted-foreground hover:text-foreground disabled:opacity-40"
              data-qr-pages
            >
              <ChevronDown className={cn("size-5 transition-transform duration-200", open && "rotate-180")} />
            </button>
          </div>
          {open && (
            <div id={`${id}-list`} role="listbox" aria-label="The card's pages" className="absolute top-full right-0 left-0 z-30 mt-1.5 rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-lg" data-qr-list>
              {pages.map((p, i) => (
                <button
                  key={p.key}
                  id={`${id}-o${i}`}
                  type="button"
                  role="option"
                  aria-selected={kind === p.key}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(p)}
                  className={cn("flex w-full items-start gap-2.5 rounded-md p-2.5 text-left", active === i ? "bg-muted" : "hover:bg-muted")}
                  data-qr-option={p.key}
                >
                  <span className="w-4 shrink-0 pt-0.5 text-primary">{kind === p.key && <Check className="size-4" />}</span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
                      {p.name}
                      <span className="rounded-full border px-1.5 text-[11px] font-bold text-muted-foreground">{p.note}</span>
                    </span>
                    <span className="mt-0.5 block text-xs break-all text-muted-foreground">{short(p.url)}</span>
                  </span>
                </button>
              ))}
              <p className="mt-1 border-t px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">Or type or paste your own link in the field.</p>
            </div>
          )}
        </div>
        {checked.url ? (
          <Button asChild variant="outline" size="icon" className="size-11 shrink-0 bg-card">
            <a href={checked.url} target="_blank" rel="noreferrer" aria-label="Check link" title="Check link" data-check-link>
              <ExternalLink />
            </a>
          </Button>
        ) : (
          <Button variant="outline" size="icon" className="size-11 shrink-0 bg-card" disabled aria-label="Check link" title="Check link" data-check-link>
            <ExternalLink />
          </Button>
        )}
      </div>
      {checked.msg ? (
        <p className="mt-1 text-xs text-destructive">{checked.msg}</p>
      ) : (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground" data-qr-kind={kind || "none"}>
          {kind === "pc" && <><span className={cn("rounded-full px-2 py-0.5 font-bold", TAG.pc)}>PriceCharting</span> the QR code opens the card's page</>}
          {kind === "cl" && <><span className={cn("rounded-full px-2 py-0.5 font-bold", TAG.cl)}>Collectr</span> the QR code opens the card's {now?.note === "Search" ? "search page" : "page"}</>}
          {kind === "own" && <><span className={cn("rounded-full px-2 py-0.5 font-bold", TAG.own)}>Your own link</span> the QR code opens it</>}
          {!kind && "No link: the label prints without a QR code."}
        </p>
      )}
    </div>
  );
}
