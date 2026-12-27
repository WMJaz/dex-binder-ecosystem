import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

// The save button of the price boxes (V 1.11.8) and the Wrong card? Fix it panel (V 1.11.10). mode: "save" (changes
// to save: red, says label), "idle" (nothing changed: greyed out; a check when a price is already saved, else the label), "done" (just saved: green, a check
// draws itself in the same spot). It keeps its width in every mode, so nothing moves.
export function SaveButton({ mode, label, savedLabel = "Saved", hasSaved, bad, className, onClick, type = "button" }) {
  const done = mode === "done";
  const idle = mode === "idle";
  const showCheck = done || (idle && hasSaved);
  return (
    <Button
      type={done || idle ? "button" : type}
      disabled={idle || (mode === "save" && bad)}
      aria-disabled={done || undefined}
      aria-label={showCheck && !savedLabel.trim() ? "Saved" : undefined}
      onClick={done ? undefined : onClick}
      data-save-mode={mode}
      className={cn("font-bold transition-colors duration-200", idle && "disabled:opacity-100 bg-muted text-muted-foreground", done && "bg-emerald-600 text-white hover:bg-emerald-600 dark:bg-emerald-500", className)}
    >
      {done ? (
        <svg className="save-check size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M7.5 12.5l3 3 6-6.5" />
        </svg>
      ) : showCheck ? (
        <Check className="size-5" strokeWidth={2.5} aria-hidden="true" />
      ) : null}
      {(done || showCheck) ? savedLabel.trim() && <span>{savedLabel}</span> : label}
    </Button>
  );
}

// Plays the "done" mode for a moment after a save
export function useJustSaved(ms = 1600) {
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(0), ms);
    return () => clearTimeout(t);
  }, [done, ms]);
  return [done > 0, () => setDone((n) => n + 1), () => setDone(0)];
}
