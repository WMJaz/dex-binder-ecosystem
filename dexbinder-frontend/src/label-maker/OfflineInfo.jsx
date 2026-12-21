import { useEffect, useState } from "react";
import { AlertTriangle, Check, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { checkForUpdate } from "./update";
import { allowLeave } from "./back";

const OFFLINE = [
  "My Binder and My Dex: your cards, copies and binders",
  "Sort and filter",
  "For Sale binders: prices, Set prices and locking",
  "Sharing a binder as a link or QR code (sending it needs internet)",
  "Slab Label Maker: add, edit, copy and remove labels",
  "Preview and Print",
  "Backup: save, send and restore",
  "Card pictures, sets and prices you opened before while online",
];
const ONLINE = [
  "Find card and Scan (adding new cards)",
  "The PriceCharting page of a card",
  "TCGplayer and Cardmarket prices, and the market price when you set a price",
  "A set's missing cards (All and Missing), unless you opened that set before",
  "Share as pictures",
  "Opening a binder someone shared with you",
  "Check for new sets",
  "Card pictures and sets you haven't opened before",
  "Updates to the app",
];

// What works without internet, and what needs it
export function OfflineInfo({ online, onClose }) {
  const row = (Icon, tone) => (text) => (
    <li key={text} className="flex items-start gap-2.5 text-sm">
      <Icon className={`mt-0.5 size-4 shrink-0 ${tone}`} />
      {text}
    </li>
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] gap-4 overflow-y-auto p-4 sm:p-6">
        <div className="space-y-1.5 pr-6">
          <DialogTitle className="text-lg font-extrabold">{online ? "Using the app offline" : "You're offline"}</DialogTitle>
          <DialogDescription>Everything you change is saved on this device right away, with or without internet.</DialogDescription>
        </div>
        <section className="space-y-2 rounded-lg bg-muted p-3">
          <h3 className="font-bold">Works offline</h3>
          <ul className="space-y-1.5">{OFFLINE.map(row(Check, "text-primary"))}</ul>
        </section>
        <section className="space-y-2 rounded-lg border p-3">
          <h3 className="font-bold">Needs internet</h3>
          <ul className="space-y-1.5 text-muted-foreground">{ONLINE.map(row(Wifi, "text-muted-foreground"))}</ul>
        </section>
        <p className="text-xs text-muted-foreground">
          Tip: add the app to your home screen (your browser's menu › “Add to Home screen” or “Install app”). It then opens like an app, even offline.
        </p>
        <Button className="h-11 font-bold" onClick={onClose}>OK</Button>
      </DialogContent>
    </Dialog>
  );
}

// Online or not, kept up to date by the browser
export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

// Looks for a newer version: when the app opens, when the internet comes back, and when you come back to the app
export function useUpdate(online) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!online || ready) return;
    let last = 0;
    const check = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 5 * 60 * 1000) return;
      last = Date.now();
      checkForUpdate().then((found) => found && setReady(true));
    };
    const first = setTimeout(check, 3000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(first);
      document.removeEventListener("visibilitychange", check);
    };
  }, [online, ready]);
  return ready;
}

// The bar at the very top: offline mode, back online, or a new version
export function StatusBar({ online, update, saveError, onInfo, onBackup }) {
  const [back, setBack] = useState(false); // "Back online" shows for a few seconds
  const [wasOffline, setWasOffline] = useState(!online);
  useEffect(() => {
    if (!online) return setWasOffline(true);
    if (!wasOffline) return;
    setWasOffline(false);
    setBack(true);
    const t = setTimeout(() => setBack(false), 4000);
    return () => clearTimeout(t);
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  if (saveError) {
    return (
      <div className="flex items-center gap-2 bg-destructive px-3 py-1.5 text-white dark:bg-[#8f2a24]" role="alert">
        <AlertTriangle className="size-4 shrink-0" />
        <p className="min-w-0 flex-1 text-xs leading-tight">
          <b>Your latest changes couldn't be saved</b> (this device's storage is full). Save a backup file now.
        </p>
        <Button size="sm" variant="secondary" className="h-8 shrink-0 px-3 text-xs font-bold" onClick={onBackup}>
          Backup
        </Button>
      </div>
    );
  }
  if (!online) {
    return (
      <div className="flex items-center gap-2 bg-accent px-3 py-1.5 text-accent-foreground" role="status">
        <WifiOff className="size-4 shrink-0" />
        <p className="min-w-0 flex-1 text-xs leading-tight">
          <b>Offline mode</b> · Your changes are saved on this device
        </p>
        <Button size="sm" variant="outline" className="h-8 shrink-0 border-current/30 bg-transparent px-2.5 text-xs font-bold text-inherit" onClick={onInfo}>
          What works?
        </Button>
      </div>
    );
  }
  if (update) {
    return (
      <div className="flex items-center gap-2 bg-primary px-3 py-1.5 text-primary-foreground" role="status">
        <RefreshCw className="size-4 shrink-0" />
        <p className="min-w-0 flex-1 text-xs leading-tight"><b>A new version is ready.</b> Your data stays as it is.</p>
        <Button size="sm" variant="secondary" className="h-8 shrink-0 px-3 text-xs font-bold" onClick={() => (allowLeave(), location.reload())}>
          Reload
        </Button>
      </div>
    );
  }
  if (back) {
    return (
      <div className="flex items-center gap-2 bg-primary px-3 py-2 text-primary-foreground" role="status">
        <Wifi className="size-4 shrink-0" />
        <p className="text-xs"><b>Back online.</b> Everything you did offline is saved.</p>
      </div>
    );
  }
  return null;
}
