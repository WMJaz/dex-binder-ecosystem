// One row of tabs (V 1.12.x): shadcn Tabs underneath, in the app's red-pill look (components/ui/tabs.jsx).
// tabs: [[value, name], …] (name can hold an icon). scroll: one row that slides sideways when it doesn't fit, and
// keeps the chosen tab in view. Only the row: what each tab shows stays where it is in the page.
import { useEffect, useRef } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function TabBar({ tabs, value, onChange, label, scroll = false, className, triggerClassName, ...props }) {
  const row = useRef(null);
  useEffect(() => {
    if (!scroll) return;
    row.current?.querySelector('[data-state="active"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [value, scroll]);
  return (
    <Tabs value={value} onValueChange={onChange} className="contents">
      <TabsList ref={row} aria-label={label} scroll={scroll} className={className} {...props}>
        {tabs.map(([v, name]) => (
          <TabsTrigger key={v} value={v} className={scroll ? `shrink-0 px-3 ${triggerClassName || ""}` : triggerClassName}>
            {name}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
