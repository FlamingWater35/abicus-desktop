import { DEFAULT_SHORTCUT, OPACITY_LIMITS } from "./constants";
import type { LanguagePreference } from "./i18n";
import { clamp } from "./layout";

/** What the window's close button (and Alt+F4) does. */
export type CloseBehavior = "quit" | "tray";
export type ThemePreference = "system" | "light" | "dark";

/**
 * Everything the user can change. The calculator's scale is *not* here: it is
 * derived from the window size only (see `computeLayout`).
 */
export interface Settings {
  /** Schema version so that future migrations have a hook. */
  version: number;
  alwaysOnTop: boolean;
  /** 0.6 – 1.0, applied to the whole shell over a transparent window. */
  opacity: number;
  nativeTitlebar: boolean;
  rememberBounds: boolean;
  closeBehavior: CloseBehavior;
  theme: ThemePreference;
  /** Shell UI language; `system` follows the OS locale, falling back to English. */
  language: LanguagePreference;
  /** `null` disables the summon shortcut. */
  globalShortcut: string | null;
  /** Requires a restart, see `platform_info`. */
  safeRendering: boolean;
}

export const SETTINGS_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  version: SETTINGS_VERSION,
  alwaysOnTop: false,
  opacity: 1,
  nativeTitlebar: false,
  rememberBounds: true,
  closeBehavior: "quit",
  theme: "system",
  language: "system",
  globalShortcut: DEFAULT_SHORTCUT,
  safeRendering: false,
};

const CLOSE_BEHAVIORS: readonly CloseBehavior[] = ["quit", "tray"];
const THEMES: readonly ThemePreference[] = ["system", "light", "dark"];
const LANGUAGES: readonly LanguagePreference[] = ["system", "en", "fi"];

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
 * produces a valid settings object. Unknown fields (including the resize mode,
 * zoom and tape of older versions) are dropped, missing fields fall back to
 * defaults, out-of-range numbers are clamped.
 */
export function normalizeSettings(input: unknown): Settings {
  const raw = (input ?? {}) as Partial<Record<keyof Settings, unknown>>;
  const shortcut = raw.globalShortcut;

  return {
    version: SETTINGS_VERSION,
    alwaysOnTop: boolean(raw.alwaysOnTop, DEFAULT_SETTINGS.alwaysOnTop),
    opacity: Number(
      clamp(number(raw.opacity, DEFAULT_SETTINGS.opacity), OPACITY_LIMITS.min, OPACITY_LIMITS.max).toFixed(2),
    ),
    nativeTitlebar: boolean(raw.nativeTitlebar, DEFAULT_SETTINGS.nativeTitlebar),
    rememberBounds: boolean(raw.rememberBounds, DEFAULT_SETTINGS.rememberBounds),
    closeBehavior: oneOf(raw.closeBehavior, CLOSE_BEHAVIORS, DEFAULT_SETTINGS.closeBehavior),
    theme: oneOf(raw.theme, THEMES, DEFAULT_SETTINGS.theme),
    language: oneOf(raw.language, LANGUAGES, DEFAULT_SETTINGS.language),
    globalShortcut: shortcut === null ? null : typeof shortcut === "string" ? shortcut.trim() || null : DEFAULT_SETTINGS.globalShortcut,
    safeRendering: boolean(raw.safeRendering, DEFAULT_SETTINGS.safeRendering),
  };
}
