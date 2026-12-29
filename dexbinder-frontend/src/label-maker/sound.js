import { useSyncExternalStore } from "react";
import sparkleUrl from "./sparkle.mp3"; // made for the app (V 1.12.3); the build puts it inside the page, so it works offline

// Sound (V 1.12.3): a short sparkle plays with a shiny Dark mode flip. It is on unless turned off with the Sound switch in
// the Debug mode window (kept in "dexSound"; it stays as set after debug mode is off).
const KEY = "dexSound";
const subs = new Set();
const read = () => {
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
};
export function setSound(on) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "0");
  } catch {}
  subs.forEach((f) => f());
}
const subscribe = (f) => (subs.add(f), () => subs.delete(f));
export const useSound = () => useSyncExternalStore(subscribe, read, () => true);

let ctx;
let clip; // the decoded sparkle, kept after the first shiny flip
const bytes = () => {
  const b64 = sparkleUrl.slice(sparkleUrl.indexOf(",") + 1);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
};
// delay (seconds) lines the sound up with the sparkle, which starts 0.45 s after the tap (theme.css)
export function playSparkle(delay = 0) {
  if (!read()) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx ||= new Ctx(); // made on the tap itself, so the browser lets it play
    if (ctx.state === "suspended") ctx.resume();
    const at = ctx.currentTime + delay;
    const go = (buffer) => {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;
      gain.gain.value = 0.55;
      src.connect(gain).connect(ctx.destination);
      src.start(Math.max(at, ctx.currentTime));
      window.__sparklePlayed = (window.__sparklePlayed || 0) + 1; // for the tests: how many played, and the wait before the last
      window.__sparkleWait = Math.max(0, at - ctx.currentTime);
    };
    if (clip) return go(clip);
    ctx.decodeAudioData(bytes()).then((b) => go((clip = b)), () => {});
  } catch {}
}
