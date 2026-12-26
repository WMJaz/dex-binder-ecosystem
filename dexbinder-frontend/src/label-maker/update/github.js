// The update page's GitHub side: the owner's key (a fine-grained token for this repo only, kept in this browser
// only), checking it, saving a file into the repo, and running the weekly jobs now. GitHub's API answers browsers
// (CORS), so this runs in the page itself; nothing goes anywhere but api.github.com.
export const REPO = "WMJaz/dex-binder-ecosystem";
export const GITHUB = `https://github.com/${REPO}`;
const API = `https://api.github.com/repos/${REPO}`;
const KEY = "dexUpdateKey"; // { token, expires: "YYYY-MM-DD" | "" , saved }
const DAY = 24 * 60 * 60 * 1000;

export function readKey() {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) || "null");
    return k && typeof k.token === "string" && k.token ? k : null;
  } catch {
    return null;
  }
}
export function saveKey(token, expires) {
  const k = { token: token.trim(), expires: expires || "", saved: Date.now() };
  localStorage.setItem(KEY, JSON.stringify(k));
  return k;
}
export const removeKey = () => localStorage.removeItem(KEY);

// A readable error with GitHub's own words; status: the HTTP status (0: no answer)
export class GitHubError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
async function call(path, { method = "GET", body, token = readKey()?.token, raw } = {}) {
  let r;
  try {
    r = await fetch(path.startsWith("http") ? path : `${API}${path}`, {
      method,
      cache: "no-store",
      headers: {
        Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new GitHubError(0, "GitHub couldn't be reached (no internet?)");
  }
  if (r.ok) return { r, json: r.status === 204 ? null : raw ? await r.text() : await r.json() };
  let said = "";
  try {
    said = (await r.json()).message || "";
  } catch {
    /* no words */
  }
  throw new GitHubError(r.status, said || `GitHub answered ${r.status}`);
}

// The key's state, for the notice at the top: { state, expires, missing }
// state: none | ok | soon (7 days or less) | expired | bad (wrong, deleted, or not for this repo) | offline
// missing: permissions it lacks that can be seen without changing anything ("Actions")
export async function checkKey(key = readKey()) {
  if (!key) return { state: "none" };
  const stored = key.expires ? Date.parse(`${key.expires}T23:59:59`) : NaN;
  let expires = Number.isFinite(stored) ? stored : NaN;
  try {
    const { r } = await call("", { token: key.token });
    const header = r.headers.get("github-authentication-token-expiration"); // "2027-03-26 12:00:00 UTC", when readable
    if (header && Number.isFinite(Date.parse(header.replace(" UTC", "Z").replace(" ", "T")))) expires = Date.parse(header.replace(" UTC", "Z").replace(" ", "T"));
  } catch (e) {
    if (e.status === 0) return { state: "offline" };
    if (e.status === 401 && Number.isFinite(expires) && expires < Date.now()) return { state: "expired", expires };
    return { state: "bad", status: e.status };
  }
  const missing = [];
  try {
    await call("/actions/workflows?per_page=1", { token: key.token });
  } catch (e) {
    if (e.status === 403 || e.status === 404) missing.push("Actions");
  }
  if (Number.isFinite(expires) && expires < Date.now()) return { state: "expired", expires, missing };
  if (Number.isFinite(expires) && expires - Date.now() <= 7 * DAY) return { state: "soon", expires, missing };
  return { state: "ok", expires: Number.isFinite(expires) ? expires : null, missing };
}

// Why a save or run failed, in plain words
export function whyFailed(e) {
  if (e?.status === 0) return "GitHub couldn't be reached. Check the internet and try again.";
  if (e?.status === 401) return "The GitHub key doesn't work any more (expired or deleted). Nothing was saved. Add a new key at the top.";
  if (e?.status === 403) return "The GitHub key isn't allowed to do this. Give it Contents and Actions: Read and write. Nothing was saved.";
  if (e?.status === 404) return "The GitHub key can't see the app's repo. Make it for dex-binder-ecosystem. Nothing was saved.";
  if (e?.status === 409) return "The file changed on GitHub at the same time. Try again.";
  return `${e?.message || e}. Nothing was saved.`;
}

const utf8ToBase64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

// A file in the repo: { sha, text } (text only when asked; GitHub's raw answer, any size)
export async function getFile(path, withText = true) {
  const { json } = await call(`/contents/${path}?ref=main`);
  if (!withText) return { sha: json.sha, text: null };
  const { json: text } = await call(`/contents/${path}?ref=main`, { raw: true });
  return { sha: json.sha, text };
}
// Saves a file (a new commit on main; the site updates in about a minute)
export async function putFile(path, text, sha, message) {
  const { json } = await call(`/contents/${path}`, { method: "PUT", body: { message, content: utf8ToBase64(text), sha, branch: "main" } });
  return json?.commit?.html_url || "";
}

// The weekly jobs: run one now, and follow its newest run
export const runJob = (file) => call(`/actions/workflows/${file}/dispatches`, { method: "POST", body: { ref: "main" } });
export async function lastRun(file) {
  const { json } = await call(`/actions/workflows/${file}/runs?per_page=1&branch=main`, { token: readKey()?.token });
  const run = json?.workflow_runs?.[0];
  return run ? { id: run.id, status: run.status, conclusion: run.conclusion, started: run.run_started_at || run.created_at, url: run.html_url, event: run.event } : null;
}
export const jobPage = (file) => `${GITHUB}/actions/workflows/${file}`;
export const editPage = (path) => `${GITHUB}/edit/main/${path}`;
