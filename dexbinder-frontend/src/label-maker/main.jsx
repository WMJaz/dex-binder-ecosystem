import { Component } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./theme.css";
import "./label.css";
import { registerOffline } from "./update";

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
    location.reload();
  };
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 480, margin: "0 auto" }}>
        <h1 style={{ fontSize: 20 }}>Something went wrong</h1>
        <p>Try reloading the page. If it keeps happening, your saved labels may be damaged: clearing them starts fresh.</p>
        <p style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={{ padding: "10px 16px" }} onClick={() => location.reload()}>Reload</button>
          <button style={{ padding: "10px 16px" }} onClick={this.clear}>Clear saved labels and reload</button>
        </p>
      </div>
    );
  }
}

createRoot(document.getElementById("root")).render(<Safety><App /></Safety>);
registerOffline();
