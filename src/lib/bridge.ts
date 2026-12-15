import type { Settings } from "./settings";
import { normalizeSettings } from "./settings";
import type { PlatformInfo } from "./platform";
import { FALLBACK_PLATFORM } from "./platform";
import type { UpdateInfo, UpdateProgress } from "./updater";

const STORAGE_KEY = "abicus-desktop:settings";

/** True when the page runs inside a Tauri webview (not a plain browser tab). */
export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/**
 * Every Tauri call funnels through here so the shell also runs in a plain
 * browser (`npm run dev` + open http://127.0.0.1:1420) with graceful
 * degradation instead of crashing on missing internals.
 */
export async function call<T>(command: string, args?: Record<string, unknown>): Promise<T | undefined> {
  if (!isTauri) return undefined;
  const { invoke } = await import("@tauri-apps/api/core");
  return (await invoke<T>(command, args)) as T;
}

export async function loadSettings(): Promise<Settings> {
  if (isTauri) {
    const stored = await call<unknown>("get_settings");
    if (stored) return normalizeSettings(stored);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeSettings(JSON.parse(raw));
  } catch {
    /* ignore unreadable localStorage */
  }
  return normalizeSettings(undefined);
}

export async function saveSettings(settings: Settings): Promise<void> {
  if (isTauri) {
    await call<Settings>("set_settings", { settings });
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* ignore quota errors */
  }
}

export async function loadPlatform(): Promise<PlatformInfo> {
  const info = await call<PlatformInfo>("platform_info");
  return info ?? FALLBACK_PLATFORM;
}

/** Registers (or clears) the global summon shortcut; returns an error message. */
export async function applyGlobalShortcut(accelerator: string | null): Promise<string | null> {
  if (!isTauri) return "Global shortcuts are disabled outside the desktop app.";
  try {
    await call<void>("apply_global_shortcut", { accelerator });
    return null;
  } catch (error) {
    return typeof error === "string" ? error : String(error);
  }
}

export async function setSafeRendering(enabled: boolean): Promise<boolean> {
  const requiresRestart = await call<boolean>("set_safe_rendering", { enabled });
  return requiresRestart ?? false;
}

/** Asks the Rust updater for a newer release. Throws when the network fails. */
export async function checkForUpdate(): Promise<UpdateInfo | undefined> {
  return call<UpdateInfo>("check_for_update");
}

/** Downloads and signature-verifies the pending update without installing it. */
export async function downloadUpdate(): Promise<void> {
  await call<void>("download_update");
}

/** Installs the downloaded update and relaunches the app. */
export async function installUpdate(): Promise<void> {
  await call<void>("install_update");
}

/** Opens the latest release page for builds that cannot self-update. */
export async function openReleasePage(): Promise<void> {
  await call<void>("open_release_page");
}

/** Subscribes to download progress; returns the unlisten function. */
export async function onUpdateProgress(
  handler: (progress: UpdateProgress) => void,
): Promise<(() => void) | undefined> {
  if (!isTauri) return undefined;
  const { listen } = await import("@tauri-apps/api/event");
  return listen<UpdateProgress>("updater:progress", event => handler(event.payload));
}
