import { Info, X } from "lucide-react";
import { cn } from "cn";

// The scanner's note on wrong answers. "before": on the scan screen, every time. "unsure": after a scan that wasn't
// sure (single card, several cards, Fit the card, Advance Finder), with what usually causes it.
const TEXT = {
  before: "The scanner can give wrong answers. For the best result, take the card out of its sleeve and lay it on a clean, plain table.",
  unsure: "Shiny cards, sleeves, hands and busy backgrounds can give wrong answers. Try again with the card out of its sleeve, on a clean, plain table.",
};

export function ScanTip({ when = "before", className }) {
  return (
    <p className={cn("flex items-start gap-2 rounded-lg bg-amber-500/15 px-2.5 py-2 text-left text-xs leading-snug text-amber-800 dark:text-amber-300", className)} data-scan-tip={when}>
      <Info className="mt-px size-4 shrink-0" aria-hidden="true" />
      <span>{TEXT[when]}</span>
    </p>
  );
}

// On a camera or photo (V 1.12.3): a small "Tips" tag at the top right, and the tip itself laid over the bottom of
// the picture with an X. Place both inside a `relative` box.
export function TipsTag({ open, onToggle, className }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={cn("inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[11px] font-semibold text-white", className)}
      data-scan-tips
    >
      <Info className="size-3.5" /> Tips
    </button>
  );
}

export function TipOver({ when = "before", onClose }) {
  return (
    <div className="absolute inset-x-2 bottom-2 z-10">
      <ScanTip when={when} className="bg-amber-50 pr-9 shadow-md dark:bg-amber-950" />
      <button type="button" onClick={onClose} className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full text-amber-800 dark:text-amber-300" aria-label="Hide the tip">
        <X className="size-4" />
      </button>
    </div>
  );
}
