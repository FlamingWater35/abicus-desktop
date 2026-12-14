import { useEffect, useRef } from "react";

export interface ShellShortcutHandlers {
  copyResult(): void;
  closeOverlay(): void;
}

/**
 * Shell-level keyboard ergonomics.
 *
 * Registered once on `window` with a ref to the latest handlers, so the shell
 * does not detach/reattach listeners on every render (which would race with the
 * calculator's own input focus handling).
 *
 * - Ctrl+Shift+C copies the last result.
 * - Escape closes the settings popover.
 * - Ctrl+Wheel is swallowed: the calculator has no zoom, and without this
 *   WebKitGTK's pinch/zoom gesture would scale the whole webview out of step
 *   with the fixed-size calculator box.
 */
export function useShellShortcuts(handlers: ShellShortcutHandlers): void {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const modifier = event.ctrlKey || event.metaKey;
      const current = latest.current;

      if (modifier && !event.altKey && (event.key === "C" || event.key === "c") && event.shiftKey) {
        event.preventDefault();
        current.copyResult();
        return;
      }

      if (event.key === "Escape" && !event.defaultPrevented) {
        current.closeOverlay();
      }
    };

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);
}
