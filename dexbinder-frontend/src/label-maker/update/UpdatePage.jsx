// The update page (docs/update.html, opened from the app's Debug mode): every data list the app uses, and how
// each is kept up to date. 1 tap: Where to find (read from Bulbapedia in this browser), the card database and the
// scanner list (GitHub jobs that also run by themselves every week). Needs typing: English names for new Japanese
// sets (ja-sets.json) and PriceCharting fixes (pc-sets.json). Then what the app gets live (nothing to update) and
// what waits on TCGdex. Saving and running need the owner's GitHub key (github.js); without one, each button opens
// the matching GitHub page or gives the file to upload.
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Check, CircleCheck, Clock, Download, ExternalLink, Key, Loader2, Lock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { readBulbapedia } from "../bulbapedia";
import { checkLists, listsText } from "../wherecheck";
import { JA_SETS, KNOWN_JA } from "../japan";
import { GITHUB, checkKey, editPage, getFile, jobPage, lastRun, putFile, readKey, removeKey, runJob, saveKey, whyFailed } from "./github";

const TCGDEX = "https://api.tcgdex.net/v2/";
const day = (t) => (Number.isFinite(t) ? new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
const num = (n) => Number(n || 0).toLocaleString("en-US");
const siteJSON = (file) => fetch(file, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const getJSON = (url) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`answered ${r.status}`))));
const ago = (t) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  return m < 1 ? "just now" : m === 1 ? "1 min ago" : `${m} min ago`;
};
// Whole days from today to the expiry day (calendar days, so "in 3 days" means the day after the day after tomorrow)
const daysLeft = (t) => {
  const a = new Date();
  const b = new Date(t);
  return Math.max(0, Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5));
};
const in90 = () => new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);

// ---- Pieces
function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h2 className="px-1 text-xs font-semibold text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}
function Row({ name, what, side, children, id }) {
  return (
    <div className="rounded-xl border bg-card p-3" data-row={id}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{name}</p>
          {what && <p className="text-xs text-muted-foreground">{what}</p>}
        </div>
        {side}
      </div>
      {children}
    </div>
  );
}
// A row's result line: busy, done or failed
function Status({ s }) {
  if (!s) return null;
  const Icon = s.kind === "busy" ? Loader2 : s.kind === "done" ? CircleCheck : AlertTriangle;
  return (
    <div className={cn("mt-2 flex items-start gap-2 rounded-lg px-3 py-2 text-sm", s.kind === "busy" ? "bg-muted" : s.kind === "done" ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100" : "bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-100")} role="status" data-status={s.kind}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", s.kind === "busy" && "animate-spin")} />
      <div className="min-w-0 flex-1 space-y-1.5 break-words">{s.text}</div>
    </div>
  );
}
const UpdateButton = ({ busy, onClick, label = "Update" }) => (
  <Button className="h-10 shrink-0 px-4 font-bold" disabled={busy} onClick={onClick}>
    {busy ? <Loader2 className="animate-spin" /> : null}
    {busy ? "Updating" : label}
  </Button>
);
const Link = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold underline underline-offset-2">
    {children} <ExternalLink className="size-3.5" />
  </a>
);

// ---- The GitHub key: its notice at the top, and the form to add or replace it
function KeyNotice({ info, onEdit }) {
  const { state, expires, missing = [] } = info || { state: "checking" };
  const tone = { ok: "ok", soon: "warn", expired: "bad", bad: "bad", none: "plain", offline: "plain", checking: "plain" }[state];
  const box = cn(
    "flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm",
    tone === "ok" && "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100",
    tone === "warn" && "bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-100",
    tone === "bad" && "bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-100",
    tone === "plain" && "border bg-card"
  );
  const Icon = state === "ok" ? CircleCheck : state === "soon" ? Clock : state === "none" ? Key : state === "checking" ? Loader2 : AlertTriangle;
  const [title, line] =
    state === "ok"
      ? ["GitHub key working", expires ? `Expires ${day(expires)}` : "Saved on this device"]
      : state === "soon"
        ? [daysLeft(expires) === 0 ? "Key expires today" : `Key expires in ${daysLeft(expires)} day${daysLeft(expires) === 1 ? "" : "s"}`, `Make a new one before ${day(expires)}`]
        : state === "expired"
          ? [`Key expired${expires ? ` on ${day(expires)}` : ""}`, "Updates can't save until you add a new one"]
          : state === "bad"
            ? ["Key doesn't work", "Wrong, deleted, or not for dex-binder-ecosystem"]
            : state === "offline"
              ? ["Couldn't check the key", "No internet"]
              : state === "checking"
                ? ["Checking the GitHub key…", ""]
                : ["No GitHub key on this device", "Add one so Update and Save work in one tap"];
  const action = state === "none" ? "Add key" : state === "ok" ? "Change" : state === "checking" || state === "offline" ? "" : "Replace";
  return (
    <div className="space-y-2">
      <div className={box} data-key-state={state}>
        <Icon className={cn("mt-0.5 size-5 shrink-0", state === "checking" && "animate-spin")} />
        <div className="min-w-0 flex-1">
          <p className="font-bold">{title}</p>
          {line && <p>{line}</p>}
        </div>
        {action && (
          <button type="button" onClick={onEdit} className="shrink-0 self-center font-bold underline-offset-2 hover:underline">
            {action}
          </button>
        )}
      </div>
      {missing.includes("Actions") && ["ok", "soon"].includes(state) && (
        <div className="flex items-start gap-3 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-100" data-key-missing="Actions">
          <Lock className="mt-0.5 size-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-bold">Key is missing a permission</p>
            <p>Actions: Read and write. Card database and Scanner list open GitHub instead of running.</p>
          </div>
          <button type="button" onClick={onEdit} className="shrink-0 self-center font-bold underline-offset-2 hover:underline">
            Fix
          </button>
        </div>
      )}
    </div>
  );
}
function KeyForm({ onSaved, onClose, hasKey }) {
  const [token, setToken] = useState("");
  const [expires, setExpires] = useState(in90());
  const [error, setError] = useState("");
  const save = () => {
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token.trim())) return setError("That doesn't look like a GitHub key. It starts with github_pat_.");
    saveKey(token, expires);
    onSaved();
  };
  return (
    <div className="space-y-3 rounded-xl border bg-card p-3" data-key-form>
      <div className="flex items-center justify-between">
        <p className="font-bold">{hasKey ? "Replace the GitHub key" : "Add your GitHub key"}</p>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 hover:bg-muted">
          <X className="size-4" />
        </button>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>
          On GitHub: profile picture › <b>Settings</b> › <b>Developer settings</b> › <b>Personal access tokens</b> › <b>Fine-grained tokens</b> › <b>Generate new token</b>.{" "}
          <Link href="https://github.com/settings/personal-access-tokens/new">Open it</Link>
        </li>
        <li>Name it “Dex-Binder updates” and pick an expiration (90 days is fine).</li>
        <li>
          Repository access: <b>Only select repositories</b> › <b>dex-binder-ecosystem</b>.
        </li>
        <li>
          Permissions: <b>Contents</b> and <b>Actions</b>, both <b>Read and write</b>.
        </li>
        <li>Generate it, copy it, and paste it below. GitHub shows it only once.</li>
      </ol>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">GitHub key</span>
        <input type="password" autoComplete="off" spellCheck={false} value={token} onChange={(e) => (setToken(e.target.value), setError(""))} placeholder="github_pat_…" className="h-11 w-full rounded-lg border bg-background px-3 font-mono text-sm" />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Expires on</span>
        <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className="h-11 w-full rounded-lg border bg-background px-3 text-sm" />
        <span className="block text-xs text-muted-foreground">The date you picked on GitHub, so this page can warn you a week before.</span>
      </label>
      {error && <p className="text-sm font-semibold text-destructive" role="alert">{error}</p>}
      <p className="text-xs text-muted-foreground">It's kept only in this browser, and only works for this one repo. Never paste it in a chat.</p>
      <div className="flex gap-2">
        <Button className="h-11 flex-1 font-bold" onClick={save}>
          Save key
        </Button>
        {hasKey && (
          <Button variant="outline" className="h-11 font-bold" onClick={() => (removeKey(), onSaved())}>
            Remove key
          </Button>
        )}
      </div>
    </div>
  );
}

// ---- 1 tap: Where to find, read from Bulbapedia in this browser
function WhereRow({ canSave }) {
  const [before, setBefore] = useState(undefined);
  const [s, setS] = useState(null);
  const [file, setFile] = useState(null); // made but not saved (no key): the text to download
  const load = useCallback(() => siteJSON("where/index.json").then(setBefore), []);
  useEffect(() => {
    load();
  }, [load]);
  const busy = s?.kind === "busy";
  const go = async () => {
    setFile(null);
    setS({ kind: "busy", text: "Reading Bulbapedia… (about 15–30 seconds)" });
    let lists;
    try {
      lists = await readBulbapedia((step, steps) => setS({ kind: "busy", text: `Reading Bulbapedia… step ${step} of ${steps}` }));
    } catch (e) {
      return setS({
        kind: "failed",
        text: (
          <>
            <p>Bulbapedia didn't answer this browser. Nothing was changed.</p>
            <p className="text-xs opacity-80" data-details>Details: {String(e?.message || e)}</p>
            <p>Try on Wi-Fi, on mobile data, or on a computer. Or ask Claude to “update Where to find”.</p>
          </>
        ),
      });
    }
    const problem = checkLists(lists, before);
    if (problem) return setS({ kind: "failed", text: <p>The new lists don't look complete ({problem}), so nothing was saved. The app keeps the lists it has.</p> });
    const text = listsText(lists);
    const counts = (
      <p data-counts>
        {before ? `${num(before.products.length)} → ` : ""}
        {num(lists.products.length)} products, {before ? `${num(Object.keys(before.refs).length)} → ` : ""}
        {num(Object.keys(lists.refs).length)} cards
      </p>
    );
    if (!canSave) {
      setFile(text);
      return setS({
        kind: "done",
        text: (
          <>
            {counts}
            <p>Made, not saved (no working GitHub key). Download the file, then upload it to the docs/where folder on GitHub.</p>
          </>
        ),
      });
    }
    setS({ kind: "busy", text: "Saving to the app…" });
    try {
      const { sha } = await getFile("docs/where/index.json", false);
      await putFile("docs/where/index.json", text, sha, `Where to find: lists updated (${lists.products.length} products, ${Object.keys(lists.refs).length} cards) from the update page`);
    } catch (e) {
      setFile(text);
      return setS({ kind: "failed", text: <p>{whyFailed(e)} You can still download the file.</p> });
    }
    setS({
      kind: "done",
      text: (
        <>
          {counts}
          <p>Saved. The site updates in about a minute; phones get the new lists the next time they check (within a day).</p>
        </>
      ),
    });
    setBefore(JSON.parse(text));
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([file], { type: "application/json" }));
    a.download = "index.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  return (
    <Row id="where" name="Where to find" what={before === undefined ? "Decks, boxes, promos · checking…" : before ? `Decks, boxes, promos · ${day(before.built)} · ${num(before.products.length)} products` : "Decks, boxes, promos · not made yet"} side={<UpdateButton busy={busy} onClick={go} />}>
      <Status s={s} />
      {file && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="outline" className="h-10 font-bold" onClick={download}>
            <Download /> Download file
          </Button>
          <Button variant="outline" className="h-10 font-bold" asChild>
            <a href={`${GITHUB}/upload/main/docs/where`} target="_blank" rel="noopener">
              <ExternalLink /> Upload on GitHub
            </a>
          </Button>
        </div>
      )}
    </Row>
  );
}

// ---- 1 tap: a weekly GitHub job, run now and followed until it ends
function JobRow({ id, file, name, what, date, canRun, note }) {
  const [s, setS] = useState(null);
  const timer = useRef(0);
  const follow = useCallback((after) => {
    clearTimeout(timer.current);
    const look = async () => {
      let run = null;
      try {
        run = await lastRun(file);
      } catch {
        /* try again */
      }
      if (run && Date.parse(run.started) >= after - 60000) {
        if (run.status === "completed") {
          return setS(
            run.conclusion === "success"
              ? { kind: "done", text: <p>Done{note ? `. ${note}` : ""}</p> }
              : { kind: "failed", text: <p>The job didn't finish ({run.conclusion}). <Link href={run.url}>See what happened</Link></p> }
          );
        }
        setS({ kind: "busy", text: <p>Updating on GitHub… started {ago(Date.parse(run.started))}. You can leave this page; it carries on.</p> });
      }
      timer.current = setTimeout(look, 8000);
    };
    look();
  }, [file, note]);
  // a run already going when the page opens
  useEffect(() => {
    lastRun(file)
      .then((run) => run && run.status !== "completed" && follow(Date.parse(run.started)))
      .catch(() => {});
    return () => clearTimeout(timer.current);
  }, [file, follow]);
  const go = async () => {
    if (!canRun) return window.open(jobPage(file), "_blank", "noopener");
    const at = Date.now();
    setS({ kind: "busy", text: "Starting it on GitHub…" });
    try {
      await runJob(file);
    } catch (e) {
      return setS({ kind: "failed", text: <p>{whyFailed(e).replace("Nothing was saved.", "It didn't start.")}</p> });
    }
    follow(at);
  };
  return (
    <Row id={id} name={name} what={`${what} · ${date || "checking…"}`} side={<UpdateButton busy={s?.kind === "busy"} onClick={go} label={canRun ? "Update" : "Open GitHub"} />}>
      <Status s={s} />
    </Row>
  );
}

// ---- Needs typing: an English name for a new Japanese set (ja-sets.json)
const SET_ID = /^[\w.+-]{1,12}$/;
const pcSlug = (link, japanese) => {
  const m = String(link).match(japanese ? /pokemon-japanese-([a-z0-9&'’.-]+)/i : /\/(?:console|game)\/pokemon-([a-z0-9&'’.-]+)/i);
  if (!m) return null;
  const slug = m[1].toLowerCase();
  return !japanese && slug.startsWith("japanese-") ? null : slug;
};
function SaveLine({ canSave, path, busy, onSave }) {
  return canSave ? (
    <Button className="h-11 w-full font-bold" disabled={busy} onClick={onSave}>
      {busy && <Loader2 className="animate-spin" />} Save
    </Button>
  ) : (
    <Button variant="outline" className="h-11 w-full font-bold" asChild>
      <a href={editPage(path)} target="_blank" rel="noopener">
        <ExternalLink /> Edit on GitHub (no key)
      </a>
    </Button>
  );
}
const field = "h-11 w-full rounded-lg border bg-background px-3 text-sm";
function JaNameForm({ canSave }) {
  const [waiting, setWaiting] = useState(null); // [{ id, name, date }] or "error"
  const [pick, setPick] = useState("");
  const [other, setOther] = useState("");
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [s, setS] = useState(null);
  const load = useCallback(async () => {
    try {
      const [live, file] = await Promise.all([getJSON(`${TCGDEX}ja/sets`), siteJSON("ja-sets.json")]);
      const named = file?.sets || {};
      const found = live.filter((x) => x && !KNOWN_JA.has(x.id) && !JA_SETS[x.id] && !named[x.id] && x.cardCount?.official > 0);
      const dated = await Promise.all(found.map((x) => getJSON(`${TCGDEX}ja/sets/${encodeURIComponent(x.id)}`).then((d) => String(d.releaseDate || "").slice(0, 10)).catch(() => "").then((date) => ({ id: x.id, name: String(x.name || x.id), date }))));
      const list = dated.filter((x) => !x.date || Date.now() - Date.parse(x.date) < 365 * 864e5).sort((a, b) => b.date.localeCompare(a.date));
      setWaiting(list);
      setPick((p) => p || (list[0]?.id ?? "other"));
    } catch {
      setWaiting("error");
      setPick("other");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const id = pick === "other" ? other.trim() : pick;
  const save = async () => {
    if (!SET_ID.test(id)) return setS({ kind: "failed", text: <p>Type the set's TCGdex code (like M7).</p> });
    if (!name.trim()) return setS({ kind: "failed", text: <p>Type the English name.</p> });
    const slug = link.trim() ? pcSlug(link, true) : "";
    if (slug === null) return setS({ kind: "failed", text: <p>That isn't a PriceCharting link for a Japanese set. Leave it empty if you don't have it.</p> });
    setS({ kind: "busy", text: "Saving…" });
    try {
      const { sha, text } = await getFile("docs/ja-sets.json");
      const data = JSON.parse(text);
      data.sets = { ...(data.sets || {}), [id]: [name.trim().slice(0, 80), slug] };
      await putFile("docs/ja-sets.json", `${JSON.stringify(data, null, 2)}\n`, sha, `Japanese set name: ${id} → ${name.trim()} (from the update page)`);
    } catch (e) {
      return setS({ kind: "failed", text: <p>{whyFailed(e)}</p> });
    }
    setS({ kind: "done", text: <p>Saved {id} as “{name.trim()}”. Find card shows it the next time it opens (after the site updates, about a minute).</p> });
    setName("");
    setLink("");
    setOther("");
    setPick("");
    load();
  };
  const count = Array.isArray(waiting) ? waiting.length : 0;
  return (
    <div className="space-y-2 rounded-xl border bg-card p-3" data-row="ja-names">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-sm font-bold">English name for a Japanese set</p>
        {waiting === null ? (
          <span className="text-xs text-muted-foreground">checking…</span>
        ) : waiting === "error" ? (
          <span className="text-xs text-muted-foreground">couldn't check TCGdex</span>
        ) : count ? (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-900/50 dark:text-amber-100" data-waiting={count}>
            {count} waiting
          </span>
        ) : (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100" data-waiting="0">
            All named
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">New Japanese sets show their Japanese name in Find card until they get an English one here.</p>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Set</span>
        <select className={field} value={pick} onChange={(e) => setPick(e.target.value)}>
          {Array.isArray(waiting) &&
            waiting.map((x) => (
              <option key={x.id} value={x.id}>
                {x.id} · {x.name}
                {x.date ? ` (${x.date})` : ""}
              </option>
            ))}
          <option value="other">Another set (type its code)</option>
        </select>
      </label>
      {pick === "other" && <input className={field} value={other} onChange={(e) => setOther(e.target.value)} placeholder="TCGdex set code, e.g. M7" aria-label="Set code" />}
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">English name</span>
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Storm Emeralda" />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">PriceCharting link (optional)</span>
        <input className={field} value={link} onChange={(e) => setLink(e.target.value)} placeholder="pricecharting.com/console/pokemon-japanese-…" />
      </label>
      <SaveLine canSave={canSave} path="docs/ja-sets.json" busy={s?.kind === "busy"} onSave={save} />
      <Status s={s} />
    </div>
  );
}

// ---- Needs typing: a PriceCharting fix for an English set (pc-sets.json)
function PcFixForm({ canSave, enSets }) {
  const [fixes, setFixes] = useState(null);
  const [pick, setPick] = useState("");
  const [link, setLink] = useState("");
  const [s, setS] = useState(null);
  const load = useCallback(() => siteJSON("pc-sets.json").then((x) => setFixes(x?.sets || {})), []);
  useEffect(() => {
    load();
  }, [load]);
  const save = async () => {
    if (!pick) return setS({ kind: "failed", text: <p>Pick the set.</p> });
    const slug = pcSlug(link, false);
    if (!slug) return setS({ kind: "failed", text: <p>Paste the link of the right PriceCharting page (a card's or the set's page).</p> });
    setS({ kind: "busy", text: "Saving…" });
    try {
      const { sha, text } = await getFile("docs/pc-sets.json");
      const data = JSON.parse(text);
      data.sets = { ...(data.sets || {}), [pick]: slug };
      await putFile("docs/pc-sets.json", `${JSON.stringify(data, null, 2)}\n`, sha, `PriceCharting fix: ${pick} → ${slug} (from the update page)`);
    } catch (e) {
      return setS({ kind: "failed", text: <p>{whyFailed(e)}</p> });
    }
    setS({ kind: "done", text: <p>Saved. Open in browser goes to pokemon-{slug} the next time the app opens (after the site updates, about a minute).</p> });
    setLink("");
    load();
  };
  const n = fixes ? Object.keys(fixes).length : null;
  return (
    <div className="space-y-2 rounded-xl border bg-card p-3" data-row="pc-fix">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-sm font-bold">PriceCharting fix</p>
        <span className="text-xs text-muted-foreground">{n === null ? "checking…" : n === 1 ? "1 fix" : `${n} fixes`}</span>
      </div>
      <p className="text-xs text-muted-foreground">Only when a set's Open in browser goes to the wrong PriceCharting page. For one card's number, tell Claude.</p>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Set</span>
        <select className={field} value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Pick a set</option>
          {enSets.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
              {fixes?.[x.id] ? ` (fixed: ${fixes[x.id]})` : ""}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Link of the right PriceCharting page</span>
        <input className={field} value={link} onChange={(e) => setLink(e.target.value)} placeholder="pricecharting.com/game/pokemon-…" />
      </label>
      <SaveLine canSave={canSave} path="docs/pc-sets.json" busy={s?.kind === "busy"} onSave={save} />
      <Status s={s} />
    </div>
  );
}

// ---- Live in the app: quick checks that each source answers
function LiveRow({ name, what, check }) {
  const [state, setState] = useState("checking");
  useEffect(() => {
    if (!check) return setState("skip");
    check().then(
      (ok) => setState(ok ? "ok" : "bad"),
      () => setState("bad")
    );
  }, [check]);
  return (
    <Row
      id={`live-${name}`}
      name={name}
      what={what}
      side={
        <span className={cn("shrink-0 text-xs font-bold", state === "ok" && "text-emerald-700 dark:text-emerald-300", state === "bad" && "text-destructive", (state === "checking" || state === "skip") && "text-muted-foreground")} data-live={state}>
          {state === "ok" ? (
            <>
              <Check className="mr-0.5 inline size-3.5" />
              Working
            </>
          ) : state === "bad" ? (
            "Not answering"
          ) : state === "skip" ? (
            "Not checked here"
          ) : (
            "Checking…"
          )}
        </span>
      }
    />
  );
}
const checkPrices = () => getJSON(`${TCGDEX}en/cards/swsh12-156`).then((c) => !!(c.pricing?.tcgplayer || c.pricing?.cardmarket));
const checkRates = () =>
  getJSON("https://api.frankfurter.dev/v2/rates?base=USD&quotes=PHP")
    .then((x) => !!x)
    .catch(() => getJSON("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json").then((x) => !!x?.usd));

// ---- Waiting on TCGdex: cards the scanner list couldn't add yet (no picture)
function Waiting({ build, names }) {
  if (!build) return <Row id="waiting" name="Not in the scanner yet" what="Checking…" />;
  const bySet = {};
  for (const f of build.failed || []) {
    const m = String(f).match(/^(en|ja):(.+)-[^-]+ no picture$/);
    if (m) bySet[`${m[1]}:${m[2]}`] = (bySet[`${m[1]}:${m[2]}`] || 0) + 1;
  }
  const sets = Object.entries(bySet).sort((a, b) => b[1] - a[1]);
  const total = sets.reduce((n, [, c]) => n + c, 0);
  return (
    <Row id="waiting" name="Not in the scanner yet" what={total ? `${num(total)} cards in ${sets.length} sets have no TCGdex picture yet. They come in by themselves.` : "Nothing waiting"}>
      {total > 0 && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {sets
            .slice(0, 8)
            .map(([k, c]) => `${names[k] || k.replace(/^(en|ja):/, "")}${k.startsWith("ja:") ? " (Japanese)" : ""} · ${c}`)
            .join(" · ")}
          {sets.length > 8 ? ` · and ${sets.length - 8} more` : ""}
        </p>
      )}
    </Row>
  );
}

// ---- The page
export default function UpdatePage() {
  const [key, setKey] = useState(() => readKey());
  const [info, setInfo] = useState(null);
  const [editing, setEditing] = useState(false);
  const [finder, setFinder] = useState(null);
  const [scan, setScan] = useState(null);
  const [build, setBuild] = useState(null);
  const [enSets, setEnSets] = useState([]);
  const [names, setNames] = useState({});
  useEffect(() => {
    setInfo(null);
    checkKey(key).then(setInfo);
  }, [key]);
  useEffect(() => {
    siteJSON("finder/manifest.json").then(setFinder);
    siteJSON("scan/version.json").then(setScan);
    siteJSON("scan/build.json").then(setBuild);
    Promise.all([getJSON(`${TCGDEX}en/sets`).catch(() => []), getJSON(`${TCGDEX}ja/sets`).catch(() => [])]).then(([en, ja]) => {
      setEnSets(en.filter((x) => !/^(A\d|B\d|P-)/.test(x.id)).reverse());
      setNames(Object.fromEntries([...en.map((x) => [`en:${x.id}`, x.name]), ...ja.map((x) => [`ja:${x.id}`, JA_SETS[x.id]?.[0] || x.name])]));
    });
  }, []);
  const usable = info && ["ok", "soon"].includes(info.state);
  const canRun = usable && !info.missing?.includes("Actions");
  const checkSets = useCallback(() => getJSON(`${TCGDEX}en/sets`).then((x) => Array.isArray(x) && x.length > 100), []);
  return (
    <div className="mx-auto max-w-lg space-y-5 p-4 pb-10">
      <header className="space-y-1">
        <a href="./" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Dex-Binder
        </a>
        <h1 className="text-2xl font-extrabold">Update Dex-Binder data</h1>
        <p className="text-sm text-muted-foreground">Every list the app uses, and how it's kept up to date. Only for the app's owner: saving needs your GitHub key.</p>
      </header>

      <KeyNotice info={info} onEdit={() => setEditing(true)} />
      {editing && (
        <KeyForm
          hasKey={!!key}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            setKey(readKey());
          }}
        />
      )}

      <Section title="1 tap">
        <WhereRow canSave={usable} />
        <JobRow id="finder" file="finder-db.yml" name="Card database" what={`Advance Finder, My Dex · runs by itself Mondays`} date={finder ? day(Date.parse(finder.en?.built)) : ""} canRun={canRun} note="The scanner list updates by itself next." />
        <JobRow id="scan" file="scan-index.yml" name="Scanner list" what="Cards the scanner knows · runs after the card database" date={scan ? `${day(Date.parse(scan.built))} · ${num(scan.cards)} cards` : ""} canRun={canRun} />
      </Section>

      <Section title="Needs typing">
        <JaNameForm canSave={usable} />
        <PcFixForm canSave={usable} enSets={enSets} />
      </Section>

      <Section title="Live in the app, nothing to update">
        <LiveRow name="Prices" what="TCGplayer and Cardmarket (from TCGdex)" check={checkPrices} />
        <LiveRow name="PriceCharting" what="Opens in the card window" check={null} />
        <LiveRow name="Currency rates" what="Frankfurter" check={checkRates} />
        <LiveRow name="New sets" what="TCGdex, English and Japanese" check={checkSets} />
      </Section>

      <Section title="Waiting on TCGdex, comes in by itself">
        <Waiting build={build} names={names} />
      </Section>
    </div>
  );
}
