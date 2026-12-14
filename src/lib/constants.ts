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

/** The calculator's aspect ratio; the window is kept on it. */

/**
 * Bounds for the fit-to-window scale. The scale is derived from the window, not
 * chosen by the user: there is no zoom control and the window is kept on the
 * calculator's aspect ratio, so these only guard against absurd sizes.
 */
export const SCALE_LIMITS = { min: 0.4, max: 3 } as const;
export const OPACITY_LIMITS = { min: 0.6, max: 1 } as const;

/** Height of the custom shell header (`.titlebar` in `src/styles/shell.css`). */
export const TITLEBAR_HEIGHT = 32;
/**
 * Height of the slim header kept when the OS draws the frame
 * (`.titlebar[data-native="true"]`). Used for the aspect correction.
 */
export const NATIVE_TITLEBAR_HEIGHT = 28;

/** Accelerator format understood by `tauri-plugin-global-shortcut`. */
export const DEFAULT_SHORTCUT = "Ctrl+Alt+A";
