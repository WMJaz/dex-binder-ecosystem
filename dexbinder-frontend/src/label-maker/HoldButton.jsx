// Hold to remove (V 1.12.0). A tap does what it always did (onTap: usually opens the question window). Holding for
// `ms` fills the button and does it straight away (onHold), with no question: the text says "Keep holding to remove…",
// then "✓ Removed" for a moment. Let go early, or move the finger (a scroll), and the fill drains back: nothing
// happens, and no question opens either. Keyboard: Enter or Space is a tap. Disabled buttons can't be held.
// holdText={null} keeps the button's own text while holding. Icon-only buttons keep their icon and fill from the bottom.
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

const SHOW_AFTER = 150; // a quick tap doesn't flash the fill
const DONE_FOR = 450; // how long "Removed" shows before the action runs
const TAP_UNDER = 350; // a press longer than this that didn't finish is a cancelled hold, not a tap
const MOVE = 10; // px the finger may move before it counts as a scroll

export function HoldButton({ onTap, onHold, ms = 1500, holdText = "Keep holding to remove…", doneText = "Removed", children, className, disabled, size, ...props }) {
  const [phase, setPhase] = useState("idle"); // idle | hold | done
  const r = useRef({});
  const hold = useRef(onHold);
  hold.current = onHold;
  const icon = String(size || "").startsWith("icon");

  const clear = () => {
    clearTimeout(r.current.show);
    clearTimeout(r.current.end);
  };
  const cancel = () => {
    if (!r.current.down) return;
    r.current.down = false;
    clear();
    setPhase((p) => (p === "done" ? p : "idle"));
  };
  // closing the window right after a finished hold still does it
  useEffect(
    () => () => {
      clear();
      if (r.current.fire) {
        clearTimeout(r.current.fire);
        r.current.fire = null;
        hold.current?.();
      }
    },
    []
  );

  const down = (e) => {
    if (disabled || e.button > 0 || phase === "done") return;
    r.current = { ...r.current, down: true, x: e.clientX, y: e.clientY, at: Date.now(), finished: false };
    r.current.show = setTimeout(() => setPhase("hold"), SHOW_AFTER);
    r.current.end = setTimeout(() => {
      r.current.down = false;
      r.current.finished = true;
      setPhase("done");
      r.current.fire = setTimeout(() => {
        r.current.fire = null;
        hold.current?.();
        setPhase("idle");
      }, DONE_FOR);
    }, ms);
  };
  const move = (e) => {
    if (r.current.down && Math.hypot(e.clientX - r.current.x, e.clientY - r.current.y) > MOVE) cancel();
  };
  const click = (e) => {
    const { at, finished } = r.current;
    r.current.at = null;
    if (finished || (at && Date.now() - at > TAP_UNDER)) {
      r.current.finished = false;
      e.preventDefault();
      return;
    }
    onTap?.(e);
  };

  // icon-only buttons are too small for words: they keep their icon and only fill
  const label =
    icon || phase === "idle" || (phase === "hold" && holdText === null) ? (
      children
    ) : phase === "hold" ? (
      holdText
    ) : (
      <>
        <Check /> {doneText}
      </>
    );
  return (
    <Button
      {...props}
      size={size}
      disabled={disabled}
      data-hold={phase}
      className={cn("relative overflow-hidden select-none [-webkit-touch-callout:none]", className)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={click}
    >
      <span
        aria-hidden="true"
        data-hold-fill
        className={cn("pointer-events-none absolute inset-0 bg-current ease-linear", icon ? "origin-bottom" : "origin-left", phase === "done" ? "opacity-25" : "opacity-15")}
        style={{
          transform: phase === "idle" ? (icon ? "scaleY(0)" : "scaleX(0)") : "none",
          transitionProperty: "transform",
          transitionDuration: phase === "hold" ? `${ms - SHOW_AFTER}ms` : phase === "done" ? "0ms" : "200ms",
        }}
      />
      <span className="relative inline-flex items-center justify-center gap-2" aria-live={phase === "done" ? "polite" : undefined}>
        {label}
      </span>
    </Button>
  );
}
