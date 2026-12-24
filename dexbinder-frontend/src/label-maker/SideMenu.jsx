import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronLeft, CircleCheck, Coins, DatabaseBackup, MonitorSmartphone, Moon, Scale, ScrollText, Sun, Tag, WifiOff } from "lucide-react";
import { currencySign } from "./Currency";
import { useCurrency } from "./rates";
import { version } from "./version.json";
import { setScanDebug, useScanDebug } from "./scandebug";
import { cn } from "cn";
import { TrainerFooter } from "./Trainer";
import { useBackLayer } from "./back";
import { BinderIcon } from "./icons";

// Advance Finder's icon: a little radar with a sweep and a ping (the app's own design)
export function FinderIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.5" opacity=".5" />
      <path d="M12 12 18.4 5.6" />
      <circle cx="16" cy="9.2" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

// The app's pages and settings. The same list is the sidebar on a computer and the slide-out menu on a phone.
export function NavList({ page, counts, remind, dark, onGo, onBackup, onTheme, onCurrency, onOffline, onReleases, onInstall, installed, trainer, onTrainer }) {
  const { code } = useCurrency();
  const item = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold transition-colors hover:bg-muted";
  const pages = [
    ["binder", "My Binder", BinderIcon, counts.binder],
    ["dex", "My Dex", BookOpen, counts.dex],
    ["finder", "Advance Finder", FinderIcon, ""],
    ["compare", "Price Compare", Scale, counts.compare],
    ["labels", "Slab Label Maker", Tag, counts.labels],
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <img src="app-icon-192.png" alt="" width="40" height="40" className="size-10 shrink-0 rounded-[10px]" />
        <div className="min-w-0">
          <p className="text-lg leading-tight font-extrabold">Dex-Binder App</p>
          <p className="text-xs text-muted-foreground">Slab labels, binders and your Dex</p>
          <VersionLine />
        </div>
      </div>
      <nav aria-label="Pages" className="space-y-0.5 px-2" data-tour="pages">
        {pages.map(([id, name, Icon, count]) => (
          <button key={id} type="button" data-tour={`nav-${id}`} aria-current={page === id ? "page" : undefined} onClick={() => onGo(id)} className={cn(item, page === id && "bg-primary/10 text-primary hover:bg-primary/15")}>
            <Icon className="size-5 shrink-0" />
            <span className="flex-1">{name}</span>
            <span className={cn("text-xs tabular-nums", page === id ? "text-primary" : "text-muted-foreground")}>{count}</span>
          </button>
        ))}
      </nav>
      <div className="mx-4 my-3 border-t" />
      <div className="space-y-0.5 px-2 pb-4" data-tour="tools">
        <button type="button" onClick={onBackup} className={item}>
          <DatabaseBackup className="size-5 shrink-0" />
          <span className="flex-1">Backup</span>
          {remind && <span className="size-2.5 rounded-full bg-destructive" aria-label="Not backed up" />}
        </button>
        <button type="button" onClick={onTheme} className={item}>
          {dark ? <Sun className="size-5 shrink-0" /> : <Moon className="size-5 shrink-0" />}
          <span className="flex-1">{dark ? "Light mode" : "Dark mode"}</span>
        </button>
        <button type="button" onClick={onCurrency} className={item} aria-label={`Currency: ${code || "Default"}`}>
          <Coins className="size-5 shrink-0" />
          <span className="flex-1">Currency</span>
          <span className={cn("text-xs tabular-nums", code ? "font-bold text-primary" : "text-muted-foreground")}>{code ? `${currencySign(code)} ${code}` : "Default"}</span>
        </button>
        <button type="button" onClick={onOffline} className={item}>
          <WifiOff className="size-5 shrink-0" />
          <span className="flex-1">What works offline?</span>
        </button>
        <button type="button" onClick={onReleases} className={item}>
          <ScrollText className="size-5 shrink-0" />
          <span className="flex-1">Release notes</span>
          <span className="text-xs text-muted-foreground tabular-nums">V {version}</span>
        </button>
        {/* Always the last item: install it, or (once installed) say so */}
        {installed ? (
          <button type="button" onClick={onInstall} className={cn(item, "text-muted-foreground")}>
            <CircleCheck className="size-5 shrink-0 text-primary" />
            <span className="flex-1">App installed</span>
          </button>
        ) : (
          <button type="button" onClick={onInstall} className={cn(item, "text-primary")}>
            <MonitorSmartphone className="size-5 shrink-0" />
            <span className="flex-1">Install Dex-Binder</span>
          </button>
        )}
      </div>
      {/* The very bottom: whose binder this is */}
      <TrainerFooter name={trainer} onClick={onTrainer} />
    </div>
  );
}

// Phone: the menu slides in from the left over a dimmed page. It closes with the round arrow on its edge, a tap
// on the dimmed page, a swipe to the left, Esc, or the phone's Back button.
export function SideMenu({ open, onClose, children }) {
  const panel = useRef(null);
  const startX = useRef(null);
  const [drag, setDrag] = useState(0); // how far a finger has pulled the menu to the left
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Opening adds a step to the browser history, so the phone's Back button closes the menu instead of leaving
  // (back.js: Back sends Escape to the top window)
  useBackLayer(open);
  const close = () => closeRef.current();
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    panel.current?.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className={cn("fixed inset-0 z-40", !open && "pointer-events-none")} aria-hidden={!open}>
      <div className={cn("absolute inset-0 bg-black/40 transition-opacity duration-250", open ? "opacity-100" : "opacity-0")} onClick={close} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        inert={!open}
        onTouchStart={(e) => (startX.current = e.touches[0].clientX)}
        onTouchMove={(e) => startX.current != null && setDrag(Math.min(0, e.touches[0].clientX - startX.current))}
        onTouchEnd={() => {
          const pulled = drag;
          startX.current = null;
          setDrag(0);
          if (pulled < -60) close();
        }}
        className={cn(
          "absolute inset-y-0 left-0 flex w-[78%] max-w-xs flex-col bg-card pt-[env(safe-area-inset-top)] shadow-xl transition-transform duration-250 ease-[cubic-bezier(.2,.8,.2,1)]",
          open ? "translate-x-0" : "-translate-x-[115%]"
        )}
        style={drag ? { transform: `translateX(${drag}px)`, transition: "none" } : undefined}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
        <button
          type="button"
          onClick={close}
          aria-label="Close menu"
          className="absolute top-1/2 -right-[22px] flex size-11 -translate-y-1/2 items-center justify-center rounded-full border bg-card text-foreground shadow-md transition-colors hover:bg-muted"
        >
          <ChevronLeft className="size-5" />
        </button>
      </div>
    </div>
  );
}

// "V 1.0.0" under the app name. Tapping it five times (within a few seconds) turns the scanner debug report on or off.
function VersionLine() {
  const debug = useScanDebug();
  const taps = useRef({ n: 0, at: 0 });
  const tap = () => {
    const now = Date.now();
    taps.current = { n: now - taps.current.at < 1500 ? taps.current.n + 1 : 1, at: now };
    if (taps.current.n >= 5) {
      taps.current = { n: 0, at: 0 };
      setScanDebug(!debug);
    }
  };
  return (
    <button type="button" onClick={tap} className="block text-left text-[11px] font-semibold text-muted-foreground tabular-nums" aria-label={`Version ${version}${debug ? ", scanner debug on" : ""}`}>
      V {version}
      {debug && <span className="ml-1 rounded bg-amber-200 px-1 text-amber-900 dark:bg-amber-800 dark:text-amber-50">Scanner debug on</span>}
    </button>
  );
}
