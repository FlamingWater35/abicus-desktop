import { BASE_SIZE, SCALE_LIMITS, UI_SCALE_LIMITS } from "./constants";
import type { ResizeMode } from "./settings";

export interface Size {
  width: number;
  height: number;
}

export interface Layout {
  mode: ResizeMode;
  /** Effective zoom applied to the Abicus subtree. */
  scale: number;
  /** Box the stage occupies in the shell (after the CSS transform). */
  stage: Size;
  /** Box handed to the Abicus subtree before the CSS transform. */
  content: Size;
  /** True when the content does not fit the available area (scrolls). */
  overflowing: boolean;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

export function roundScale(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Two resize behaviours, one calculation:
 *
 * - `scale`  — fit the whole calculator into the viewport, then apply the
 *              user's zoom preference on top. The calculator never reflows;
 *              the window looks like a resizable widget.
 * - `expand` — keep the calculator at the user's zoom and grow the display
 *              area vertically. The window looks like a workspace.
 * - `manual` — lock the zoom entirely; small windows scroll instead.
 *
 * In `expand` mode the content height is derived from the available height so
 * the screen (the only flexible part of the upstream layout) absorbs the
 * extra space.
 */
export function computeLayout(mode: ResizeMode, available: Size, uiScale: number): Layout {
  const zoom = clamp(uiScale, UI_SCALE_LIMITS.min, UI_SCALE_LIMITS.max);
  const width = Math.max(available.width, 1);
  const height = Math.max(available.height, 1);

  if (mode === "scale") {
    const fit = Math.min(width / BASE_SIZE.width, height / BASE_SIZE.height);
    const scale = roundScale(clamp(fit * zoom, SCALE_LIMITS.min, SCALE_LIMITS.max));
    const stage = { width: BASE_SIZE.width * scale, height: BASE_SIZE.height * scale };
    return {
      mode,
      scale,
      stage,
      content: { ...BASE_SIZE },
      // Proportional mode always fits, so it never overflows by construction.
      overflowing: false,
    };
  }

  const scale = roundScale(clamp(zoom, UI_SCALE_LIMITS.min, UI_SCALE_LIMITS.max));
  const contentHeight =
    mode === "expand" ? Math.max(BASE_SIZE.height, height / scale) : BASE_SIZE.height;
  const content = { width: BASE_SIZE.width, height: contentHeight };
  const stage = { width: content.width * scale, height: content.height * scale };

  return {
    mode,
    scale,
    stage,
    content,
    overflowing: stage.width > width + 0.5 || stage.height > height + 0.5,
  };
}

/** Zoom the user gets from `Ctrl` + wheel/`+`/`-`/`0` in the current mode. */
export function nextUiScale(current: number, _mode: ResizeMode, direction: 1 | -1): number {
  const step = SCALE_LIMITS.step * direction;
  // Both behaviours share one zoom preference; only its *effect* differs.
  return clamp(current + step, UI_SCALE_LIMITS.min, UI_SCALE_LIMITS.max);
}

export function formatPercent(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}
