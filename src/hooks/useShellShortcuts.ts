import { useEffect, useRef } from "react";

export interface ShellShortcutHandlers {
  zoomIn(): void;
  zoomOut(): void;
  zoomReset(): void;
  copyResult(): void;
  closeOverlay(): void;
}

/**
 * Shell-level keyboard and wheel ergonomics.
 *
 * Registered once on `window` with a ref to the latest handlers, so the shell
 * does not detach/reattach listeners on every render (which would race with
 * the calculator's own input focus handling).
 *
 * - Ctrl/⌘ `+` / `-` / `0` adjust the UI scale (and never the webview zoom).
 * - Ctrl+Wheel steps the scale, which also swallows WebKitGTK's pinch zoom.
 * - Ctrl+Shift+C copies the last result.
 * - Escape closes the settings popover.
 */
export function useShellShortcuts(handlers: ShellShortcutHandlers): void {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const modifier = event.ctrlKey || event.metaKey;
      const current = latest.current;

      if (modifier && !event.altKey) {
        switch (event.key) {
          case "+":
          case "=":
            event.preventDefault();
            current.zoomIn();
            return;
          case "-":
          case "_":
            event.preventDefault();
            current.zoomOut();
            return;
          case "0":
            event.preventDefault();
            current.zoomReset();
            return;
          case "C":
          case "c":
            if (event.shiftKey) {
              event.preventDefault();
              current.copyResult();
            }
            return;
          default:
            return;
        }
      }

      if (event.key === "Escape" && !event.defaultPrevented) {
        current.closeOverlay();
      }
    };

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      if (event.deltaY < 0) latest.current.zoomIn();
      else if (event.deltaY > 0) latest.current.zoomOut();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);
}
