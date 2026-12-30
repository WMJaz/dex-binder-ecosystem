import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "cn";
import { RELEASES, newSince, releaseDay } from "./releases";
import { version } from "./version.json";

// One version's notes as a bulleted list
function Notes({ notes, className }) {
  return (
    <ul className={cn("list-disc space-y-1 pl-5 text-sm marker:text-primary", className)}>
      {notes.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
}

// Shown once, the first time the app opens after an update: what it brought. Several updates since the last visit:
// each version's notes, newest first (up to 5, the rest in Release notes).
export function WhatsNew({ seen, onClose, onAll }) {
  const { list, more } = newSince(seen);
  const one = list.length === 1;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] grid-cols-[minmax(0,1fr)] gap-4 overflow-y-auto p-4 sm:max-w-md sm:p-6">
        <div className="space-y-1.5 pr-6">
          <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
            <Sparkles className="size-3.5" /> V {list[0].version}
          </span>
          <DialogTitle className="text-lg font-extrabold">What's new</DialogTitle>
          <DialogDescription>
            {one ? `${list[0].title} · ${releaseDay(list[0].date)}` : `${list.length + more} updates since your last visit`}
          </DialogDescription>
        </div>
        {one ? (
          <Notes notes={list[0].notes} />
        ) : (
          <div className="space-y-3">
            {list.map((r) => (
              <section key={r.version} className="space-y-1" data-release={r.version}>
                <h3 className="text-sm font-extrabold">
                  V {r.version} · {r.title}
                </h3>
                <Notes notes={r.notes} />
              </section>
            ))}
            {more > 0 && <p className="text-xs text-muted-foreground">And {more} more in the release notes.</p>}
          </div>
        )}
        <div className="space-y-1">
          <Button className="h-11 w-full font-bold" onClick={onClose}>Got it</Button>
          <Button variant="ghost" className="h-10 w-full font-semibold text-primary" onClick={onAll}>See all release notes</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Every version, newest first: the one you have is open, the others open with a tap
export function ReleaseNotes({ onClose }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] grid-cols-[minmax(0,1fr)] gap-3 overflow-x-hidden overflow-y-auto p-4 sm:max-w-lg sm:p-6">
        <div className="space-y-1 pr-6">
          <DialogTitle className="text-lg font-extrabold">Release notes</DialogTitle>
          <DialogDescription>What each version of Dex-Binder brought. You have V {version}.</DialogDescription>
        </div>
        <div className="space-y-2">
          {RELEASES.map((r) => (
            <details key={r.version} open={r.version === version} className="group rounded-lg border bg-card">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <b className="tabular-nums">V {r.version}</b>
                    {r.version === version && <span className="rounded bg-[#EAF3DE] px-1.5 text-[11px] font-bold text-[#27500A] dark:bg-green-900 dark:text-green-200">You have this</span>}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {releaseDay(r.date)} · {r.title}
                  </span>
                </span>
                <span className="text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
              </summary>
              <Notes notes={r.notes} className="border-t px-3 py-2.5 pl-8" />
            </details>
          ))}
        </div>
        <Button className="h-11 font-bold" onClick={onClose}>Close</Button>
      </DialogContent>
    </Dialog>
  );
}
