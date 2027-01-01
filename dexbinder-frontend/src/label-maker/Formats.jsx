// A deck's format (V 1.14.10): the row with the chosen format and Change, the drawer with every format, each with a ? that
// shows its rules (in the same drawer, with a way back), and the small label beside a deck's name. Like a binder's type.
import { useState } from "react";
import { Check, ChevronLeft, CircleHelp, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { FormatEmblem } from "./deckIcons";
import { FORMATS, formatOf } from "./formats";
import { Panel } from "./Panel";

export const FormatTag = ({ deck, className }) => {
  const f = formatOf(deck);
  return <span className={cn("inline-block shrink-0 rounded border px-1.5 py-px text-[10px] font-bold whitespace-nowrap text-muted-foreground", className)} data-deck-format={f.id}>{f.tag}</span>;
};

function Rules({ f }) {
  return (
    <div className="space-y-3" data-format-rules={f.id}>
      <div className="flex items-center gap-3">
        <FormatEmblem id={f.id} className="size-14 shrink-0" />
        <p className="text-sm text-muted-foreground">{f.about}</p>
      </div>
      <ul className="list-disc space-y-2 pl-5 text-sm marker:text-primary">
        {f.rules.map((r) => <li key={r}>{r}</li>)}
      </ul>
      {f.link && (
        <a href={f.link[1]} target="_blank" rel="noreferrer" className="flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2 text-sm hover:bg-muted">
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-primary">Official rules</span>
            <span className="block text-xs text-muted-foreground">{f.link[0]}</span>
          </span>
          <ExternalLink className="size-4 shrink-0 text-primary" />
        </a>
      )}
    </div>
  );
}

export function FormatPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(null); // the format whose rules show
  const now = formatOf({ format: value });
  const rules = FORMATS.find((f) => f.id === asked);
  const close = () => (setOpen(false), setAsked(null));
  return (
    <div className="grid gap-1.5" data-format-picker>
      <p className="text-sm font-semibold">Format</p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-xl border-2 border-primary/40 bg-primary/5 p-3 text-left transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        aria-label={`Format: ${now.name}. Change`}
      >
        <FormatEmblem id={now.id} className="size-11 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{now.name}</span>
          <span className="block text-xs text-muted-foreground">{now.hint}</span>
        </span>
        <span className="shrink-0 text-sm font-bold text-primary">Change</span>
      </button>
      {open && (
        <Panel
          title={rules ? rules.name : "Deck format"}
          description={rules ? "The rules for building this deck." : "What this deck is for. You can change it later."}
          onClose={close}
          data="format"
          close
          footer={rules && <Button variant="secondary" className="h-11 w-full font-bold" onClick={() => setAsked(null)}><ChevronLeft /> All formats</Button>}
        >
          {rules ? (
            <Rules f={rules} />
          ) : (
            <div className="grid gap-2" role="radiogroup" aria-label="Deck format">
              {FORMATS.map((f) => (
                <div key={f.id} className={cn("flex items-center rounded-xl border-2 transition-colors", f.id === now.id ? "border-primary bg-primary/5" : "hover:bg-muted")}>
                  <button type="button" role="radio" aria-checked={f.id === now.id} onClick={() => (onChange(f.id), close())} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-2.5 pl-3 text-left" data-format={f.id}>
                    <FormatEmblem id={f.id} className="size-11 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{f.name}</span>
                      <span className="block text-xs text-muted-foreground">{f.hint}</span>
                    </span>
                    {f.id === now.id && <Check className="size-4 shrink-0 text-primary" />}
                  </button>
                  <Button type="button" variant="ghost" size="icon" className="size-12 shrink-0 rounded-full text-muted-foreground" onClick={() => setAsked(f.id)} aria-label={`${f.name}: rules`} title="Rules">
                    <CircleHelp className="size-5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
