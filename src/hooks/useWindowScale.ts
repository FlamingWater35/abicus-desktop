import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { computeLayout } from "@/lib/layout";
import type { Layout, Size } from "@/lib/layout";

export interface WindowScaleController {
  containerRef: RefObject<HTMLDivElement>;
  layout: Layout;
  available: Size;
}

/**
 * Measures the stage area and derives the calculator's scale.
 *
 * The calculator fills the stage edge to edge — the window keeps the
 * calculator's aspect ratio (see `src-tauri/src/aspect.rs`), so the scale is the same on
 * both axes and there is no letterboxing.
 *
 * Resize observations are coalesced into a `requestAnimationFrame` so a slow
 * drag cannot enqueue more React renders than the compositor can show; that is
 * the WebKitGTK stutter guard.
 */
export function useWindowScale(): WindowScaleController {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [available, setAvailable] = useState<Size>({ width: 1, height: 1 });

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    let frame = 0;

    const measure = () => {
      frame = 0;
      const width = Math.max(1, Math.floor(element.clientWidth));
      const height = Math.max(1, Math.floor(element.clientHeight));
      setAvailable(current => (current.width === width && current.height === height ? current : { width, height }));
    };

    const schedule = () => {
      if (frame !== 0) return;
      frame = window.requestAnimationFrame(measure);
    };

    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(element);

    return () => {
      observer.disconnect();
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, []);

  const layout = computeLayout(available);
  return { containerRef, layout, available };
}
