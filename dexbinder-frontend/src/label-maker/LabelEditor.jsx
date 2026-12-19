import { useState } from "react";
import { BookmarkPlus, ChevronDown, Copy, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "cn";
import { Field, SelectField } from "./fields";
import { RAR, STYLES, cardLink } from "./label";
import Lightbox from "./Lightbox";

export default function LabelEditor({ item, index, open, owned, online = true, onToggle, onChange, onDuplicate, onRemove, onFind, onCollect }) {
  const style = STYLES[item.style] || STYLES.classic;
  const set = (key) => (e) => onChange({ [key]: e.target.value });
  const warning = cardLink(item.link).msg;
  const [zoom, setZoom] = useState(false);
  const [noPicture, setNoPicture] = useState(""); // the picture that failed to load, so it is hidden
  const picture = item.img && item.img !== noPicture;

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex items-center gap-1 pr-2">
        {/* The card's picture, saved by Find card. Only shown on screen, never printed. Tap it to see it big */}
        {picture && (
          <button type="button" onClick={() => setZoom(true)} className="-my-1 ml-1.5 flex shrink-0 items-center gap-2 rounded-md p-1.5 hover:bg-muted" aria-label={`View the picture of ${item.name || "this card"}`}>
            <span className="h-11 w-1.5 rounded-full" style={{ background: style.stripe }} />
            <img src={item.img} alt="" onError={() => setNoPicture(item.img)} className="h-11 w-8 rounded-sm object-cover" />
          </button>
        )}
        <button type="button" onClick={onToggle} aria-expanded={open} className={cn("flex min-w-0 flex-1 items-center gap-3 py-3 text-left", picture ? "pl-1.5" : "pl-3")}>
          {!picture && <span className="h-11 w-1.5 shrink-0 rounded-full" style={{ background: style.stripe }} />}
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{item.name || `Label ${index + 1}`}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {[item.s1, item.qty > 1 && `${item.qty} copies`, cardLink(item.link).url && "QR"].filter(Boolean).join(" · ") || "Tap to fill in"}
            </span>
          </span>
          <ChevronDown className={cn("size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        <Button variant="ghost" size="icon" className="size-11" onClick={onDuplicate} aria-label="Duplicate label" title="Duplicate">
          <Copy />
        </Button>
        <Button variant="ghost" size="icon" className="size-11 text-destructive" onClick={onRemove} aria-label="Remove label" title="Remove">
          <Trash2 />
        </Button>
      </div>

      {zoom && <Lightbox src={item.img} name={item.name} caption={[item.s1, item.s2].filter(Boolean).join(" · ")} onClose={() => setZoom(false)} />}

      {open && (
        <div className="grid grid-cols-2 gap-3 border-t p-3">
          <div className="col-span-2">
            <Button className="h-11 w-full font-bold" onClick={onFind} disabled={!online}>
              <Search /> Find card
            </Button>
            {!online && <p className="mt-1 text-center text-xs text-muted-foreground">Find card needs internet. You can still type the card in yourself.</p>}
          </div>
          <div className="col-span-2">
            <Button variant="secondary" className="h-11 w-full font-bold" onClick={onCollect} disabled={!item.name.trim()}>
              <BookmarkPlus /> Add to my collection
            </Button>
            <p className="mt-1 text-center text-xs text-muted-foreground">
              {!item.name.trim() ? "Fill in the card name first." : owned ? `You have ${owned} in your collection.` : "Goes to My Binder (All collection) and My Dex."}
            </p>
          </div>
          <Field className="col-span-2" label="Card name" value={item.name} onChange={set("name")} placeholder="e.g. Umbreon VMAX" />
          <Field className="col-span-2 sm:col-span-1" label="Line 2" value={item.s1} onChange={set("s1")} placeholder="Set name" />
          <Field className="col-span-2 sm:col-span-1" label="Line 3" value={item.s2} onChange={set("s2")} placeholder="Number · year · language" />
          <SelectField className="col-span-2" label="Rarity (box on the right)" value={item.rarity} onChange={set("rarity")}>
            {Object.entries(RAR).map(([k, v]) => (
              <option key={k} value={k}>{v.n}{v.ab ? ` (${v.ab})` : ""}</option>
            ))}
          </SelectField>
          {item.rarity === "custom" && (
            <>
              <Field label="Box: big text" value={item.big} onChange={set("big")} placeholder="e.g. #1" />
              <Field label="Box: small text" value={item.small} onChange={set("small")} placeholder="e.g. FAVORITE" />
            </>
          )}
          <div className="col-span-2">
            <Field label="PriceCharting link (makes the QR code)" type="url" value={item.link || ""} onChange={set("link")} placeholder="https://www.pricecharting.com/game/…" />
            {warning && <p className="mt-1 text-xs text-destructive">{warning}</p>}
          </div>
          <Field className="col-span-2" label="Note at the bottom (leave empty to hide)" value={item.note} onChange={set("note")} placeholder="e.g. Ungraded" />
          <SelectField label="Style" value={item.style} onChange={set("style")}>
            {Object.entries(STYLES).map(([k, v]) => <option key={k} value={k}>{v.n}</option>)}
          </SelectField>
          <Field
            label="Copies (1–40)"
            inputMode="numeric"
            maxLength={2}
            value={item.qty}
            onChange={(e) => onChange({ qty: e.target.value.replace(/\D/g, "").slice(0, 2) })}
            onBlur={() => onChange({ qty: Math.max(1, Math.min(40, +item.qty || 1)) })}
          />
        </div>
      )}
    </Card>
  );
}
