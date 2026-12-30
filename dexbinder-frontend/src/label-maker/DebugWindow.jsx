// Debug mode (side menu › Debug mode, shown while debug mode is on: tap the version number five times). Its switches
// (Scanner report; Always shiny for the Dark mode switch; scandebug.js) and, view only, the status of every data list the app uses: docs/updates.json,
// written by Claude with tools/updates.mjs (the same as UPDATES.md on GitHub). Nothing here can change anything.
// The weekly jobs' dates come from their own files, so they stay right between Claude's checks.
import { useEffect, useState } from "react";
import { Bug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "cn";
import { ShinyMark } from "./ThemeSwitch";
import { version } from "./version.json";
import { setDebugSetting, setScanDebug, useDebugSetting } from "./scandebug";
import { TabLoading } from "./LoadingScreen";
import { setSound, useSound } from "./sound";

const day = (iso) => {
  const t = Date.parse(iso || "");
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
};
const getJSON = (file) => fetch(file, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
// (no tool names in the app)
const HOW = { auto: "Automatic", manual: "Manual update", live: "Live in the app" };
const BADGE = {
  ok: ["Up to date", "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100"],
  none: ["None needed", "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100"],
  needs: ["Needs update", "bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100"],
  waiting: ["Waiting", "bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100"],
  late: ["Late", "bg-red-100 text-red-900 dark:bg-red-900/50 dark:text-red-100"],
  failed: ["Job failed", "bg-red-100 text-red-900 dark:bg-red-900/50 dark:text-red-100"],
  live: ["Live", "bg-muted text-muted-foreground"],
};

// The status file, with the weekly jobs' dates from their own files
function useUpdates(online) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!online) return;
    let live = true;
    Promise.all([getJSON("updates.json"), getJSON("finder/manifest.json"), getJSON("scan/version.json"), getJSON("previews/manifest.json")]).then(([u, finder, scan, previews]) => {
      if (!live) return;
      if (!u?.items) return setData("none");
      const fresh = { finder: finder?.en?.built, scan: scan?.built, pictures: scan?.built, previews: previews?.built };
      setData({ ...u, items: u.items.map((it) => (fresh[it.id] && Date.parse(fresh[it.id]) > Date.parse(it.last || 0) ? { ...it, last: fresh[it.id] } : it)) });
    });
    return () => {
      live = false;
    };
  }, [online]);
  return data;
}

export function DebugWindow({ online, onClose }) {
  const data = useUpdates(online);
  const report = useDebugSetting("report");
  const shiny = useDebugSetting("shiny");
  const sound = useSound();
  const build = document.querySelector('meta[name="dex-build"]')?.content;
  const off = () => {
    setScanDebug(false);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] gap-4 overflow-y-auto p-4 sm:p-6" data-debug-window>
        <div className="pr-6">
          <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
            <Bug className="size-5 text-primary" /> Debug mode
            <span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-800 dark:text-amber-50">On</span>
          </DialogTitle>
        </div>

        <DialogDescription className="sr-only">Debug mode's switches and the status of the app's data lists.</DialogDescription>
        <section className="divide-y rounded-lg border" aria-label="Debug switches" data-debug-switches>
          <label className="flex items-start gap-3 p-3" data-debug-scanner>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">Scanner report</span>
              <span className="block text-sm text-muted-foreground">A report above the scan results in Find card and Advance Finder: what the scanner saw, read and matched. Share it when a card scans wrong.</span>
            </span>
            <Switch checked={report} onCheckedChange={(v) => setDebugSetting("report", v)} aria-label="Scanner report" className="mt-0.5" />
          </label>
          <label className="flex items-start gap-3 p-3" data-debug-shiny>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1 text-sm font-bold">
                Always shiny <ShinyMark />
              </span>
              <span className="block text-sm text-muted-foreground">The Dark mode switch is always shiny, with the sparkle on every flip. Only while debug mode is on.</span>
            </span>
            <Switch checked={shiny} onCheckedChange={(v) => setDebugSetting("shiny", v)} aria-label="Always shiny" className="mt-0.5" />
          </label>
          <label className="flex items-start gap-3 p-3" data-debug-sound>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">Sound</span>
              <span className="block text-sm text-muted-foreground">The little sparkle sound on a shiny Dark mode flip. Stays as set after debug mode is off.</span>
            </span>
            <Switch checked={sound} onCheckedChange={setSound} aria-label="Sound" className="mt-0.5" />
          </label>
        </section>

        <section className={cn("relative rounded-lg border p-3", online && !data && "min-h-[26rem] overflow-hidden")} aria-label="Updates" data-debug-updates>
          <h3 className="pb-1 text-sm font-bold">Updates</h3>
          {!online ? (
            <p className="text-sm text-muted-foreground">Needs internet to check.</p>
          ) : !data ? (
            // Loading: the binder over a skeleton of the rows, like the tabs
            <TabLoading kind="updates" label="Fetching updates" />
          ) : data === "none" ? (
            <p className="text-sm text-muted-foreground">No update status yet.</p>
          ) : (
            <>
              {data.items.map((it) => {
                const [label, tone] = BADGE[it.status] || BADGE.ok;
                return (
                  <div key={it.id} className="flex items-start gap-2 border-t py-1.5 text-sm first-of-type:border-t-0" data-update-row={it.id} data-update-status={it.status}>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{it.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {HOW[it.how]}
                        {it.how === "auto" ? ` · ${it.schedule}` : ""}
                      </span>
                      {it.note && it.status !== "ok" && it.status !== "none" && <span className="block text-xs text-muted-foreground">{it.note}</span>}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", tone)}>{it.status === "waiting" && it.note ? `${it.note.split(" ")[0]} waiting` : label}</span>
                      {it.how !== "live" && <span className="text-xs text-muted-foreground tabular-nums">{day(it.last) || "—"}</span>}
                    </span>
                  </div>
                );
              })}
            </>
          )}
          <p className="border-t pt-1.5 text-xs text-muted-foreground tabular-nums">
            App V {version}
            {build ? ` · build ${build}` : ""}
          </p>
        </section>

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-11 font-bold" onClick={off}>
            Turn debug mode off
          </Button>
          <Button className="h-11 font-bold" onClick={onClose}>
            OK
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
