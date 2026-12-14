import { useEffect, useRef, useState } from "react";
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

/**
 * Keeps the window's content box near a fixed aspect ratio.
 *
 * Deliberately not a per-frame constraint: fighting the window manager while
 * the user drags produces visible jitter on both WebView2 and WebKitGTK. The
 * ratio is corrected once the drag settles.
 */
export function useAspectLock(enabled: boolean, aspect: number, chromeHeight: number): void {
  const lastSnap = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    let alive = true;
    let timer: number | undefined;

    const snap = async () => {
      if (Date.now() - lastSnap.current < 400) return;
      const size = await currentInnerSize();
      if (!alive || !size) return;

      const contentWidth = size.width;
      const contentHeight = size.height - chromeHeight;
      if (contentWidth < 40 || contentHeight < 40) return;

      const targetHeight = contentWidth / aspect + chromeHeight;
      if (Math.abs(targetHeight - size.height) < 6) return;

      lastSnap.current = Date.now();
      await resizeTo(contentWidth, targetHeight);
    };

    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void snap(), 180);
    };

    window.addEventListener("resize", onResize);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, [enabled, aspect, chromeHeight]);
}
