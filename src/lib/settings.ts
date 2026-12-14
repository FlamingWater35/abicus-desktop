import { DEFAULT_SHORTCUT, OPACITY_LIMITS, UI_SCALE_LIMITS } from "./constants";
import { clamp } from "./layout";

/** How the calculator reacts to window resizes. */
export type ResizeMode = "scale" | "expand" | "manual";
/** What the window's close button (and Alt+F4) does. */
export type CloseBehavior = "quit" | "tray";
export type ThemePreference = "system" | "light" | "dark";

export interface Settings {
  /** Schema version so that future migrations have a hook. */
  version: number;
  resizeMode: ResizeMode;
  /** User zoom preference, 0.6 – 2.0. */
  uiScale: number;
  lockAspect: boolean;
  alwaysOnTop: boolean;
  /** 0.6 – 1.0, applied to the whole shell over a transparent window. */
  opacity: number;
  nativeTitlebar: boolean;
  rememberBounds: boolean;
  closeBehavior: CloseBehavior;
  theme: ThemePreference;
  showTape: boolean;
  /** `null` disables the summon shortcut. */
  globalShortcut: string | null;
  /** Requires a restart, see `platform_info`. */
  safeRendering: boolean;
}

export const SETTINGS_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  version: SETTINGS_VERSION,
  resizeMode: "scale",
  uiScale: 1,
  lockAspect: false,
  alwaysOnTop: false,
  opacity: 1,
  nativeTitlebar: false,
  rememberBounds: true,
  closeBehavior: "quit",
  theme: "system",
  showTape: false,
  globalShortcut: DEFAULT_SHORTCUT,
  safeRendering: false,
};

const RESIZE_MODES: readonly ResizeMode[] = ["scale", "expand", "manual"];
const CLOSE_BEHAVIORS: readonly CloseBehavior[] = ["quit", "tray"];
const THEMES: readonly ThemePreference[] = ["system", "light", "dark"];

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function boolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function number(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * Accepts anything that came from disk, `localStorage` or the Rust backend and
 * produces a valid settings object. Unknown fields are dropped, missing fields
 * fall back to defaults, out-of-range numbers are clamped.
 */
export function normalizeSettings(input: unknown): Settings {
  const raw = (input ?? {}) as Partial<Record<keyof Settings, unknown>>;
  const shortcut = raw.globalShortcut;

  return {
    version: SETTINGS_VERSION,
    resizeMode: oneOf(raw.resizeMode, RESIZE_MODES, DEFAULT_SETTINGS.resizeMode),
    uiScale: Number(
      clamp(number(raw.uiScale, DEFAULT_SETTINGS.uiScale), UI_SCALE_LIMITS.min, UI_SCALE_LIMITS.max).toFixed(2),
    ),
    lockAspect: boolean(raw.lockAspect, DEFAULT_SETTINGS.lockAspect),
    alwaysOnTop: boolean(raw.alwaysOnTop, DEFAULT_SETTINGS.alwaysOnTop),
    opacity: Number(
      clamp(number(raw.opacity, DEFAULT_SETTINGS.opacity), OPACITY_LIMITS.min, OPACITY_LIMITS.max).toFixed(2),
    ),
    nativeTitlebar: boolean(raw.nativeTitlebar, DEFAULT_SETTINGS.nativeTitlebar),
    rememberBounds: boolean(raw.rememberBounds, DEFAULT_SETTINGS.rememberBounds),
    closeBehavior: oneOf(raw.closeBehavior, CLOSE_BEHAVIORS, DEFAULT_SETTINGS.closeBehavior),
    theme: oneOf(raw.theme, THEMES, DEFAULT_SETTINGS.theme),
    showTape: boolean(raw.showTape, DEFAULT_SETTINGS.showTape),
    globalShortcut: shortcut === null ? null : typeof shortcut === "string" ? shortcut.trim() || null : DEFAULT_SETTINGS.globalShortcut,
    safeRendering: boolean(raw.safeRendering, DEFAULT_SETTINGS.safeRendering),
  };
}

export function modeLabel(mode: ResizeMode): string {
  switch (mode) {
    case "scale":
      return "Scale";
    case "expand":
      return "Expand";
    case "manual":
      return "Manual";
  }
}

export function modeDescription(mode: ResizeMode): string {
  switch (mode) {
    case "scale":
      return "The whole calculator scales with the window — widget feel.";
    case "expand":
      return "Keys stay put, the display area grows — workspace feel.";
    case "manual":
      return "The zoom is fixed; small windows scroll instead of scaling.";
  }
}
