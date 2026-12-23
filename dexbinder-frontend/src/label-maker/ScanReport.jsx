import { useState } from "react";
import { Bug, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { clearReport, shareReport, useScanDebug, useScanReport } from "./scandebug";
import { version } from "./version.json";

// The scanner debug report (scandebug.js), shown above the scan results in Find card and Advance Finder when debug
// mode is on (tap the version in the side menu five times).
export function ScanReport({ className }) {
  const on = useScanDebug();
  const tr = useScanReport();
  const [saved, setSaved] = useState("");
  if (!on || !tr) return null;
  const o = tr.outline || {};
  const r = tr.reads || {};
  const share = async () => setSaved(await shareReport(tr, version).catch(() => "failed"));
  const sign = (v) => (v ? `+${v.toFixed ? v.toFixed(2) : v}` : "—");
  return (
    <section aria-label="Scan report" className={cn(className, "space-y-3 rounded-xl border border-amber-300 bg-amber-50/60 p-3 text-left text-xs dark:border-amber-800 dark:bg-amber-950/40")}>
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1 rounded-full bg-amber-200 px-2 py-0.5 font-bold text-amber-900 dark:bg-amber-800 dark:text-amber-50">
          <Bug className="size-3" /> Debug
        </span>
        <p className="flex-1 text-sm font-extrabold">Scan report · {tr.kind}</p>
        <span className="text-muted-foreground tabular-nums">{tr.total} ms</span>
        <button type="button" aria-label="Hide the report" onClick={clearReport} className="flex size-8 items-center justify-center rounded-full hover:bg-amber-100 dark:hover:bg-amber-900">
          <X className="size-4" />
        </button>
      </div>

      <Part title="1 · What it saw">
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            {tr.images.seen ? <img src={tr.images.seen} alt="The picture with the shape the scanner used" className="w-full rounded border" /> : <p>—</p>}
            {tr.images.auto && (
              <>
                <p className="text-muted-foreground">Before you moved the corners:</p>
                <img src={tr.images.auto} alt="The picture with the corners as first placed" className="w-full rounded border" />
              </>
            )}
          </div>
          <p className="leading-relaxed">
            Outline: <b className={o.found ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>{o.found ? "found" : "not found"}</b>
            {o.method && ` (${o.method})`}
            {o.fitted && <><br />Fit the card: {o.fitted}</>}
            <br />
            Shape {o.ratio ? o.ratio.toFixed(2) : "—"} (card 0.72)
            {o.share ? <><br />{Math.round(o.share * 100)}% of the picture</> : null}
            {o.shapes !== undefined && <><br />Shapes that passed: {o.shapes}</>}
            {tr.quality && <><br />Sharp {tr.quality.sharp} · glare {Math.round(tr.quality.glare * 100)}%</>}
          </p>
        </div>
      </Part>

      <Part title="2 · Crops it used">
        <div className="flex items-start gap-2">
          {tr.images.card && <img src={tr.images.card} alt="The card picture used for the picture match" className="w-16 shrink-0 rounded border" />}
          <div className="min-w-0 flex-1 space-y-1">
            {tr.images.nameBand ? <img src={tr.images.nameBand} alt="The name band read" className="w-full rounded border" /> : <p className="text-muted-foreground">No name band (name not read)</p>}
            {(tr.images.numberStrips || []).map((src, i) => <img key={i} src={src} alt="A number strip read" className="w-full rounded border" />)}
            {!tr.images.numberStrips?.length && <p className="text-muted-foreground">No number strips (number not read)</p>}
          </div>
        </div>
      </Part>

      <Part title="3 · What it read">
        <pre className="rounded bg-background/70 p-2 font-mono text-[11px] leading-relaxed break-words whitespace-pre-wrap">
          {`name: ${JSON.stringify(r.nameText ?? null)}\n→ ${(r.names || []).map((n) => `${n.core.normalize("NFC")} ${Math.round(n.sim * 100)}%`).join(", ") || "no name"}\nnumber: ${JSON.stringify(r.numberText ?? null)}${r.secondTry ? " (read twice: second try with local contrast)" : ""}\n→ ${r.numbers?.pairs?.length ? r.numbers.pairs.map(([a, b]) => `${a} of ${b}`).join(", ") : "no number"}\nbrought in: ${tr.brought?.length ? tr.brought.join(", ") : "none"}`}
        </pre>
      </Part>

      <Part title="4 · Candidates">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[340px] text-[11px] tabular-nums">
            <thead className="text-muted-foreground">
              <tr><th className="text-left font-semibold">Card</th><th className="font-semibold">Pic</th><th className="font-semibold">No.</th><th className="font-semibold">Name</th><th className="font-semibold">Det.</th><th className="text-right font-semibold">Total</th></tr>
            </thead>
            <tbody>
              {tr.candidates.map((c, i) => (
                <tr key={c.key} className={cn("border-t border-amber-200/70 dark:border-amber-900", i === 0 && "font-bold")}>
                  <td className="py-1 pr-1">
                    {c.name}
                    <span className="block font-normal text-muted-foreground">{c.set} · #{c.number} · {c.from.join(", ")}</span>
                  </td>
                  <td className="text-center">{c.pic?.toFixed ? c.pic.toFixed(2) : c.pic}</td>
                  <td className="text-center">{sign(c.num)}</td>
                  <td className="text-center">{sign(c.nameBoost)}</td>
                  <td className="text-center">{sign(c.det)}{c.points !== undefined && <span className="block font-normal text-muted-foreground">{c.points} pts</span>}</td>
                  <td className="text-right">{c.total?.toFixed ? c.total.toFixed(2) : c.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-1">Decision: <b>{tr.decision?.text || "—"}</b></p>
      </Part>

      {tr.frames?.length > 0 && (
        <Part title={`Live frames (last ${tr.frames.length})`}>
          <ul className="space-y-0.5 font-mono text-[10px] leading-snug">
            {tr.frames.map((f, i) => (
              <li key={i}>{f.t} ms · {f.outline ? "outline" : "guide"} · {f.used}{f.top ? ` · ${f.top}` : ""}</li>
            ))}
          </ul>
        </Part>
      )}

      <Part title="Steps">
        <p className="font-mono text-[10px] leading-snug">{tr.steps.map(([n, t]) => `${t} ms ${n}`).join(" · ")}</p>
        {tr.notes?.map((n, i) => <p key={i} className="mt-1 font-semibold text-amber-900 dark:text-amber-200">{n}</p>)}
      </Part>

      <Button variant="outline" className="h-10 w-full font-bold" onClick={share}>
        <Share2 className="size-4" /> Share report
      </Button>
      {saved && <p className="text-center text-muted-foreground" aria-live="polite">{saved === "downloaded" ? "Saved to your downloads." : saved === "shared" ? "Shared." : saved === "failed" ? "It couldn't be saved." : ""}</p>}
    </section>
  );
}

function Part({ title, children }) {
  return (
    <div>
      <p className="mb-1 font-bold">{title}</p>
      {children}
    </div>
  );
}
