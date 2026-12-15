import { BASE_SIZE, TITLEBAR_HEIGHT } from "./constants";
import type { MessageKey } from "./i18n";

export interface WindowPreset {
  id: string;
  /** Translation key; the shell renders presets in the active language. */
  labelKey: MessageKey;
  /** Inner width in logical pixels; the height follows the calculator's ratio. */
  width: number;
}

/** The calculator's aspect ratio, used to derive the window height. */
const ASPECT = BASE_SIZE.width / BASE_SIZE.height;

/**
 * Inner height that keeps the calculator's shape for `width`, including the
 * 32px shell title bar (the calculator then fills the remaining area exactly).
 */
export function presetHeight(width: number): number {
  return Math.round(width / ASPECT) + TITLEBAR_HEIGHT;
}

/**
 * Presets are logical pixels of the *inner* window size. Only the width is
 * given: the window is always kept on the calculator's ratio, so a preset is
 * really "how wide should the calculator be".
 */
export const WINDOW_PRESETS: readonly WindowPreset[] = [
  { id: "mini", labelKey: "preset.mini", width: 320 },
  { id: "standard", labelKey: "preset.standard", width: 430 },
  { id: "large", labelKey: "preset.large", width: 720 },
];
