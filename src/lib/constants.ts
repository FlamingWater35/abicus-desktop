/**
 * Values shared by the shell, the Rust backend and the packaging config.
 * Keep in sync with `src-tauri/src/settings.rs` defaults.
 */

export const APP_NAME = "Abicus";
export const APP_TITLE = "Abicus Desktop";
export const APP_IDENTIFIER = "fi.abicus.desktop";
export const WINDOW_LABEL = "main";

/**
 * Natural size of the upstream Abicus UI at 100% zoom.
 * Derivation (upstream `p-4` layout, 5 columns × 8 rows of `h-12` keys, `gap-2`):
 *   width  = 8 × 2 (grid gaps) + 5 × 64 (keys) + 2 × 16 (page padding) = 384 + 32 = 416
 *   height = 7 × 8 (row gaps) + 8 × 48 (keys) + 128 (screen) + 16 (gap) + 32 = 616
 * `computeLayout` uses these as the reference box for proportional scaling.
 */
export const BASE_SIZE = { width: 416, height: 616 } as const;

export const MIN_WINDOW = { width: 280, height: 380 } as const;

export const SCALE_LIMITS = { min: 0.4, max: 3, step: 0.05 } as const;
export const UI_SCALE_LIMITS = { min: 0.6, max: 2 } as const;
export const OPACITY_LIMITS = { min: 0.6, max: 1 } as const;

export const TITLEBAR_HEIGHT = 32;

/** Accelerator format understood by `tauri-plugin-global-shortcut`. */
export const DEFAULT_SHORTCUT = "Ctrl+Alt+A";

export const TAPE_LIMIT = 100;
