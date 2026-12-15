import type { UpdaterController } from "@/hooks/useUpdater";
import type { Translator } from "@/lib/i18n";
import { formatBytes, progressPercent, summarizeNotes } from "@/lib/updater";

interface UpdatePanelProps {
  updater: UpdaterController;
  appVersion: string;
  t: Translator;
  onClose(): void;
}

/**
 * "Updates" block in the settings popover: automatic check result, download
 * progress and the restart confirmation. Installation only starts after the
 * user confirms, so closing the popover never leaves a half-applied update.
 */
export function UpdatePanel({ updater, appVersion, t, onClose }: UpdatePanelProps) {
  const {
    phase,
    info,
    progress,
    error,
    check,
    startDownload,
    restartAndInstall,
    viewRelease,
    retry,
  } = updater;
  const version = info?.version ?? null;
  const percent = progressPercent(progress);
  const notes = summarizeNotes(info?.notes ?? null);

  return (
    <div className="section">
      <h3 className="section__title">{t("updates.title")}</h3>

      {phase === "idle" && (
        <div className="update">
          <p className="update__text">{t("updates.version", { version: appVersion })}</p>
          <div className="update__actions">
            <button type="button" className="btn" onClick={() => check()}>
              {t("updates.check")}
            </button>
          </div>
        </div>
      )}

      {phase === "checking" && (
        <div className="update">
          <p className="update__text" role="status">
            {t("updates.checking")}
          </p>
        </div>
      )}

      {phase === "uptodate" && (
        <div className="update">
          <p className="update__text" role="status">
            {t("updates.upToDate", { version: appVersion })}
          </p>
          <div className="update__actions">
            <button type="button" className="btn" onClick={() => check()}>
              {t("updates.checkAgain")}
            </button>
          </div>
        </div>
      )}

      {phase === "unsupported" && (
        <div className="update">
          <p className="update__text">{t("updates.unsupported")}</p>
        </div>
      )}

      {phase === "available" && (
        <div className="update">
          <p className="update__text" role="status">
            {t("updates.available", { version: version ?? "" })}
          </p>
          {notes && <p className="update__notes">{notes}</p>}
          {info?.supported === false ? (
            <>
              <p className="update__text">{t("updates.unsupported")}</p>
              <div className="update__actions">
                <button type="button" className="btn btn--primary" onClick={() => viewRelease()}>
                  {t("updates.viewRelease")}
                </button>
              </div>
            </>
          ) : (
            <div className="update__actions">
              <button type="button" className="btn btn--primary" onClick={() => startDownload()}>
                {t("updates.updateNow")}
              </button>
            </div>
          )}
        </div>
      )}

      {phase === "downloading" && (
        <div className="update">
          <p className="update__text" role="status">
            {t("updates.downloading", { version: version ?? "" })}
          </p>
          <div
            className={`progress${percent === null ? " progress--indeterminate" : ""}`}
            role="progressbar"
            aria-label={t("updates.progressAria")}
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
            {t("updates.ready", { version: version ?? "" })}
          </p>
          <div className="update__actions">
            <button type="button" className="btn btn--primary" onClick={() => restartAndInstall()}>
              {t("updates.restartAndUpdate")}
            </button>
            <button type="button" className="btn" onClick={onClose}>
              {t("updates.later")}
            </button>
          </div>
        </div>
      )}

      {phase === "installing" && (
        <div className="update">
          <p className="update__text" role="status">
            {t("updates.installing")}
          </p>
          <div className="progress progress--indeterminate" aria-hidden>
            <div className="progress__bar" />
          </div>
        </div>
      )}

      {phase === "error" && (
        <div className="update">
          <p className="note note--warn" role="alert">
            {error ?? t("updates.genericError")}
          </p>
          <div className="update__actions">
            <button type="button" className="btn" onClick={() => retry()}>
              {t("updates.tryAgain")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
