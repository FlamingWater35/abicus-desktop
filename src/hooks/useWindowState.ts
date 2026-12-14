import { useEffect, useRef, useState } from "react";
import { BASE_SIZE } from "@/lib/constants";
import { currentInnerSize, isMaximized, resizeTo } from "@/lib/window";

/** Tracks the maximized state so the shell can drop its rounded corners. */
export function useMaximized(): boolean {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let alive = true;

    const update = () => {
      void isMaximized().then(value => {
        if (alive && typeof value === "boolean") setMaximized(value);
      });
    };

    update();
    window.addEventListener("resize", update);
    return () => {
      alive = false;
      window.removeEventListener("resize", update);
    };
  }, []);

  return maximized;
}

/** The calculator's aspect ratio; the window is kept on it. */
const ASPECT = BASE_SIZE.width / BASE_SIZE.height;

/**
 * Keeps the window on the calculator's aspect ratio.
 *
 * The calculator only ever scales (it never reflows and there is no zoom), so a
 * window with a different ratio would letterbox the calculator. The window size
 * is therefore corrected to match the calculator's shape, which means the keys
 * always reach the edges.
 *
 * Deliberately not a per-frame constraint: fighting the window manager while
 * the user drags produces visible jitter on both WebView2 and WebKitGTK. The
 * ratio is corrected once the drag settles (and once on startup, because the
 * saved window state may predate this rule).
 */
export function useWindowAspect(enabled: boolean, chromeHeight: number): void {
  const lastSnap = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    let alive = true;
    let timer: number | undefined;

    const snap = async () => {
      if (Date.now() - lastSnap.current < 400) return;
      const size = await currentInnerSize();
      if (!alive || !size) return;

      const contentHeight = size.height - chromeHeight;
      if (size.width < 40 || contentHeight < 40) return;

      const targetHeight = Math.round(size.width / ASPECT) + chromeHeight;
      if (Math.abs(targetHeight - size.height) < 6) return;

      lastSnap.current = Date.now();
      await resizeTo(size.width, targetHeight);
    };

    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void snap(), 180);
    };

    // Startup: window-state restores whatever was saved last time.
    timer = window.setTimeout(() => void snap(), 400);
    window.addEventListener("resize", onResize);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, [enabled, chromeHeight]);
}
