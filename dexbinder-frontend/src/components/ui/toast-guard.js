// Dex-Binder App (V 1.12.0): a toast (Sonner) sits outside any open window, so Radix would count a tap on it as a
// tap outside and close the window. These keep the window open for taps on a toast (Undo, swipe it away) and pass
// every other outside tap on to the window's own handler. theme.css lets the toast take taps while a window is open.
const onToast = (e) => {
  const t = e.detail?.originalEvent?.target || e.target;
  return t instanceof Element && Boolean(t.closest("[data-sonner-toaster]"));
};
export function toastGuard({ onPointerDownOutside, onInteractOutside } = {}) {
  return {
    onPointerDownOutside: (e) => (onToast(e) ? e.preventDefault() : onPointerDownOutside?.(e)),
    onInteractOutside: (e) => (onToast(e) ? e.preventDefault() : onInteractOutside?.(e)),
  };
}
