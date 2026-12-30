import { useState } from "react";
import { PreviewBehind } from "./BlurPreview";
import { BookmarkCheck, BookmarkPlus, ChevronDown, Copy, ExternalLink, GripVertical, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "cn";
import { Field, SelectField } from "./fields";
import { RAR, STYLES, cardLink, qrLink } from "./label";
import { QrLinkField } from "./QrLink";
import Lightbox from "./Lightbox";
import { setCode } from "./setcodes";
import { versionName } from "./versions";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "./Collection";
import { HoldButton } from "./HoldButton";
import { ChoiceBar } from "./ChoiceBar";

// drag (from SortableLabels): ref, style, grip and hold handlers, and how to look:
// compact = folded while any label is dragged, placeholder = the empty slot, overlay = the lifted copy under the finger
export default function LabelEditor({ item, index, tour, open: isOpen, owned, online = true, drag = {}, onToggle, onChange, onDuplicate, onRemove, onFind, onPick, onCollect }) {
  const open = isOpen && !drag.compact;
  const style = STYLES[item.style] || STYLES.classic;
  const set = (key) => (e) => onChange({ [key]: e.target.value });
  const warning = cardLink(item.link).msg;
  const checkUrl = cardLink(item.link).url; // Check link: only a PriceCharting card page
  const [zoom, setZoom] = useState(false);
  // a label with something in it asks first (V 1.12.0); an empty one goes at once (both with Undo)
  const [asking, setAsking] = useState(false);
  const filled = Boolean(item.name || item.link || item.img || item.s1 || item.s2 || item.big || item.small);
  const [noPicture, setNoPicture] = useState(""); // the picture that failed to load, so it is hidden
  const picture = item.img && item.img !== noPicture;
  // Line 2 can hold the set's code instead of its long name ("SCR"); the name is kept to switch back
  const code = setCode(item.lang, item.setId);
  const usingCode = Boolean(code) && item.s1 === code;

  return (
    <Card
      ref={drag.ref}
      style={drag.style}
      className={cn(
        "gap-0 overflow-hidden py-0",
        drag.placeholder && "border-2 border-dashed border-primary/50 bg-transparent shadow-none",
        drag.overlay && "scale-[1.03] cursor-grabbing shadow-xl ring-2 ring-primary"
      )}
    >
      <div data-tour={drag.overlay ? undefined : tour} className={cn("flex items-center gap-1 pr-2", drag.placeholder && "invisible")}>
        {(drag.grip || drag.overlay) && (
          <button
            type="button"
            {...drag.grip}
            className={cn(
              "-mr-1 ml-1 flex h-11 w-7 shrink-0 cursor-grab touch-manipulation items-center justify-center rounded-md select-none [-webkit-touch-callout:none] hover:bg-muted active:cursor-grabbing",
              drag.overlay ? "text-primary" : "text-muted-foreground"
            )}
            aria-label={`Move ${item.name || `label ${index + 1}`}`}
            title="Drag to move (on a phone: hold, then drag)"
            data-noswipe
          >
            <GripVertical className="size-5" />
          </button>
        )}
        {/* The card's picture, saved by Find card. Only shown on screen, never printed. Tap it to see it big */}
        {picture && (
          <button type="button" onClick={() => setZoom(true)} className="-my-1 ml-1.5 flex shrink-0 items-center gap-2 rounded-md p-1.5 hover:bg-muted" aria-label={`View the picture of ${item.name || "this card"}`}>
            <span className="h-11 w-1.5 rounded-full" style={{ background: style.stripe }} />
            <PreviewBehind src={item.img} onError={() => setNoPicture(item.img)} className="h-11 w-8 rounded-sm object-cover" />
          </button>
        )}
        {/* On a phone, holding this row for half a second picks the label up; it slowly darkens while held */}
        <button
          type="button"
          {...drag.hold}
          onClick={() => !drag.justDropped?.() && onToggle()}
          aria-expanded={open}
          className={cn(
            "flex min-w-0 flex-1 touch-manipulation items-center gap-3 rounded-md py-3 text-left transition-colors duration-500 select-none [-webkit-touch-callout:none] active:bg-muted",
            picture || drag.grip || drag.overlay ? "pl-1.5" : "pl-3"
          )}
        >
          {!picture && <span className="h-11 w-1.5 shrink-0 rounded-full" style={{ background: style.stripe }} />}
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{item.name || `Label ${index + 1}`}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {[item.s1, item.qty > 1 && `${item.qty} copies`, qrLink(item.link, Boolean(item.cardId)).url && "QR"].filter(Boolean).join(" · ") || "Tap to fill in"}
            </span>
          </span>
          <ChevronDown className={cn("size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        <Button variant="ghost" size="icon" className="size-11" onClick={onDuplicate} aria-label="Duplicate label" title="Duplicate">
          <Copy />
        </Button>
        <HoldButton variant="ghost" size="icon" className="size-11 text-destructive" onTap={() => (filled ? setAsking(true) : onRemove())} onHold={onRemove} aria-label="Remove label" title={filled ? "Remove (hold to skip the question)" : "Remove"}>
          <Trash2 />
        </HoldButton>
      </div>

      {zoom && <Lightbox src={item.img} name={item.name} caption={[item.s1, item.s2].filter(Boolean).join(" · ")} onClose={() => setZoom(false)} />}

      {open && (
        <div className="grid grid-cols-2 gap-3 border-t p-3">
          <div className="col-span-2">
            {/* Find card, and beside it a card from your collection (works offline too) */}
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Button className="h-11 font-bold" onClick={onFind} disabled={!online}>
                <Search /> Find card
              </Button>
              <Button variant="secondary" className="size-11 [&_svg:not([class*='size-'])]:size-5" onClick={onPick} aria-label="From My collection" title="From My collection" data-pick="collection">
                <BookmarkCheck />
              </Button>
            </div>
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
          <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-1">
            <Field label="Line 2" value={item.s1} onChange={set("s1")} placeholder="Set name" />
            {code && (
              <ChoiceBar
                label="Line 2 shows"
                itemClassName="truncate text-xs"
                value={usingCode}
                options={[
                  [false, "Set name", !item.s1Name && usingCode],
                  [true, `Set code (${code})`, false],
                ]}
                onChange={(forCode) => (forCode ? onChange({ s1: code, s1Name: item.s1 }) : onChange({ s1: item.s1Name || "" }))}
              />
            )}
          </div>
          <Field className="col-span-2 sm:col-span-1" label="Line 3" value={item.s2} onChange={set("s2")} placeholder="Number · year · language" />
          {/* the card's version (versions.js) as a line of its own: off until switched on */}
          {versionName(item.version) && (
            <label className="col-span-2 flex min-h-11 items-center justify-between gap-3 rounded-lg border bg-card px-3 text-sm font-semibold">
              <span className="min-w-0">
                Show version on the label
                <span className="block truncate text-xs font-normal text-muted-foreground">{versionName(item.version)}</span>
              </span>
              <Switch checked={Boolean(item.showVersion)} onCheckedChange={(showVersion) => onChange({ showVersion })} />
            </label>
          )}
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
          {item.cardId ? (
            // V 1.12.7: a label made from a card chooses its QR code's page (PriceCharting, Collectr) or takes your own link
            <QrLinkField className="col-span-2" item={item} online={online} onChange={onChange} />
          ) : (
          <div className="col-span-2">
            {/* V 1.12.5: Check link opens the link typed in the browser, to see that it's the right card */}
            <div className="flex items-end gap-2">
              <Field className="flex-1" label="PriceCharting link (makes the QR code)" type="url" value={item.link || ""} onChange={set("link")} placeholder="https://www.pricecharting.com/game/…" />
              {checkUrl ? (
                <Button asChild variant="outline" size="icon" className="size-11 shrink-0 bg-card">
                  <a href={checkUrl} target="_blank" rel="noreferrer" aria-label="Check link" title="Check link" data-check-link>
                    <ExternalLink />
                  </a>
                </Button>
              ) : (
                <Button variant="outline" size="icon" className="size-11 shrink-0 bg-card" disabled aria-label="Check link" title="Check link" data-check-link>
                  <ExternalLink />
                </Button>
              )}
            </div>
            {warning && <p className="mt-1 text-xs text-destructive">{warning}</p>}
          </div>
          )}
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
      {asking && (
        <ConfirmDialog holdTip title={`Remove “${item.name || `Label ${index + 1}`}”?`} action="Remove" onClose={() => setAsking(false)} onConfirm={() => (setAsking(false), onRemove())}>
          What you filled in goes with it. You can undo it for a few seconds.
        </ConfirmDialog>
      )}
    </Card>
  );
}
