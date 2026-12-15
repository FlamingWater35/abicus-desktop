import { BASE_SIZE, SCALE_LIMITS } from "./constants";

export interface Size {
  width: number;
  height: number;
}

export interface Offset {
  x: number;
  y: number;
}

export interface Layout {
  /** Scale applied to the Abicus subtree so it fills the window. */
  scale: number;
  /** Top-left of the scaled calculator inside the stage area, in CSS pixels. */
  offset: Offset;
  /** Box handed to the Abicus subtree before the CSS transform. */
  content: Size;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * Fits the calculator into the available stage area.
 *
 * The shell has exactly one behaviour: the calculator always scales with the
 * window and never reflows. There is no zoom and no expand mode — the window is
 * kept on the calculator's aspect ratio (see the native aspect lock in `src-tauri/src/aspect.rs`), so `fit` is
 * normally the same on both axes and nothing is letterboxed.
 *
 * The result is applied as a CSS `transform` on a fixed `BASE_SIZE` box, which
 * keeps the title bar at native 1:1 DPI and avoids `webview.setZoom()`.
 *
 * The scale is deliberately not rounded: flooring it made the scaled box
 * alternately smaller than the window, so the centring offset shifted by a
 * fraction of a pixel on every resize step and the content shimmered. When the
 * remaining slack is sub-pixel (the normal aspect-locked case) the offset is
 * zero, so the layer stays anchored to the window's top-left corner.
 */
export function computeLayout(available: Size): Layout {
  const width = Math.max(available.width, 1);
  const height = Math.max(available.height, 1);

  const fit = clamp(
    Math.min(width / BASE_SIZE.width, height / BASE_SIZE.height),
    SCALE_LIMITS.min,
    SCALE_LIMITS.max,
  );
  const slackX = width - BASE_SIZE.width * fit;
  const slackY = height - BASE_SIZE.height * fit;
  // Centre only when there is real letterboxing (maximise, tiled, clamped):
  // sub-pixel offsets would move the composited layer every frame.
  const centre = (slack: number) => (Math.abs(slack) > 2 ? Math.round(slack / 2) : 0);

  return {
    scale: fit,
    offset: { x: centre(slackX), y: centre(slackY) },
    content: { ...BASE_SIZE },
  };
}

export function formatPercent(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}
