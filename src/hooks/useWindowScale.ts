import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { computeLayout } from "@/lib/layout";
import type { Layout } from "@/lib/layout";

export interface WindowScaleController {
  /** Measured element: the area the calculator has to fill. */
  containerRef: RefObject<HTMLDivElement>;
  /** Box the scaled calculator occupies. */
  stageRef: RefObject<HTMLDivElement>;
  /** Fixed-size box the CSS transform is applied to. */
  contentRef: RefObject<HTMLDivElement>;
  /** Current scale, updated only when the displayed percentage changes. */
  scale: number;
}

function percent(scale: number): number {
  return Math.round(scale * 100);
}

/**
 * Scales the calculator to the window.
 *
 * The geometry is written straight to the DOM inside the `ResizeObserver`
 * callback instead of going through React state: observations are delivered
 * before paint, so the scaled calculator and the resized window land in the same
 * frame. A state update per frame would render the whole calculator subtree at
 * the drag rate, which is what makes a window resize stutter.
 *
 * The React state is only the readout in the title bar, and it changes when the
 * rounded percentage does â€” a handful of renders per drag, not per frame.
 */
export function useWindowScale(): WindowScaleController {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const stage = stageRef.current;
    const content = contentRef.current;
    if (!container || !stage || !content) return;

    const apply = () => {
      const layout: Layout = computeLayout({
        width: container.clientWidth,
        height: container.clientHeight,
      });

      stage.style.width = `${layout.stage.width}px`;
      stage.style.height = `${layout.stage.height}px`;
      // The content box stays at the calculator's natural size: upstream lays
      // itself out at 1:1 and the transform below is the only scaling. Leaving
      // the box to stretch to the stage would scale it twice.
      content.style.width = `${layout.content.width}px`;
      content.style.height = `${layout.content.height}px`;
      content.style.transform = `scale(${layout.scale})`;

      setScale(current => (percent(current) === percent(layout.scale) ? current : layout.scale));
    };

    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  return { containerRef, stageRef, contentRef, scale };
}
