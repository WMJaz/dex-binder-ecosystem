import { Info } from "lucide-react";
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
