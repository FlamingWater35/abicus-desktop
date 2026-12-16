import type { Window } from "@tauri-apps/api/window";
import { isTauri } from "./bridge";

export type ResizeDirection =
  | "North"
  | "South"
  | "East"
  | "West"
  | "NorthEast"
  | "NorthWest"
  | "SouthEast"
  | "SouthWest";

async function withWindow<T>(operation: (window: Window) => Promise<T>): Promise<T | undefined> {
  if (!isTauri) return undefined;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  try {
    return await operation(getCurrentWindow());
  } catch (error) {
    console.warn("[abicus-desktop] window command failed", error);
    return undefined;
  }
}

/**
 * Starts a native resize drag. This is the fix for the GTK undecorated-window
 * hit-testing bug: the webview asks the window manager to begin the resize
 * (`gtk_window_begin_resize_drag` on Linux, `WM_NCLBUTTONDOWN` on Windows)
 * instead of trying to emulate it in JavaScript.
 */
export function startResizeDragging(direction: ResizeDirection): Promise<void | undefined> {
  return withWindow(window => window.startResizeDragging(direction));
}

export function startWindowDrag(): Promise<void | undefined> {
  return withWindow(window => window.startDragging());
}

export function resizeTo(width: number, height: number): Promise<void | undefined> {
  return withWindow(async window => {
    const { LogicalSize } = await import("@tauri-apps/api/window");
    await window.setSize(new LogicalSize(Math.round(width), Math.round(height)));
  });
}

export function toggleMaximize(): Promise<void | undefined> {
  return withWindow(window => window.toggleMaximize());
}

export function minimizeWindow(): Promise<void | undefined> {
  return withWindow(window => window.minimize());
}

export function isMaximized(): Promise<boolean | undefined> {
  return withWindow(window => window.isMaximized());
}

export function setAlwaysOnTop(enabled: boolean): Promise<void | undefined> {
  return withWindow(window => window.setAlwaysOnTop(enabled));
}

/** Reveals the main window once the shell has restored its settings and painted. */
export async function showMainWindow(): Promise<void> {
  if (!isTauri) return;
  const { invoke } = await import("@tauri-apps/api/core");
  try {
    await invoke("show_main_window");
  } catch (error) {
    console.warn("[abicus-desktop] window could not be shown", error);
  }
}


/** Asks the Rust side to apply the configured close behaviour. */
export async function requestClose(): Promise<void> {
  if (!isTauri) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("request_close");
}

/**
 * Tells the native aspect lock how tall the shell header is.
 *
 * The lock shapes the window around the calculator, and the header is the only
 * fixed chrome above it - the CSS value is the single source of truth, so the
 * Rust side is told rather than duplicating the number.
 */
export async function setWindowChrome(height: number): Promise<void> {
  if (!isTauri) return;
  const { invoke } = await import("@tauri-apps/api/core");
  try {
    await invoke("set_window_chrome", { height });
  } catch (error) {
    console.warn("[abicus-desktop] window chrome was not reported", error);
  }
}

/** Relabels the native tray menu; `language` is the resolved `en`/`fi`. */
export async function setTrayLanguage(language: string): Promise<void> {
  if (!isTauri) return;
  const { invoke } = await import("@tauri-apps/api/core");
  try {
    await invoke("set_tray_language", { language });
  } catch (error) {
    console.warn("[abicus-desktop] tray language was not applied", error);
  }
}

/**
 * Subscribes to the main window's focus changes. The returned function
 * unsubscribes. The native event fires when the window is restored from
 * minimized and when the tray or global shortcut brings it back.
 */
export async function onMainWindowFocus(
  handler: (focused: boolean) => void,
): Promise<() => void> {
  if (!isTauri) return () => {};
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  try {
    const unlisten = await getCurrentWindow().onFocusChanged(({ payload }) => handler(payload));
    return () => {
      void unlisten();
    };
  } catch (error) {
    console.warn("[abicus-desktop] window focus listener failed", error);
    return () => {};
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path (WebKitGTK without a clipboard permission) */
  }

  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  } catch {
    return false;
  }
}
