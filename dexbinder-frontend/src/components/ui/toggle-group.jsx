import * as React from "react"
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui"
import { cn } from "cn"

// shadcn Toggle Group (Radix), in Dex-Binder's look (V 1.12.x, design D): a grey box with the chosen option in solid
// red. For "pick one of a few" that changes a setting or filter on the same screen (tabs swap what you see: Tabs).
// Screen readers hear each option as a choice ("Have, selected, 2 of 3"); arrow keys move between them.

function ToggleGroup({ className, ...props }) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      className={cn("grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-muted p-1", className)}
      {...props}
    />
  )
}

function ToggleGroupItem({ className, ...props }) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      className={cn(
        "inline-flex h-9 min-w-0 items-center justify-center gap-2 rounded-md px-2 text-sm font-bold whitespace-nowrap text-foreground transition-colors outline-none",
        "hover:bg-background/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
        "data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:shadow-xs data-[state=on]:hover:bg-primary/90",
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

export { ToggleGroup, ToggleGroupItem }
