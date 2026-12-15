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

/** How long the resize has to pause before the percentage readout catches up. */
const READOUT_SETTLE_MS = 80;

/**
 * Scales the calculator to the window.
 *
 * The geometry is written straight to the DOM inside the `ResizeObserver`
 * callback instead of going through React state: observations are delivered
 * before paint, so the scaled calculator and the resized window land in the same
 * frame. Only the composited `transform` of the fixed-size content box is
 * touched — no box sizes change, so resizing needs no layout pass in the page.
 *
 * The React state is only the readout in the title bar. Publishing it on every
 * frame re-rendered the shell at drag rate and stole main-thread time from the
 * compositor, so it is published once the drag pauses (and once on mount).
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

    let initial = true;
    let settleTimer: number | undefined;

    const apply = (width: number, height: number) => {
      const layout: Layout = computeLayout({
        width,
        height,
      });

      // The content box stays at the calculator's natural size (set in CSS):
      // upstream lays itself out at 1:1 and this transform is the only scaling.
      content.style.transform = `translate3d(${layout.offset.x}px, ${layout.offset.y}px, 0) scale(${layout.scale})`;

      if (initial) {
        initial = false;
        setScale(layout.scale);
        return;
      }

      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => setScale(layout.scale), READOUT_SETTLE_MS);
    };

    apply(container.clientWidth, container.clientHeight);
    const observer = new ResizeObserver(entries => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      // `contentRect` is already measured; reading clientWidth here would force
      // another layout inside the resize frame.
      apply(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(container);

    return () => {
      window.clearTimeout(settleTimer);
      observer.disconnect();
    };
  }, []);

  return { containerRef, stageRef, contentRef, scale };
}
