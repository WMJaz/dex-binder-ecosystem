// Debug mode (side menu › Debug mode, shown while debug mode is on: tap the version number five times). What debug
// mode does (the scanner's report), how fresh the app's data lists are on its site, the way to the update page (it
// opens in the app's own window, not the browser's in-app view, whose bar can't be read on the light theme color)
// (update.html: updating the lists needs the owner's GitHub key there), and turning it off.
import { useEffect, useState } from "react";
import { Bug, ChevronRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { version } from "./version.json";
import { setScanDebug } from "./scandebug";

const day = (iso) => {
  const t = Date.parse(iso || "");
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
};
const getJSON = (file) => fetch(file, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

// The dates of the app's data lists, from the files on its site: [name, what, date, extra]
function useDataDates(online) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (!online) return;
    let live = true;
    Promise.all([getJSON("scan/version.json"), getJSON("finder/manifest.json"), getJSON("where/index.json")]).then(([scan, finder, where]) => {
      if (!live) return;
      setRows([
        ["Scanner list", "Cards the scanner knows", day(scan?.built), scan?.cards ? `${scan.cards.toLocaleString("en-US")} cards` : ""],
        ["Card database", "Advance Finder and My Dex", day(finder?.en?.built), finder?.en?.cards ? `${(finder.en.cards + (finder.ja?.cards || 0)).toLocaleString("en-US")} cards` : ""],
        ["Where to find", "Decks, boxes and promos", day(where?.built ? new Date(where.built).toISOString() : ""), where?.products ? `${where.products.length.toLocaleString("en-US")} products` : ""],
      ]);
    });
    return () => {
      live = false;
    };
  }, [online]);
  return rows;
}

export function DebugWindow({ online, onClose }) {
  const rows = useDataDates(online);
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

        <section className="space-y-1 rounded-lg border p-3" aria-label="Scanner report" data-debug-scanner>
          <h3 className="text-sm font-bold">Scanner report</h3>
          <DialogDescription className="text-sm">
            The scanner shows a report above its results in Find card and Advance Finder: what it saw, read and matched. Share it when a card scans wrong.
          </DialogDescription>
        </section>

        <section className="space-y-1 rounded-lg border p-3" aria-label="Data lists">
          <h3 className="pb-1 text-sm font-bold">The app's data lists</h3>
          {!online ? (
            <p className="text-sm text-muted-foreground">Needs internet to check.</p>
          ) : !rows ? (
            <p className="text-sm text-muted-foreground">Checking…</p>
          ) : (
            rows.map(([name, what, date, extra]) => (
              <div key={name} className="flex items-start justify-between gap-3 border-t py-1.5 text-sm first-of-type:border-t-0" data-data-row={name}>
                <span className="min-w-0">
                  <span className="block font-semibold">{name}</span>
                  <span className="block text-xs text-muted-foreground">{what}</span>
                </span>
                <span className="shrink-0 text-right text-xs">
                  <span className="block font-semibold">{date || "Couldn't check"}</span>
                  {extra && <span className="block text-muted-foreground tabular-nums">{extra}</span>}
                </span>
              </div>
            ))
          )}
          <p className="border-t pt-1.5 text-xs text-muted-foreground tabular-nums">
            App V {version}
            {build ? ` · build ${build}` : ""}
          </p>
        </section>

        <a href="update.html" className="flex min-h-12 items-center gap-3 rounded-lg bg-muted px-3 text-sm font-bold hover:bg-muted/70" data-open-update>
          <RefreshCw className="size-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            Open the update page
            <span className="block text-xs font-normal text-muted-foreground">Update the data lists. Needs the app owner's GitHub key</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </a>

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
