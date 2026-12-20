import { useEffect, useState } from "react";
import { Check, CircleCheck, Download, MonitorSmartphone, Share, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

// Installing the app (it is a website saved as an app, no app store).
// Chrome and Edge (Android and computers) offer their own install prompt: it is caught here as soon as the page
// loads, so the Install button can open it later. iPhone has no prompt: it is Share › Add to Home Screen.

// Is the app installed? Three ways to know, because a browser tab can't simply ask:
// - running as the installed app (its own window, no browser bars)
// - a note the installed app leaves in the storage it shares with the browser (Android and computers; not iPhone)
// - Chrome answering navigator.getInstalledRelatedApps() (the manifest names the app for this)
// The browser offering its install prompt means it is NOT installed (any more), so the note is removed then.
const NOTE = "dexInstalled";
let prompt = null; // the browser's install prompt, when it has offered one
let related = false;
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn());
const note = (on) => {
  try {
    if (on) localStorage.setItem(NOTE, String(Date.now()));
    else localStorage.removeItem(NOTE);
  } catch {}
};
const noted = () => {
  try {
    return Boolean(localStorage.getItem(NOTE));
  } catch {
    return false;
  }
};
const MODES = ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"];
const standalone = () => MODES.some((m) => window.matchMedia(`(display-mode: ${m})`).matches) || window.navigator.standalone === true;

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep it for the Install button instead of the browser's own banner
    prompt = e;
    related = false;
    note(false);
    tell();
  });
  window.addEventListener("appinstalled", () => {
    prompt = null;
    note(true);
    tell();
  });
  if (standalone()) note(true);
  navigator.getInstalledRelatedApps?.()
    .then((apps) => {
      if (apps?.length) {
        related = true;
        note(true);
        tell();
      }
    })
    .catch(() => {});
}

// "app": you are in the installed app · "installed": installed, opened in the browser · "no": not installed
export const installState = () => (standalone() ? "app" : related || noted() ? "installed" : "no");
const iPhone = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function useInstallState() {
  const [state, setState] = useState(installState);
  useEffect(() => {
    const update = () => setState(installState());
    const lists = MODES.map((m) => window.matchMedia(`(display-mode: ${m})`));
    lists.forEach((l) => l.addEventListener("change", update));
    listeners.add(update);
    window.addEventListener("storage", update); // the installed app's note, written in another window
    return () => {
      lists.forEach((l) => l.removeEventListener("change", update));
      listeners.delete(update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return state;
}

const Offline = ({ children }) => (
  <p className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm" role="status">
    <WifiOff className="mt-0.5 size-4 shrink-0" />
    <span>{children}</span>
  </p>
);
const Point = ({ children }) => (
  <li className="flex gap-2.5 text-sm">
    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
    <span>{children}</span>
  </li>
);
const Step = ({ n, children }) => (
  <li className="flex items-center gap-3 text-sm">
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{n}</span>
    <span>{children}</span>
  </li>
);

// The window: what happens when you install, then the way to do it on this device
// online: installing needs internet. Offline, Android's Chrome can't build the app and only adds a shortcut
// (its icon has a small Chrome logo), and on iPhone the new app can't load the first time.
export function InstallDialog({ state = "no", online = true, onClose, onSaveBackup }) {
  const [again, setAgain] = useState(false); // "Install again", after removing the app
  const [, rerender] = useState(0);
  const [steps, setSteps] = useState(false); // no prompt from the browser: show the menu steps instead
  const [saved, setSaved] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const fn = () => rerender((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);
  const apple = iPhone();

  const install = async () => {
    if (!prompt) return setSteps(true);
    const p = prompt;
    p.prompt();
    const { outcome } = await p.userChoice.catch(() => ({ outcome: "dismissed" }));
    prompt = null; // a prompt can only be used once
    if (outcome === "accepted") setDone(true);
    else rerender((n) => n + 1);
  };

  // Already installed: say so, and how to open it
  if (state !== "no" && !again && !done) {
    const inApp = state === "app";
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="max-h-[92dvh] gap-4 overflow-y-auto p-4 sm:p-6">
          <div className="space-y-1.5 pr-6">
            <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
              <CircleCheck className="size-5 text-primary" /> Dex-Binder is installed
            </DialogTitle>
            <DialogDescription>{inApp ? "You're using the installed app right now." : "It's already installed on this device."}</DialogDescription>
          </div>
          <ul className="space-y-1.5">
            {inApp ? (
              <>
                <Point>It works offline and updates itself</Point>
                <Point>To remove it: long-press its icon (phone), or use the app's menu at the top (computer)</Point>
              </>
            ) : (
              <>
                <Point>Open it from its icon on your home screen or desktop</Point>
                <Point>It shares your labels and collection with this browser</Point>
              </>
            )}
          </ul>
          <div className="grid gap-2">
            <Button className="h-11 font-bold" onClick={onClose}>Got it</Button>
            {!inApp && (
              <Button variant="ghost" className="h-10 text-sm" onClick={() => setAgain(true)}>
                Removed it? Install again
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="max-h-[92dvh] gap-4 overflow-y-auto p-4 sm:p-6">
        <div className="space-y-1.5 pr-6">
          <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
            <MonitorSmartphone className="size-5 text-primary" /> Install Dex-Binder
          </DialogTitle>
          <DialogDescription>No app store: it's this website, saved on your device as an app.</DialogDescription>
        </div>

        {done ? (
          <p className="rounded-lg bg-primary/10 p-3 text-sm font-semibold text-primary" role="status">
            Installed. Find Dex-Binder on your home screen or desktop, and open it from there.
          </p>
        ) : apple ? (
          <>
            <ul className="space-y-1.5">
              <Point>An app icon on your home screen</Point>
              <Point>Opens full screen, without Safari's bars</Point>
              <Point>Works offline after you open it once</Point>
              <Point>Your data is safer: Safari's 7-day clean-up doesn't apply to it</Point>
            </ul>
            <p className="text-sm text-muted-foreground">Already added it? Open Dex-Binder from your home screen. Safari can't tell that it's installed.</p>
            {!online && <Offline>Do this with internet: the new app needs it the first time it opens.</Offline>}
            <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              <p>
                <b>On iPhone, your data doesn't come with it.</b> The installed app starts empty. Save a backup here first, then restore it in the installed app.
              </p>
              <Button
                variant="outline"
                className="h-11 w-full bg-card font-bold"
                onClick={() => {
                  onSaveBackup();
                  setSaved(true);
                }}
              >
                {saved ? <Check /> : <Download />} {saved ? "Backup saved (in Files › Downloads)" : "Save backup file"}
              </Button>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">Then:</p>
              <ol className="space-y-2">
                <Step n={1}>
                  Tap <Share className="inline size-4 align-[-3px]" /> <b>Share</b> at the bottom of Safari
                </Step>
                <Step n={2}>
                  Tap <b>Add to Home Screen</b>, then <b>Add</b>
                </Step>
                <Step n={3}>
                  Open the new app: <b>Menu › Backup › Choose backup file</b>
                </Step>
              </ol>
            </div>
          </>
        ) : (
          <>
            <ul className="space-y-1.5">
              <Point>An app icon on your home screen or desktop</Point>
              <Point>Opens in its own window, without browser bars</Point>
              <Point>Works offline after you open it once</Point>
              <Point>Your labels and collection come with it</Point>
              <Point>Updates itself, and you can uninstall it like any app</Point>
            </ul>
            {!online && <Offline>Installing needs internet. Offline, your phone only adds a shortcut (its icon has a small Chrome logo), not the app.</Offline>}
            {steps && (
              <div className="space-y-2 rounded-lg border p-3">
                <p className="text-sm">Your browser isn't offering its install window right now. You can install from its menu:</p>
                <ol className="space-y-2">
                  <Step n={1}>Open the browser menu (⋮ on Android, or the menu at the top right on a computer)</Step>
                  <Step n={2}>
                    Choose <b>Install app</b> or <b>Add to Home screen</b>
                  </Step>
                </ol>
                <p className="text-xs text-muted-foreground">On a computer you may also see an install icon at the right end of the address bar. Firefox on a computer can't install apps: open the site in Chrome or Edge.</p>
              </div>
            )}
          </>
        )}

        <div className="grid gap-2">
          {!apple && !done && !steps && (
            <Button className="h-12 text-base font-bold" disabled={!online} onClick={install}>
              <Download /> Install
            </Button>
          )}
          <Button variant={apple || done || steps ? "default" : "outline"} className="h-11 font-bold" onClick={onClose}>
            {apple || done || steps ? "Got it" : "Not now"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
