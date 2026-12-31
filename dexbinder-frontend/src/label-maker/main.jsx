import { Component } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { SharedView } from "./Share";
import { isShareLink } from "./share";
import "./theme.css";
import "./label.css";
import { registerOffline } from "./update";
import { saveToDevice } from "./backup";
import { hideSplash } from "./LoadingScreen";
import { loadTrainer } from "./Trainer";
import { allowLeave } from "./back";

// A backup file made straight from what is saved, for when the app itself can't open.
// It has the same form as a normal backup, so Backup › Choose backup file can restore it.
function rescue() {
  const read = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  };
  const labels = read("slabLabels");
  const data = { app: "dex-binder", version: 1, savedAt: new Date().toISOString(), trainer: loadTrainer(), labels: Array.isArray(labels) ? labels : [], sheet: read("slabSheet"), collection: read("dexCollection") || { cards: [], binders: [] }, decks: read("dexDecks") || [] };
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  saveToDevice(new File([JSON.stringify(data, null, 1)], `dex-binder-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`, { type: "application/json" }));
}

// If something goes wrong, show a way out instead of a blank page
class Safety extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  clear = () => {
    try {
      localStorage.removeItem("slabLabels");
      localStorage.removeItem("slabSheet");
    } catch {}
    allowLeave();
    location.reload();
  };
  componentDidCatch() {
    hideSplash(); // the error screen must not stay hidden behind the opening screen
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 480, margin: "0 auto" }}>
        <h1 style={{ fontSize: 20 }}>Something went wrong</h1>
        <p>Try reloading the page. If it keeps happening, your saved labels may be damaged: clearing them starts fresh. Your collection and binders are kept.</p>
        <p>To be safe, save a backup file first. It holds your labels, collection and binders.</p>
        <p style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={{ padding: "10px 16px" }} onClick={() => (allowLeave(), location.reload())}>Reload</button>
          <button style={{ padding: "10px 16px" }} onClick={rescue}>Save a backup file</button>
          <button style={{ padding: "10px 16px" }} onClick={this.clear}>Clear saved labels and reload</button>
        </p>
      </div>
    );
  }
}

// A shared binder's link opens the view-only page instead of the app (nothing of yours is shown or changed)
const viewing = isShareLink();
if (viewing) document.querySelector("#splash .msg")?.replaceChildren("Opening the binder…"); // a visitor: not their collection
createRoot(document.getElementById("root")).render(<Safety>{viewing ? <SharedView /> : <App />}</Safety>);
addEventListener("hashchange", () => (viewing || isShareLink()) && (allowLeave(), location.reload()));
registerOffline();
setTimeout(hideSplash, 15000); // the opening screen never stays forever
