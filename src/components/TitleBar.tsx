import { formatPercent } from "@/lib/layout";
import type { Translator } from "@/lib/i18n";
import { AppIcon, CloseIcon, CopyIcon, GearIcon, MinimizeIcon, PinIcon } from "./icons";
import { ScalePill } from "./ScalePill";

interface TitleBarProps {
  scale: number;
  pinned: boolean;
  canCopy: boolean;
  nativeTitlebar: boolean;
  updateAvailable: boolean;
  updateVersion: string | null;
  t: Translator;
  onTogglePin(): void;
  onCopyResult(): void;
  onOpenSettings(): void;
  onMinimize(): void;
  onRequestClose(): void;
  onToggleMaximize(): void;
}

/**
 * 32px integrated header.
 *
 * `data-tauri-drag-region` turns the bar into a window drag handle. Child
 * buttons are plain elements (no drag attribute) so clicks keep working, and
 * the far-right window buttons disappear when the OS draws the title bar.
 */
export function TitleBar({
  scale,
  pinned,
  canCopy,
  nativeTitlebar,
  updateAvailable,
  updateVersion,
  t,
  onTogglePin,
  onCopyResult,
  onOpenSettings,
  onMinimize,
  onRequestClose,
  onToggleMaximize,
}: TitleBarProps) {
  return (
    <header
      className="titlebar"
      data-native={nativeTitlebar}
      data-tauri-drag-region={nativeTitlebar ? undefined : true}
      onDoubleClick={event => {
        if (nativeTitlebar) return;
        if (event.target instanceof Element && event.target.closest("button")) return;
        onToggleMaximize();
      }}
    >
      <div className="titlebar__brand" data-tauri-drag-region>
        <AppIcon className="titlebar__logo" size={15} />
        <span className="titlebar__name" data-tauri-drag-region>
          Abicus
        </span>
      </div>

      <ScalePill scale={scale} t={t} />

      <div className="titlebar__spacer" data-tauri-drag-region />

      <div className="titlebar__tools" role="toolbar" aria-label={t("titlebar.tools")}>
        <button
          type="button"
          className="tb-btn"
          data-active={pinned}
          onClick={onTogglePin}
          title={pinned ? t("titlebar.pinOn") : t("titlebar.pinOff")}
          aria-pressed={pinned}
        >
          <PinIcon />
        </button>

        <button
          type="button"
          className="tb-btn"
          onClick={onCopyResult}
          disabled={!canCopy}
          title={canCopy ? t("titlebar.copy") : t("titlebar.noResult")}
        >
          <CopyIcon />
        </button>

        <button
          type="button"
          className="tb-btn"
          onClick={onOpenSettings}
          title={
            updateAvailable && updateVersion
              ? t("titlebar.settingsUpdate", { version: updateVersion })
              : updateAvailable
                ? t("titlebar.settingsUpdateAria")
              : t("titlebar.settings")
          }
          aria-label={updateAvailable ? t("titlebar.settingsUpdateAria") : t("titlebar.settingsAria")}
        >
          <GearIcon />
          {updateAvailable && <span className="tb-btn__badge" aria-hidden />}
        </button>
      </div>

      {!nativeTitlebar && (
        <div className="titlebar__window">
          <button type="button" className="tb-btn" onClick={onMinimize} title={t("titlebar.minimise")}>
            <MinimizeIcon />
          </button>
          <button
            type="button"
            className="tb-btn tb-btn--close"
            onClick={onRequestClose}
            title={t("titlebar.close")}
            aria-label={t("titlebar.closeWindow")}
          >
            <CloseIcon />
          </button>
        </div>
      )}

      <span className="sr-only">{t("titlebar.scale", { percent: formatPercent(scale) })}</span>
    </header>
  );
}
