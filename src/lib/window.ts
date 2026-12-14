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

export function currentInnerSize(): Promise<{ width: number; height: number } | undefined> {
  return withWindow(async window => {
    const size = await window.innerSize();
    const factor = await window.scaleFactor();
    return { width: size.width / factor, height: size.height / factor };
  });
}

/** Asks the Rust side to apply the configured close behaviour. */
export async function requestClose(): Promise<void> {
  if (!isTauri) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("request_close");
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
