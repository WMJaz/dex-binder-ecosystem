import * as React from "react"
import { Tabs as TabsPrimitive } from "radix-ui"
import { cn } from "cn"

// shadcn Tabs (Radix), in Dex-Binder's look (V 1.12.x, design D): a white track with a border and the chosen tab as
// a red pill. Arrow keys move between tabs; screen readers hear "tab, 1 of 3". Every tab row in the app uses this.
// TabsList scroll: one row that slides sideways when the tabs don't fit (Where to find); otherwise equal columns.

function Tabs({ className, ...props }) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-2", className)} {...props} />
}

function TabsList({ className, scroll = false, ...props }) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "rounded-full border bg-card p-1 text-muted-foreground",
        scroll ? "flex gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "grid auto-cols-fr grid-flow-col gap-1",
        className
      )}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-semibold tracking-tight whitespace-nowrap text-muted-foreground transition-colors outline-none",
        "hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
        "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm data-[state=active]:hover:bg-primary",
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn("flex-1 outline-none", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
