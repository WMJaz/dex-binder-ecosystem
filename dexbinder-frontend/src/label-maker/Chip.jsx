import { Toggle } from "@/components/ui/toggle";
import { cn } from "cn";

// Tap-to-pick chip (V 1.12.3): shadcn Toggle in the "chip" look, the same everywhere a chip is picked (Sort and filter,
// Advance Finder filters, version chips, the scan report's photos). on: pressed; color: [background, text] of a Pokémon
// type, shown as a dot until picked, then as the whole chip.
export function Chip({ on, onClick, color, className, children, ...rest }) {
  return (
    <Toggle
      variant="chip"
      size="chip"
      pressed={Boolean(on)}
      onPressedChange={() => onClick?.()}
      style={on && color ? { background: color[0], borderColor: color[0], color: color[1] } : undefined}
      className={cn("text-sm", className)}
      {...rest}
    >
      {color && !on && <span className="size-2.5 rounded-full ring-1 ring-foreground/25" style={{ background: color[0] }} aria-hidden="true" />}
      {children}
    </Toggle>
  );
}
