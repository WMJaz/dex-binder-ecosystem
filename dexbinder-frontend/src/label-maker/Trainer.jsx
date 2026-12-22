import { useId, useState } from "react";
import { AlertCircle, Pencil, User } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

// The Trainer name: not an account, just whose binder this is. Saved in this browser only, and it goes inside
// every backup file, so the collection shows up as yours on another device.
// Rules: letters and numbers only (no spaces or symbols), 3 to 20 characters.

const KEY = "dexTrainer";
const MAX = 20;
const MIN = 3;
const OK = /^[A-Za-z0-9]{3,20}$/;

export const validTrainer = (name) => typeof name === "string" && OK.test(name);
// The two letters in the circle
const initials = (name) => (name || "").slice(0, 2).toUpperCase();

export function loadTrainer() {
  try {
    const name = localStorage.getItem(KEY);
    return validTrainer(name) ? name : "";
  } catch {
    return "";
  }
}

export function saveTrainer(name) {
  try {
    if (name) localStorage.setItem(KEY, name);
    else localStorage.removeItem(KEY);
  } catch {}
}
export const TRAINER_KEY = KEY;

// The round avatar. No name: a dashed circle with a person.
export function TrainerAvatar({ name, className }) {
  return name ? (
    <span aria-hidden="true" className={cn("flex size-10 shrink-0 items-center justify-center rounded-full bg-gold font-extrabold text-[#3a2a00]", className)}>
      {initials(name)}
    </span>
  ) : (
    <span aria-hidden="true" className={cn("flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-input bg-muted text-muted-foreground", className)}>
      <User className="size-[45%]" />
    </span>
  );
}

// The very bottom of the sidebar: your Trainer name, or an invite to add one
export function TrainerFooter({ name, onClick }) {
  return (
    <div className="mt-auto border-t px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <button type="button" onClick={onClick} data-tour="trainer" className="flex min-h-14 w-full items-center gap-3 rounded-lg px-2 text-left transition-colors hover:bg-muted">
        <TrainerAvatar name={name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{name || "Add your Trainer name"}</span>
          <span className="block text-xs text-muted-foreground">{name ? "Trainer" : "Goes with your backups"}</span>
        </span>
        <Pencil className="size-4 shrink-0 text-muted-foreground" aria-label={name ? "Change" : undefined} />
      </button>
    </div>
  );
}

// The name box. Spaces and symbols can't be typed in: they are dropped, and a short message says why.
export function useTrainerField(start = "") {
  const [value, setValue] = useState(start);
  const [error, setError] = useState("");
  const change = (raw) => {
    const clean = raw.replace(/[^A-Za-z0-9]/g, "");
    if (clean !== raw) setError(/\s/.test(raw) ? "Spaces aren't allowed." : "Only letters and numbers. Symbols aren't allowed.");
    else if (raw.length > MAX) setError(`${MAX} characters at most.`);
    else setError("");
    setValue(clean.slice(0, MAX));
  };
  // Checks before saving. Returns the name, or "" (and shows why).
  const check = () => {
    if (validTrainer(value)) return value;
    setError(value ? `At least ${MIN} characters.` : "Type a Trainer name first.");
    return "";
  };
  return { value, error, change, check };
}

export function TrainerField({ field, onEnter, autoFocus }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        Trainer name
      </label>
      <div className={cn("flex h-11 items-center rounded-lg border bg-card px-3 focus-within:ring-2 focus-within:ring-ring/50", field.error ? "border-destructive" : "border-input focus-within:border-ring")}>
        <input
          id={id}
          value={field.value}
          onChange={(e) => field.change(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
          autoFocus={autoFocus}
          autoComplete="nickname"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={MAX + 5}
          placeholder="e.g. PkmnTcgCollector"
          aria-invalid={Boolean(field.error)}
          aria-describedby={`${id}-hint`}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <span className="ml-2 text-xs text-muted-foreground tabular-nums">
          {field.value.length}/{MAX}
        </span>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        Letters and numbers only. No spaces. {MIN} to {MAX} characters.
      </p>
      <p className="min-h-4 text-xs font-medium text-destructive" role="alert" aria-live="polite">
        {field.error && (
          <span className="flex items-center gap-1">
            <AlertCircle className="size-3.5 shrink-0" /> {field.error}
          </span>
        )}
      </p>
    </div>
  );
}

// Add or change the Trainer name (from the sidebar). Optional: "Later" just closes it.
export function TrainerDialog({ name, onSave, onClose }) {
  const field = useTrainerField(name);
  const save = () => {
    const next = field.check();
    if (next) onSave(next);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-4 p-5 sm:max-w-sm">
        <div className="space-y-1.5 pr-6">
          <DialogTitle className="text-lg font-extrabold">Your Trainer name</DialogTitle>
          <DialogDescription>Shows in the menu, and goes with your backups so your collection is yours on any device.</DialogDescription>
        </div>
        <div className="flex justify-center">
          <TrainerAvatar name={field.value} className="size-16 text-2xl" />
        </div>
        <TrainerField field={field} onEnter={save} autoFocus />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-11" onClick={onClose}>
            {name ? "Cancel" : "Later"}
          </Button>
          <Button className="h-11 font-bold" onClick={save}>
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
