import { useEffect, useRef } from "react";

export function useDialogFocus(open, close) {
  const dialog = useRef(null);
  const latestClose = useRef(close);
  useEffect(() => { latestClose.current = close; }, [close]);

  useEffect(() => {
    if (!open || !dialog.current) return;
    const node = dialog.current;
    const previous = document.activeElement;
    const getControls = () => node.querySelectorAll(
      "button:enabled, a[href], input:enabled, textarea:enabled, select:enabled"
    );
    getControls()[0]?.focus();
    function handleKey(event) {
      if (event.key === "Escape") latestClose.current();
      if (event.key !== "Tab") return;
      const controls = getControls();
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!node.contains(document.activeElement) ||
          document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [open]);
  return dialog;
}
