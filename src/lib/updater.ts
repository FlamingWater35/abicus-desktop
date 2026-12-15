/** Result of a release-manifest check, as returned by the Rust updater. */
export interface UpdateInfo {
  currentVersion: string;
  available: boolean;
  /**
   * False for builds that are not in the release manifest (portable, MSI).
   * They cannot install an update themselves, but `available` may still be true
   * when a newer release exists, so the UI links to that release instead.
   */
  supported: boolean;
  version: string | null;
  notes: string | null;
}

/** Payload of the `updater:progress` event and the state shown in the UI. */
export interface UpdateProgress {
  downloaded: number;
  total: number | null;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value >= 100 ? 0 : 1;
  return `${value.toFixed(digits)} ${units[unit]}`;
}

export function progressPercent(progress: UpdateProgress): number | null {
  if (!progress.total || progress.total <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((progress.downloaded / progress.total) * 100)));
}

/** Flattens the release notes markdown into a short one-line preview. */
export function summarizeNotes(notes: string | null): string | null {
  if (!notes) return null;
  const text = notes
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith("#") && line !== "---")
    .map(line => line.replace(/^[-*]\s+/, ""))
    .join(" ");
  if (!text) return null;
  return text.length > 240 ? `${text.slice(0, 237).trimEnd()}…` : text;
}
