import { useEffect } from "react";

// The phone's Back button (and the browser's Back) inside a one-page app.
//
// Without this, Back leaves the app at once. With it, Back does what you expect:
//   1. closes the window on top (a card, Find card, Backup, the photo viewer, the phone menu…)
//   2. goes back to the page you were on before (My Binder, My Dex, Slab Label Maker: Edit / Preview)
//   3. at the start, says "Press back again to exit"; a second Back then leaves
// Each open window and each page you went to is one step in the browser's history. The app's own first entry is
// the "root": landing there means Back was pressed with nothing left to go back to.
//
// Browsers ignore history steps a page adds without a tap (so sites can't trap you), so the first step is only
// added on your first tap, and again on the first tap after "Press back again to exit".
//
// On a computer, closing the tab or reloading also asks "Leave site?" (the browser's own words; it can't be
// changed, and Safari on iPhone never shows it). Everything is saved the moment it changes, so this only guards
// against leaving by accident.

let pending = 0; // our own history.back() calls not yet answered by a popstate
let queue = []; // steps asked for while one of those is on its way: added once it has arrived
let layers = []; // open windows, oldest first: each has one history step (by id)
let byBack = 0; // windows being closed because Back was pressed: their step is already gone
let nextId = 1;
let onPage = null; // App: go to a page from history, or say "Press back again to exit"
let armed = false; // the first step above the root exists
let leaving = false;

function push(state) {
  if (pending) queue.push(state);
  else history.pushState(state, "");
}

// Pages: a page you went to adds a step (not when the page came from Back itself)
export function pagePushed(tab) {
  if (armed) push({ dex: "page", tab });
}

// Windows: opening adds a step; closing on screen (X, Done, a tap outside) takes it away again
export function layerOpened() {
  const id = nextId++;
  layers.push(id);
  push({ dex: "layer", id });
  return id;
}
export function layerClosed(id) {
  layers = layers.filter((x) => x !== id);
  if (byBack) {
    byBack--;
    return;
  }
  const waiting = queue.findIndex((s) => s.id === id);
  if (waiting >= 0) return void queue.splice(waiting, 1); // its step was never added
  pending++;
  history.back();
}

// A window that is open while the component is on screen (the shared dialog uses it, and the phone menu)
export function useBackLayer(active = true) {
  useEffect(() => {
    if (!active) return;
    const id = layerOpened();
    return () => layerClosed(id);
  }, [active]);
}

// Reloads that the app itself asks for (a new version, the error screen) don't ask "Leave site?"
export const allowLeave = () => {
  leaving = true;
};

// Set up once by App. page(tab | null): a page step was reached (tab), or the root (null).
export function startBack(page, tab) {
  onPage = page;
  history.replaceState({ dex: "root" }, "");
  const arm = (e) => {
    // only real taps and key presses count (Escape doesn't, for browsers)
    if (armed || !e.isTrusted || e.key === "Escape") return;
    armed = true;
    push({ dex: "page", tab: tab() });
  };
  const onPop = (e) => {
    if (pending) {
      pending--;
      if (!pending) {
        const later = queue;
        queue = [];
        later.forEach((s) => history.pushState(s, ""));
      }
      return;
    }
    if (layers.length) {
      // Back closes the top window: the dialogs close on Escape, and so does the phone menu
      byBack++;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
      // a window that didn't close keeps a step, so the next Back is for it again
      setTimeout(() => {
        if (byBack) {
          byBack--;
          push({ dex: "layer", id: layers[layers.length - 1] });
        }
      }, 400);
      return;
    }
    if (e.state?.dex === "page") return onPage?.(e.state.tab);
    // The root: nothing left to go back to. The next Back leaves, unless you tap first.
    armed = false;
    onPage?.(null);
  };
  const onLeave = (e) => {
    if (leaving) return;
    e.preventDefault();
    e.returnValue = "";
  };
  const computer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  window.addEventListener("click", arm, true);
  window.addEventListener("keydown", arm, true);
  window.addEventListener("popstate", onPop);
  if (computer) window.addEventListener("beforeunload", onLeave);
  return () => {
    window.removeEventListener("click", arm, true);
    window.removeEventListener("keydown", arm, true);
    window.removeEventListener("popstate", onPop);
    window.removeEventListener("beforeunload", onLeave);
  };
}
