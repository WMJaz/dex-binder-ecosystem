// The app's toasts (V 1.12.0), on shadcn's Sonner (components/ui/sonner.jsx). Three kinds:
//   success: something was made or added (a green check; an action like View); closes by itself
//   undo:    something was removed or changed, with Undo and a bar along the bottom that shrinks to the end
//   info:    a short note ("Press back again to exit")
// One at a time, as before: a new toast takes the place of the one showing (an older Undo is then over).
import { toast } from "sonner";

const TIME = { success: 4000, undo: 8000, info: 2500 };
let shown = null;

// position: "top-center" for a full-screen window whose buttons sit at the bottom (Find card)
export function notify({ text, kind = "info", label, run, ms, position }) {
  if (shown != null) toast.dismiss(shown);
  const duration = ms || TIME[kind] || TIME.info;
  const action = label && run ? { label, onClick: () => run() } : undefined;
  const common = { duration, action, position, className: `dex-toast dex-toast-${kind}`, onDismiss: () => (shown = null), onAutoClose: () => (shown = null) };
  if (kind === "undo")
    shown = toast(text, {
      ...common,
      // the time left: a bar that shrinks over the toast's time (it waits while a finger or the mouse is on it)
      description: <span className="dex-toast-timer" style={{ animationDuration: `${duration}ms` }} aria-hidden="true" />,
    });
  else if (kind === "success") shown = toast.success(text, common);
  else shown = toast(text, common);
  return shown;
}

export const closeToast = () => {
  if (shown != null) toast.dismiss(shown);
  shown = null;
};
