export interface PlatformInfo {
  /** `windows`, `linux`, `macos` or `browser` when running outside Tauri. */
  os: string;
  /** Raw `XDG_SESSION_TYPE` on Linux, `unknown` elsewhere. */
  sessionType: string;
  isWayland: boolean;
  supportsAlwaysOnTop: boolean;
  supportsTray: boolean;
  /** Safe rendering flag is present, so WebKitGTK DMABUF is disabled. */
  safeRenderingActive: boolean;
  notes: string[];
}

export const FALLBACK_PLATFORM: PlatformInfo = {
  os: "browser",
  sessionType: "unknown",
  isWayland: false,
  supportsAlwaysOnTop: true,
  supportsTray: false,
  safeRenderingActive: false,
  notes: ["Running in a browser tab — native window features are unavailable."],
};
