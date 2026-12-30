// Dex-Binder's update status: docs/updates.json (read by the app's Debug mode window, view only) and UPDATES.md
// (the same, readable on GitHub). Both are written only by this script, run by Claude in the workspace when the owner
// asks ("check updates", "update Where to find", ...). Nothing in the app or on the site can change them.
//
//   node tools/updates.mjs check            checks every item and writes both files (Where to find reads Bulbapedia,
//                                           about 15 s; behind a proxy run with NODE_USE_ENV_PROXY=1)
//   node tools/updates.mjs log <item> "<text>"   adds a log line (after an update) and writes both files
//
// docs/updates.json is public with the app: it names no tools (how: auto | manual | live; log by: auto | manual),
// and the ask-for words stay in UPDATES.md only.
// Items: card database, scanner list and Collectr pages (weekly GitHub jobs: their own files' dates, and their runs since the last
// check go in the log), Where to find (new or removed products on Bulbapedia since the lists were made), Japanese set
// names (Japanese sets in the card database with no English name), PriceCharting fixes (only when the owner reports a
// wrong page), TCGdex pictures (cards the scanner list couldn't add), and the live ones (prices, rates, new sets).
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const REPO = "WMJaz/dex-binder-ecosystem";
const JSON_OUT = process.env.UPDATES_JSON || "docs/updates.json";
const MD_OUT = process.env.UPDATES_MD || "UPDATES.md";
const DAY = 864e5;
const LOG_KEEP = 30;

// The items, in the order they show. how: auto | claude | live
export const ITEMS = [
  { id: "finder", name: "Card database", what: "Advance Finder, My Dex", how: "auto", schedule: "Every Monday 3:17 am (Manila)" },
  { id: "scan", name: "Scanner list", what: "Cards the scanner knows", how: "auto", schedule: "Mondays, right after the card database" },
  { id: "previews", name: "Blurry previews", what: "Shown while card pictures load", how: "auto", schedule: "With the scanner list, for new cards" },
  { id: "collectr", name: "Collectr pages", what: "Cards matched to their own Collectr page", how: "auto", schedule: "Mondays, right after the card database" },
  { id: "where", name: "Where to find", what: "Decks, boxes, promos, Prize Packs", how: "manual", schedule: "When new products come out", ask: "update Where to find" },
  { id: "ja-names", name: "Japanese set names", what: "English names for new Japanese sets", how: "manual", schedule: "When a new Japanese set appears", ask: "check updates" },
  { id: "pc-fixes", name: "PriceCharting fixes", what: "When Open in browser goes to the wrong page", how: "manual", schedule: "Only when a wrong page is found", ask: "tell Claude the card or set" },
  { id: "pictures", name: "TCGdex pictures", what: "Cards the scanner can't learn yet", how: "auto", schedule: "With the scanner list, when TCGdex adds them" },
  { id: "live", name: "Prices, rates, new sets", what: "PriceCharting, TCGplayer, Cardmarket, currencies, TCGdex sets", how: "live", schedule: "Live in the app" },
];
// The app shows these words (Debug mode); nothing there names the tools behind the updates
const HOW = { auto: "Automatic", manual: "Manual update", live: "Live" };
const BY = { auto: "automatic", manual: "by hand", GitHub: "automatic", Claude: "by hand" };
export const STATUS = { ok: "Up to date", needs: "Needs update", waiting: "Waiting", failed: "Job failed", late: "Late", live: "Live", none: "None needed" };

const readJSON = async (file, fallback = null) => {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return fallback;
  }
};
const runsOf = async (file, since) => {
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${file}/runs?per_page=20&branch=main`, { headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const runs = (await r.json()).workflow_runs || [];
  return runs.filter((x) => Date.parse(x.created_at) > since).map((x) => ({ at: x.created_at, status: x.status, conclusion: x.conclusion, event: x.event }));
};
const how = (e) => (e === "schedule" ? "weekly run" : e === "workflow_dispatch" ? "run by hand" : e === "workflow_run" ? "after the card database" : e === "push" ? "after a code change" : e);
const day = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" }) : "");
const stamp = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" }) : "");

// A weekly job's state from its runs: failed (newest finished run failed), late (no run in 8 days), else ok
function jobState(runs, lastFile) {
  const done = runs.filter((x) => x.status === "completed");
  if (done[0] && done[0].conclusion !== "success") return ["failed", `Last run ${done[0].conclusion} (${day(done[0].at)})`];
  const newest = Date.parse(done[0]?.at || lastFile || 0);
  if (Date.now() - newest > 8 * DAY) return ["late", `No run since ${day(new Date(newest).toISOString())}`];
  return ["ok", ""];
}

export async function check({ readWhere } = {}) {
  const before = await readJSON(JSON_OUT, { items: [], log: [] });
  const since = Date.parse(before.checked || 0) || Date.now() - 14 * DAY;
  const log = [...(before.log || [])];
  const items = {};
  const finder = await readJSON("docs/finder/manifest.json");
  const scan = await readJSON("docs/scan/version.json");
  const build = await readJSON("docs/scan/build.json");
  const collectr = await readJSON("docs/collectr/manifest.json");

  // Weekly jobs: dates from their own files, state and log lines from their runs since the last check
  for (const [id, file, last] of [
    ["finder", "finder-db.yml", finder?.en?.built],
    ["scan", "scan-index.yml", scan?.built],
    ["collectr", "collectr-ids.yml", collectr?.built],
  ]) {
    let runs = [];
    try {
      runs = await runsOf(file, since - 1);
    } catch (e) {
      items[id] = { status: "ok", note: `Couldn't read the job's runs (${e.message})`, last };
      continue;
    }
    for (const r of runs.filter((x) => x.status === "completed").reverse())
      log.push({ at: r.at, item: id, by: "auto", text: `${how(r.event)}: ${r.conclusion === "success" ? "finished" : r.conclusion}` });
    const [status, note] = jobState(await runsOf(file, 0).catch(() => runs), last);
    const counts = id === "collectr" && collectr ? `${collectr.counts.ja.matched.toLocaleString("en-US")} Japanese · ${collectr.counts.en.matched.toLocaleString("en-US")} English cards` : "";
    items[id] = { status, note: note || counts || (id === "scan" && scan?.cards ? `${scan.cards.toLocaleString("en-US")} cards` : finder?.en ? `${(finder.en.cards + (finder.ja?.cards || 0)).toLocaleString("en-US")} cards` : ""), last };
  }

  // Where to find: read Bulbapedia again (not saved) and compare
  const where = await readJSON("docs/where/index.json");
  const whereLast = where?.built ? new Date(where.built).toISOString() : "";
  if (readWhere) {
    try {
      const fresh = await readWhere();
      const had = new Set((where?.products || []).map((p) => p[0]));
      const now = new Set(fresh.products.map((p) => p[0]));
      const added = [...now].filter((n) => !had.has(n));
      const gone = [...had].filter((n) => !now.has(n));
      const cards = Object.keys(fresh.refs).length - Object.keys(where?.refs || {}).length;
      const changed = added.length || gone.length || cards;
      items.where = {
        status: changed ? "needs" : "ok",
        note: changed ? [added.length && `${added.length} new product${added.length === 1 ? "" : "s"}${added.length <= 3 ? `: ${added.join(", ")}` : ""}`, gone.length && `${gone.length} removed`, cards && `${cards > 0 ? "+" : ""}${cards} cards`].filter(Boolean).join(" · ") : `${(where?.products || []).length.toLocaleString("en-US")} products`,
        last: whereLast,
      };
    } catch (e) {
      items.where = { status: "ok", note: `Couldn't read Bulbapedia (${e.message})`, last: whereLast };
    }
  } else items.where = { ...(before.items?.find((x) => x.id === "where") || {}), last: whereLast };

  // Japanese set names: Japanese sets in the card database the app has no English name for (newer than a year)
  const { JA_SETS, KNOWN_JA } = await import("../dexbinder-frontend/src/label-maker/japan.js");
  const named = (await readJSON("docs/ja-sets.json"))?.sets || {};
  const ja = (await readJSON("docs/finder/ja.json"))?.sets || [];
  const unnamed = ja.filter(([id, , , date, official]) => official > 0 && !KNOWN_JA.has(id) && !JA_SETS[id] && !named[id] && (!date || Date.now() - Date.parse(date) < 365 * DAY));
  items["ja-names"] = { status: unnamed.length ? "needs" : "ok", note: unnamed.length ? `${unnamed.length} without an English name: ${unnamed.map(([id, name]) => `${id} ${name}`).join(", ")}` : `${Object.keys(named).length} added by hand`, last: before.items?.find((x) => x.id === "ja-names")?.last || "" };

  // PriceCharting fixes: nothing to check on its own
  const pc = (await readJSON("docs/pc-sets.json"))?.sets || {};
  items["pc-fixes"] = { status: "none", note: `${Object.keys(pc).length} fix${Object.keys(pc).length === 1 ? "" : "es"}`, last: before.items?.find((x) => x.id === "pc-fixes")?.last || "" };

  // TCGdex pictures: what the scanner list couldn't add
  const missing = (build?.failed || []).filter((f) => / no picture$/.test(f));
  const sets = new Set(missing.map((f) => f.replace(/-[^-]+ no picture$/, "")));
  items.pictures = { status: missing.length ? "waiting" : "ok", note: missing.length ? `${missing.length} cards in ${sets.size} sets` : "", last: scan?.built || "" };
  // Blurry previews: made by the scanner job after the scanner list (tools/previews.mjs)
  const pv = await readJSON("docs/previews/manifest.json");
  const pvBuild = await readJSON("docs/previews/build.json");
  const pvNoPic = (pvBuild?.failed || []).filter((f) => / no picture$/.test(f)).length;
  const pvFailed = (pvBuild?.failed || []).length - pvNoPic;
  items.previews = !pv
    ? { status: "waiting", note: "First run not finished yet", last: "" }
    : pvBuild?.left
      ? { status: "waiting", note: `${pv.cards.toLocaleString("en-US")} cards · ${pvBuild.left.toLocaleString("en-US")} left for the next run`, last: pv.built }
      : { status: "ok", note: [`${pv.cards.toLocaleString("en-US")} cards`, pvNoPic && `${pvNoPic} waiting for TCGdex pictures`, pvFailed && `${pvFailed} couldn't be made`].filter(Boolean).join(" · "), last: pv.built };
  items.live = { status: "live", note: "", last: "" };

  return write({ checked: new Date().toISOString(), items: ITEMS.map((it) => ({ ...it, ...items[it.id] })), log });
}

export async function addLog(item, text) {
  const data = await readJSON(JSON_OUT, null);
  if (!data) throw new Error("run check first");
  const at = new Date().toISOString();
  data.log.push({ at, item, by: "manual", text });
  data.items = data.items.map((x) => (x.id === item ? { ...x, last: ["where", "finder", "scan", "pictures", "previews"].includes(item) ? x.last : at, status: x.status === "needs" ? "ok" : x.status } : x));
  return write(data);
}

async function write(data) {
  data.log = [...data.log].sort((a, b) => a.at.localeCompare(b.at)).slice(-LOG_KEEP).map((l) => ({ ...l, by: l.by === "GitHub" || l.by === "auto" ? "auto" : "manual" }));
  data.items = data.items.map((it) => ({ ...it, how: it.how === "claude" ? "manual" : it.how }));
  // the public file: no ask-for words (they name who to ask)
  const pub = { ...data, items: data.items.map(({ ask, ...it }) => it) }; // eslint-disable-line no-unused-vars
  await writeFile(JSON_OUT, `${JSON.stringify({ v: 1, ...pub }, null, 1)}\n`);
  await writeFile(MD_OUT, markdown(data));
  return data;
}

export function markdown({ checked, items, log }) {
  const asks = Object.fromEntries(ITEMS.map((it) => [it.id, it.ask]));
  const row = (it) => `| ${it.name} | ${it.what} | ${HOW[it.how] || HOW.manual}${asks[it.id] ? ` (ask Claude: “${asks[it.id]}”)` : ""} | ${it.schedule} | ${STATUS[it.status] || "—"}${it.note ? `: ${it.note}` : ""} | ${it.how === "live" ? "Always current" : day(it.last) || "—"} |`;
  const name = Object.fromEntries(ITEMS.map((it) => [it.id, it.name]));
  return [
    "# Dex-Binder updates",
    "",
    "Status of every data list the app uses. Written by Claude (`node tools/updates.mjs`); the app's Debug mode shows the same, view only.",
    "",
    `**Last checked by Claude:** ${stamp(checked)}`,
    "",
    "| What | Used for | How it updates | Schedule | Status | Last updated |",
    "|---|---|---|---|---|---|",
    ...items.map(row),
    "",
    "Only the “Manual update” items need you: ask Claude **“check updates”** to see what's needed, or ask for one by name.",
    "",
    "## Log",
    "",
    ...(log.length ? [...log].reverse().map((l) => `- ${stamp(l.at)} · ${name[l.item] || l.item} · ${l.text} (${BY[l.by] || l.by})`) : ["- Nothing yet"]),
    "",
  ].join("\n");
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const [cmd, item, text] = process.argv.slice(2);
  if (cmd === "check") {
    const { readBulbapedia } = await import("../dexbinder-frontend/src/label-maker/bulbapedia.js");
    const data = await check({ readWhere: () => readBulbapedia(() => {}) });
    for (const it of data.items) console.log(`${it.name}: ${STATUS[it.status]}${it.note ? ` · ${it.note}` : ""}`);
  } else if (cmd === "log" && item && text) {
    await addLog(item, text);
    console.log("Logged.");
  } else {
    console.error('Use: node tools/updates.mjs check | log <item> "<text>"');
    process.exit(1);
  }
}
