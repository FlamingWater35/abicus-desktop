import { useCallback, useEffect, useRef, useState } from "react";
import {
  checkForUpdate,
  downloadUpdate,
  installUpdate,
  isTauri,
  onUpdateProgress,
  openReleasePage,
} from "@/lib/bridge";
import type { UpdateInfo, UpdateProgress } from "@/lib/updater";

export type UpdatePhase =
  | "idle"
  | "checking"
  | "uptodate"
  | "unsupported"
  | "available"
  | "downloading"
  | "ready"
  | "installing"
  | "error";

export type UpdateAction = "check" | "download" | "install";

export interface UpdaterController {
  phase: UpdatePhase;
  info: UpdateInfo | null;
  progress: UpdateProgress;
  error: string | null;
  /** True once a newer version has been found, until the app restarts. */
  updateAvailable: boolean;
  check(): void;
  startDownload(): void;
  restartAndInstall(): void;
  /** Opens the latest release page (unsupported builds cannot self-update). */
  viewRelease(): void;
  retry(): void;
}

const EMPTY_PROGRESS: UpdateProgress = { downloaded: 0, total: null };
const AUTO_CHECK_DELAY_MS = 2500;

function errorMessage(reason: unknown): string {
  if (typeof reason === "string") return reason;
  if (reason instanceof Error) return reason.message;
  return String(reason);
}

/**
 * In-app update check, download and restart flow.
 *
 * The check runs automatically shortly after launch and can be repeated from
 * the settings popover. Downloading and installing are deliberately separate:
 * the progress bar reports the download, then the UI asks before restarting,
 * which is when `install_update` replaces the app and relaunches it.
 */
export function useUpdater(): UpdaterController {
  const [phase, setPhase] = useState<UpdatePhase>("idle");
  const phaseRef = useRef<UpdatePhase>("idle");
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [progress, setProgress] = useState<UpdateProgress>(EMPTY_PROGRESS);
  const [error, setError] = useState<string | null>(null);
  const [failedAction, setFailedAction] = useState<UpdateAction>("check");

  const go = useCallback((next: UpdatePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const runCheck = useCallback(async (manual: boolean) => {
    if (!isTauri) return;
    const current = phaseRef.current;
    if (current === "checking" || current === "downloading" || current === "ready" || current === "installing") {
      return;
    }
    go("checking");
    setError(null);
    try {
      const result = await checkForUpdate();
      if (!result) {
        go("idle");
        return;
      }
      setInfo(result);
      if (result.available && result.version) {
        go("available");
      } else if (!result.supported) {
        go("unsupported");
      } else {
        go("uptodate");
      }
    } catch (reason) {
      if (!manual) {
        // A background check failing (offline, rate limit) should not greet the
        // user with an error; the manual button reports it explicitly.
        go("idle");
        return;
      }
      setFailedAction("check");
      setError(errorMessage(reason));
      go("error");
    }
  }, [go]);

  const startDownload = useCallback(async () => {
    if (!isTauri) return;
    if (phaseRef.current !== "available" && phaseRef.current !== "error") return;
    go("downloading");
    setError(null);
    setProgress(EMPTY_PROGRESS);
    try {
      await downloadUpdate();
      go("ready");
    } catch (reason) {
      setFailedAction("download");
      setError(errorMessage(reason));
      go("error");
    }
  }, [go]);

  const restartAndInstall = useCallback(async () => {
    if (!isTauri) return;
    if (phaseRef.current !== "ready" && phaseRef.current !== "error") return;
    go("installing");
    setError(null);
    try {
      await installUpdate();
    } catch (reason) {
      setFailedAction("install");
      setError(errorMessage(reason));
      go("error");
    }
  }, [go]);

  const retry = useCallback(() => {
    if (failedAction === "download" && info?.available) {
      void startDownload();
    } else if (failedAction === "install" && info?.available) {
      void restartAndInstall();
    } else {
      void runCheck(true);
    }
  }, [failedAction, info, restartAndInstall, runCheck, startDownload]);

  const viewRelease = useCallback(async () => {
    try {
      await openReleasePage();
    } catch (reason) {
      setFailedAction("check");
      setError(errorMessage(reason));
      go("error");
    }
  }, [go]);

  // Automatic check shortly after launch (one per mount; StrictMode re-runs the
  // effect, which simply replaces the timer).
  useEffect(() => {
    if (!isTauri) return;
    const timer = window.setTimeout(() => void runCheck(false), AUTO_CHECK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [runCheck]);

  // Progress events arrive while `download_update` is still running.
  useEffect(() => {
    if (!isTauri) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void onUpdateProgress(next => {
      if (!disposed) setProgress(next);
    }).then(stop => {
      if (disposed) stop?.();
      else unlisten = stop;
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  return {
    phase,
    info,
    progress,
    error,
    updateAvailable: info?.available === true,
    check: () => void runCheck(true),
    startDownload: () => void startDownload(),
    restartAndInstall: () => void restartAndInstall(),
    viewRelease: () => void viewRelease(),
    retry,
  };
}
