import { useEffect, useRef, useState } from "react";
import { ExternalLink, Minus, Plus, Tag, Trash2, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "cn";
import { Field } from "./fields";
import { ALL_NAME } from "./collection";
import Lightbox from "./Lightbox";

// A card's picture with a loading shimmer. No picture (or a broken one) shows the name instead.
export function CardImage({ src, name, number, plain }) {
  const [state, setState] = useState(src ? "loading" : "none");
  const img = useRef(null);
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth) setState("ok");
  }, []);
  if (state === "none") {
    if (plain) return <span className="foil block size-full opacity-30" />; // too small for a name: a plain card
    return (
      <span className="flex size-full flex-col items-center justify-center gap-1 p-1.5 text-center">
        <span className="line-clamp-3 text-[11px] leading-tight font-bold">{name || "Card"}</span>
        {number && <span className="text-[10px] text-muted-foreground">#{number}</span>}
      </span>
    );
  }
  return (
    <>
      {state === "loading" && <span className="absolute inset-0 animate-pulse bg-foreground/10" />}
      <img
        ref={img}
        src={src}
        alt=""
        loading="lazy"
        onLoad={() => setState("ok")}
        onError={() => setState("none")}
        className={cn("size-full object-contain transition-opacity duration-300", state === "ok" ? "opacity-100" : "opacity-0")}
      />
    </>
  );
}

// One card in a grid. Missing cards (My Dex) are greyed out.
export function CardTile({ card, onClick, missing, selected }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} aria-pressed={selected} className="flex min-w-0 flex-col gap-1 text-left disabled:cursor-default">
      <span
        className={cn(
          "relative block aspect-[63/88] w-full overflow-hidden rounded-md border bg-muted",
          missing && "opacity-35 grayscale",
          selected && "ring-3 ring-primary"
        )}
      >
        <CardImage key={card.img} src={card.img} name={card.name} number={card.number} />
        {card.qty > 1 && <span className="absolute top-1 right-1 rounded-full bg-foreground px-1.5 text-[11px] font-bold text-background">×{card.qty}</span>}
        {selected && <span className="absolute inset-0 flex items-start justify-start bg-primary/15 p-1"><span className="rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">✓</span></span>}
      </span>
      <span className={cn("truncate text-xs font-semibold", missing && "text-muted-foreground")}>{card.name}</span>
      <span className="-mt-1 truncate text-[11px] text-muted-foreground">{missing ? `#${card.number} · Missing` : [card.number && `#${card.number}`, card.set].filter(Boolean).join(" · ")}</span>
    </button>
  );
}

export function CardGrid({ children }) {
  return <div className="grid grid-cols-3 gap-x-2.5 gap-y-3 sm:grid-cols-4 lg:grid-cols-6">{children}</div>;
}

// The details of one card you own: copies, binders, make a label, remove
export function CardSheet({ card, binders, binderId, onClose, onQty, onBinder, onLabel, onRemove, onLeaveBinder }) {
  const [confirm, setConfirm] = useState(false);
  const [zoom, setZoom] = useState(false);
  const inside = binders.find((b) => b.id === binderId);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="max-h-[92dvh] gap-4 overflow-y-auto p-4 sm:p-6">
        <div className="flex gap-4 pr-6">
          {card.img ? (
            <button
              type="button"
              onClick={() => setZoom(true)}
              className="group relative block aspect-[63/88] w-28 shrink-0 cursor-zoom-in overflow-hidden rounded-md border bg-muted sm:w-36"
              aria-label={`View the picture of ${card.name} bigger`}
            >
              <CardImage key={card.img} src={card.img} name={card.name} number={card.number} />
              <span className="absolute right-1 bottom-1 rounded-full bg-black/60 p-1 text-white">
                <ZoomIn className="size-3.5" />
              </span>
            </button>
          ) : (
            <span className="relative block aspect-[63/88] w-28 shrink-0 overflow-hidden rounded-md border bg-muted sm:w-36">
              <CardImage src="" name={card.name} number={card.number} />
            </span>
          )}
          <div className="min-w-0 space-y-1">
            <DialogTitle className="text-lg leading-tight font-extrabold">{card.name}</DialogTitle>
            <DialogDescription className="text-sm">{card.set || "No set"}</DialogDescription>
            {card.s2 && <p className="text-xs text-muted-foreground">{card.s2}</p>}
            {card.link && (
              <a href={card.link} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary underline-offset-4 hover:underline">
                PriceCharting <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border p-2 pl-3">
          <span className="text-sm font-semibold">Copies you have</span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="size-10" disabled={card.qty <= 1} onClick={() => onQty(card.qty - 1)} aria-label="One copy less">
              <Minus />
            </Button>
            <span className="w-9 text-center text-lg font-bold tabular-nums" aria-live="polite">{card.qty}</span>
            <Button variant="outline" size="icon" className="size-10" disabled={card.qty >= 999} onClick={() => onQty(card.qty + 1)} aria-label="One copy more">
              <Plus />
            </Button>
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">Binders</p>
          <label className="flex min-h-10 items-center gap-3 text-sm text-muted-foreground">
            <input type="checkbox" checked disabled className="size-5 accent-primary" /> {ALL_NAME} (always)
          </label>
          {binders.map((b) => (
            <label key={b.id} className="flex min-h-10 items-center gap-3 text-sm">
              <input type="checkbox" className="size-5 accent-primary" checked={b.cards.includes(card.id)} onChange={(e) => onBinder(b.id, e.target.checked)} />
              <span className="truncate">{b.name}</span>
            </label>
          ))}
          {!binders.length && <p className="text-xs text-muted-foreground">Make a binder in My Binder to sort your cards.</p>}
        </div>

        {zoom && <Lightbox src={card.img} name={card.name} caption={[card.set, card.s2].filter(Boolean).join(" · ")} onClose={() => setZoom(false)} />}

        <div className="grid gap-2">
          <Button className="h-11 font-bold" onClick={onLabel}>
            <Tag /> Make a label for this card
          </Button>
          {inside && (
            <Button variant="secondary" className="h-11" onClick={onLeaveBinder}>
              Take out of “{inside.name}”
            </Button>
          )}
          {confirm ? (
            <div className="space-y-2 rounded-lg border border-destructive/40 p-3">
              <p className="text-sm">Remove this card from your collection? It also leaves every binder and My Dex.</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" className="h-11" onClick={() => setConfirm(false)}>Keep it</Button>
                <Button variant="destructive" className="h-11 font-bold" onClick={onRemove}>Remove</Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" className="h-11 text-destructive" onClick={() => setConfirm(true)}>
              <Trash2 /> Remove from collection
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Asks for a binder name (new binder, or rename)
export function NameDialog({ title, initial = "", action, taken, onSave, onClose }) {
  const [name, setName] = useState(initial);
  const [tried, setTried] = useState(false);
  const clean = name.trim();
  const error = !clean ? "Type a name." : clean.length > 40 ? "Keep it to 40 letters or fewer." : taken(clean) ? "You already have a binder with that name." : "";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="top-[30%] gap-4 p-4 sm:p-6">
        <DialogTitle className="font-extrabold">{title}</DialogTitle>
        <DialogDescription className="sr-only">Type the binder's name.</DialogDescription>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            if (!error) onSave(clean);
          }}
        >
          <Field label="Binder name" value={name} autoFocus maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Eeveelutions, For trade" error={tried ? error : ""} />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="h-11" onClick={onClose}>Cancel</Button>
            <Button className="h-11 font-bold">{action}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDialog({ title, children, action, onConfirm, onClose }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-4 p-4 sm:p-6">
        <DialogTitle className="font-extrabold">{title}</DialogTitle>
        <DialogDescription>{children}</DialogDescription>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-11" onClick={onClose}>Cancel</Button>
          <Button variant="destructive" className="h-11 font-bold" onClick={onConfirm}>{action}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// A thin bar showing how much of a set you have
export function Progress({ have, total }) {
  const pct = total ? Math.min(100, Math.round((have / total) * 100)) : 0;
  return (
    <span className="block h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={have}>
      <span className="foil block h-full rounded-full" style={{ width: `${pct}%` }} />
    </span>
  );
}
