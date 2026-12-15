import type { UpdaterController } from "@/hooks/useUpdater";
import { formatBytes, progressPercent, summarizeNotes } from "@/lib/updater";

interface UpdatePanelProps {
  updater: UpdaterController;
  appVersion: string;
  onClose(): void;
}

/**
 * "Updates" block in the settings popover: automatic check result, download
 * progress and the restart confirmation. Installation only starts after the
 * user confirms, so closing the popover never leaves a half-applied update.
 */
export function UpdatePanel({ updater, appVersion, onClose }: UpdatePanelProps) {
  const { phase, info, progress, error, check, startDownload, restartAndInstall, retry } = updater;
  const version = info?.version ?? null;
  const percent = progressPercent(progress);
  const notes = summarizeNotes(info?.notes ?? null);

  return (
    <div className="section">
      <h3 className="section__title">Updates</h3>

      {phase === "idle" && (
        <div className="update">
          <p className="update__text">Version {appVersion}</p>
          <div className="update__actions">
            <button type="button" className="btn" onClick={() => check()}>
              Check for updates
            </button>
          </div>
        </div>
      )}

      {phase === "checking" && (
        <div className="update">
          <p className="update__text" role="status">
            Checking for updates…
          </p>
        </div>
      )}

      {phase === "uptodate" && (
        <div className="update">
          <p className="update__text" role="status">
            Version {appVersion} is up to date.
          </p>
          <div className="update__actions">
            <button type="button" className="btn" onClick={() => check()}>
              Check again
            </button>
          </div>
        </div>
      )}

      {phase === "unsupported" && (
        <div className="update">
          <p className="update__text">
            This build cannot update itself automatically. Download the latest installer or portable package from the
            GitHub releases page.
          </p>
        </div>
      )}

      {phase === "available" && (
        <div className="update">
          <p className="update__text" role="status">
            <strong>Version {version}</strong> is available.
          </p>
          {notes && <p className="update__notes">{notes}</p>}
          <div className="update__actions">
            <button type="button" className="btn btn--primary" onClick={() => startDownload()}>
              Update now
            </button>
          </div>
        </div>
      )}

      {phase === "downloading" && (
        <div className="update">
          <p className="update__text" role="status">
            Downloading version {version}…
          </p>
          <div
            className={`progress${percent === null ? " progress--indeterminate" : ""}`}
            role="progressbar"
            aria-label="Update download progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent ?? undefined}
          >
            <div className="progress__bar" style={percent === null ? undefined : { width: `${percent}%` }} />
          </div>
          <p className="update__meta">
            {percent !== null && `${percent}% · `}
            {formatBytes(progress.downloaded)}
            {progress.total !== null && ` / ${formatBytes(progress.total)}`}
          </p>
        </div>
      )}

      {phase === "ready" && (
        <div className="update">
          <p className="update__text" role="status">
            Version {version} is downloaded. Restart to finish updating?
          </p>
          <div className="update__actions">
            <button type="button" className="btn btn--primary" onClick={() => restartAndInstall()}>
              Restart &amp; update
            </button>
            <button type="button" className="btn" onClick={onClose}>
              Later
            </button>
          </div>
        </div>
      )}

      {phase === "installing" && (
        <div className="update">
          <p className="update__text" role="status">
            Installing the update and restarting…
          </p>
          <div className="progress progress--indeterminate" aria-hidden>
            <div className="progress__bar" />
          </div>
        </div>
      )}

      {phase === "error" && (
        <div className="update">
          <p className="note note--warn" role="alert">
            {error ?? "The update could not be completed."}
          </p>
          <div className="update__actions">
            <button type="button" className="btn" onClick={() => retry()}>
              Try again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
