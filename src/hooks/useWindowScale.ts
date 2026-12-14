import { useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { BASE_SIZE } from "@/lib/constants";
import { computeLayout } from "@/lib/layout";
import type { Layout, Size } from "@/lib/layout";
import type { ResizeMode } from "@/lib/settings";

/** Breathing room between the scaled calculator and the shell chrome. */
const GUTTER = { x: 12, y: 10 } as const;

export interface WindowScaleController {
  containerRef: RefObject<HTMLDivElement>;
  layout: Layout;
  available: Size;
}

/**
 * Measures the available stage area and derives the layout.
 *
 * Resize observations are coalesced into a `requestAnimationFrame` so a slow
 * resize drag cannot enqueue more React renders than the compositor can show —
 * this is the WebKitGTK stutter guard from the design notes.
 */
export function useWindowScale(options: { mode: ResizeMode; uiScale: number }): WindowScaleController {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [available, setAvailable] = useState<Size>({
    width: BASE_SIZE.width + GUTTER.x,
    height: BASE_SIZE.height + GUTTER.y,
  });

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    let frame = 0;

    const measure = () => {
      frame = 0;
      const width = Math.max(1, Math.floor(element.clientWidth - GUTTER.x));
      const height = Math.max(1, Math.floor(element.clientHeight - GUTTER.y));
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

  const { mode, uiScale } = options;
  const layout = useMemo(
    () => computeLayout(mode, available, uiScale),
    [mode, uiScale, available.width, available.height],
  );

  return { containerRef, layout, available };
}
