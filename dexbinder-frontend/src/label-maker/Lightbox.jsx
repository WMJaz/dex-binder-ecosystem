import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

// Card pictures come in two sizes: low (lists) and high (here). Other pictures have only one.
const sharper = (src) => (/\/low\.webp$/.test(src) ? src.replace(/\/low\.webp$/, "/high.webp") : "");

// A card's picture, big. Tap the picture to zoom in and out, tap around it (or X) to close.
// Used by the labels (the picture beside a label's name) and by the card window of My Dex and My Binder.
export default function Lightbox({ src, name, caption, onClose }) {
  const [shown, setShown] = useState(src); // the small picture shows at once; the sharp one replaces it when loaded
  const [broken, setBroken] = useState(false);
  const [zoom, setZoom] = useState(0); // zoomed width in pixels, 0 = fit the screen
  const img = useRef(null);
  const area = useRef(null);

  useEffect(() => {
    const big = sharper(src);
    if (!big) return;
    let current = true;
    const pic = new Image();
    pic.onload = () => current && setShown(big);
    pic.src = big; // no internet and not kept offline: the small picture simply stays
    return () => {
      current = false;
    };
  }, [src]);

  // Zooming starts in the middle of the picture
  useLayoutEffect(() => {
    const el = area.current;
    if (zoom && el) {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    }
  }, [zoom]);

  // The picture is drawn smaller than its box ("contain"), so work out where it really is
  const drawn = () => {
    const el = img.current;
    const r = el.getBoundingClientRect();
    const k = el.naturalWidth ? Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight) : 1;
    const w = el.naturalWidth ? el.naturalWidth * k : r.width;
    const h = el.naturalHeight ? el.naturalHeight * k : r.height;
    return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, w, h };
  };
  const toggleZoom = () => setZoom((z) => (z ? 0 : Math.round((img.current ? drawn().w : 300) * 2.2)));
  // A tap on the card zooms; a tap on the dark space around it closes
  const tapPicture = (e) => {
    if (zoom) return toggleZoom();
    const d = drawn();
    const inside = e.clientX >= d.left && e.clientX <= d.left + d.w && e.clientY >= d.top && e.clientY <= d.top + d.h;
    if (inside) toggleZoom();
    else onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="top-0 left-0 flex h-dvh max-h-dvh w-full max-w-full translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-black/60 p-0 text-white shadow-none data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:max-w-full"
      >
        {/* The page shows faintly through the dim (about 80%), so the title gets its own darker band to stay readable */}
        <div className="flex shrink-0 items-center gap-2 bg-gradient-to-b from-black/85 via-black/60 to-black/0 p-2 pt-[max(.5rem,env(safe-area-inset-top))] pl-4">
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-base font-bold text-white">{name || "Card"}</DialogTitle>
            <DialogDescription className={caption ? "truncate text-xs text-white/70" : "sr-only"}>{caption || "Card picture"}</DialogDescription>
          </div>
          {!broken && (
            <Button variant="ghost" size="icon" className="size-11 text-white hover:bg-white/15 hover:text-white" onClick={toggleZoom} aria-label={zoom ? "Zoom out" : "Zoom in"}>
              {zoom ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
            </Button>
          )}
          <DialogClose asChild>
            <Button variant="ghost" size="icon" className="size-11 text-white hover:bg-white/15 hover:text-white" aria-label="Close">
              <X className="size-6" />
            </Button>
          </DialogClose>
        </div>

        <div
          ref={area}
          className={zoom ? "min-h-0 flex-1 overflow-auto" : "flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4"}
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          {broken ? (
            <p className="text-sm text-white/70">This picture can't be shown{navigator.onLine ? "" : " while you're offline"}.</p>
          ) : (
            <img
              ref={img}
              src={shown}
              alt={name || "Card"}
              onClick={tapPicture}
              onError={() => (shown !== src ? setShown(src) : setBroken(true))}
              className={zoom ? "mx-auto block h-auto max-w-none cursor-zoom-out rounded-[3%]" : "h-full max-h-full w-full max-w-full object-contain"}
              style={zoom ? { width: zoom } : undefined}
            />
          )}
        </div>

        {!broken && (
          <p className="shrink-0 bg-gradient-to-t from-black/85 via-black/60 to-black/0 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] text-center text-xs text-white/75" onClick={onClose}>
            {zoom ? "Drag to look around · tap to zoom out" : "Tap the picture to zoom"}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
