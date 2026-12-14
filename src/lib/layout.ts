import { BASE_SIZE, SCALE_LIMITS } from "./constants";

export interface Size {
  width: number;
  height: number;
}

export interface Layout {
  /** Scale applied to the Abicus subtree so it fills the window. */
  scale: number;
  /** Box the scaled calculator occupies, in CSS pixels. */
  stage: Size;
  /** Box handed to the Abicus subtree before the CSS transform. */
  content: Size;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

export function floorScale(value: number): number {
  return Math.floor(value * 1000) / 1000;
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
 */
export function computeLayout(available: Size): Layout {
  const width = Math.max(available.width, 1);
  const height = Math.max(available.height, 1);

  const fit = Math.min(width / BASE_SIZE.width, height / BASE_SIZE.height);
  const scale = floorScale(clamp(fit, SCALE_LIMITS.min, SCALE_LIMITS.max));

  return {
    scale,
    stage: { width: BASE_SIZE.width * scale, height: BASE_SIZE.height * scale },
    content: { ...BASE_SIZE },
  };
}

export function formatPercent(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}
