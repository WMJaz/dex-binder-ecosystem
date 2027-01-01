// A panel for choosing among several options (V 1.12.0): shadcn's Drawer on a phone (from the bottom, swiped down
// or Done to close), and shadcn's Dialog on a wide screen, as shadcn suggests for the same content on both.
// title / description: the header; footer: the buttons at the bottom (stay put while the middle scrolls)
import { useEffect, useState } from "react";
import { cn } from "cn";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

const WIDE = "(min-width: 768px)";
export function useWide() {
  const [wide, setWide] = useState(() => typeof matchMedia === "function" && matchMedia(WIDE).matches);
  useEffect(() => {
    const m = matchMedia(WIDE);
    const change = () => setWide(m.matches);
    m.addEventListener("change", change);
    return () => m.removeEventListener("change", change);
  }, []);
  return wide;
}

// action: a small button beside the title (e.g. Reset)
// side="right": on a wide screen it slides in from the right edge (full height) instead of opening as a window in the
// middle (V 1.12.2: the two filter panels). Phones always get the drawer from the bottom.
// lead / under: a picture beside the title and what goes under it (V 1.14.2: a deck's card), as in Price Compare's window
// grow: the phone drawer opens at most 60% of the screen high, and goes up to 90% once you scroll down in it (V 1.14.7)
// close: an X in the phone drawer's header too (the window and the side panel always have one)
export function Panel({ open = true, onClose, title, description, hideDescription, children, footer, action, className, bodyClassName, data, snapPoints, side, close, lead, under, grow }) {
  const wide = useWide();
  const change = (o) => !o && onClose?.();
  const [tall, setTall] = useState(false); // until it closes: the panel is mounted again each time it opens
  if (wide && side === "right")
    return (
      <Drawer open={open} onOpenChange={change} direction="right" repositionInputs={false}>
        <DrawerContent className={cn("flex flex-col sm:max-w-md", className)} data-panel={data} data-panel-kind="side">
          <DrawerHeader className="shrink-0 border-b p-4 pr-3">
            <div className="flex items-center gap-3">
              <DrawerTitle className="text-base font-extrabold">{title}</DrawerTitle>
              <div className="ml-auto flex items-center gap-1">
                {action}
                <DrawerClose asChild>
                  <Button variant="ghost" size="icon" className="size-9" aria-label="Close">
                    <X />
                  </Button>
                </DrawerClose>
              </div>
            </div>
            <DrawerDescription className={cn("text-left", (hideDescription || !description) && "sr-only")}>{description || title}</DrawerDescription>
          </DrawerHeader>
          <div className={cn("min-h-0 flex-1 overflow-y-auto p-4", bodyClassName)} data-vaul-no-drag>
            {children}
          </div>
          {footer && <DrawerFooter className="shrink-0 border-t p-3">{footer}</DrawerFooter>}
        </DrawerContent>
      </Drawer>
    );
  if (wide)
    return (
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className={cn("flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-md", className)} data-panel={data} data-panel-kind="dialog">
          <div className={cn("shrink-0 border-b p-4 pr-12", lead && "flex gap-4")}>
            {lead}
            <div className={cn("space-y-1", lead && "flex min-w-0 flex-1 flex-col items-start")}>
              <div className="flex items-center gap-3">
                <DialogTitle className="text-base font-extrabold">{title}</DialogTitle>
                {action && <div className="ml-auto">{action}</div>}
              </div>
              <DialogDescription className={cn("text-sm", (hideDescription || !description) && "sr-only")}>{description || title}</DialogDescription>
              {under}
            </div>
          </div>
          <div className={cn("min-h-0 flex-1 overflow-y-auto p-4", bodyClassName)}>{children}</div>
          {footer && <div className="shrink-0 border-t p-3">{footer}</div>}
        </DialogContent>
      </Dialog>
    );
  return (
    <Drawer open={open} onOpenChange={change} snapPoints={snapPoints} repositionInputs={false}>
      <DrawerContent className={cn("max-h-[90dvh]", grow && "transition-[max-height,transform] duration-300", grow && !tall && "max-h-[60dvh]!", className)} data-panel={data} data-panel-kind="drawer" data-tall={grow ? tall : undefined}>
        <DrawerHeader className={cn("shrink-0 border-b pb-3 text-left group-data-[vaul-drawer-direction=bottom]/drawer-content:text-left md:text-left", lead && "flex-row gap-4")}>
          {lead}
          <div className={cn("flex flex-col gap-0.5 md:gap-1.5", lead && "min-w-0 flex-1 items-start")}>
            <div className="flex w-full items-center gap-3">
              <DrawerTitle className="text-base font-extrabold">{title}</DrawerTitle>
              {(action || close) && (
                <div className="-my-1 ml-auto flex items-center gap-1">
                  {action}
                  {close && (
                    <DrawerClose asChild>
                      <Button variant="ghost" size="icon" className="-mr-2 size-9" aria-label="Close">
                        <X />
                      </Button>
                    </DrawerClose>
                  )}
                </div>
              )}
            </div>
            <DrawerDescription className={cn("text-left", (hideDescription || !description) && "sr-only")}>{description || title}</DrawerDescription>
            {under}
          </div>
        </DrawerHeader>
        <div className={cn("min-h-0 flex-1 overflow-y-auto p-4", bodyClassName)} data-vaul-no-drag onScroll={grow && !tall ? (e) => e.currentTarget.scrollTop > 6 && setTall(true) : undefined}>{children}</div>
        {footer && <DrawerFooter className="shrink-0 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">{footer}</DrawerFooter>}
      </DrawerContent>
    </Drawer>
  );
}
