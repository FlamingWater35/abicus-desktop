import { formatPercent } from "@/lib/layout";
import { AppIcon, CloseIcon, CopyIcon, GearIcon, MinimizeIcon, PinIcon } from "./icons";
import { ScalePill } from "./ScalePill";

interface TitleBarProps {
  scale: number;
  pinned: boolean;
  canCopy: boolean;
  nativeTitlebar: boolean;
  updateAvailable: boolean;
  updateVersion: string | null;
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

      <ScalePill scale={scale} />

      <div className="titlebar__spacer" data-tauri-drag-region />

      <div className="titlebar__tools" role="toolbar" aria-label="Window tools">
        <button
          type="button"
          className="tb-btn"
          data-active={pinned}
          onClick={onTogglePin}
          title={pinned ? "Always on top — click to disable" : "Keep this window on top"}
          aria-pressed={pinned}
        >
          <PinIcon />
        </button>

        <button
          type="button"
          className="tb-btn"
          onClick={onCopyResult}
          disabled={!canCopy}
          title={canCopy ? "Copy the last result (Ctrl+Shift+C)" : "No result to copy yet"}
        >
          <CopyIcon />
        </button>

        <button
          type="button"
          className="tb-btn"
          onClick={onOpenSettings}
          title={updateAvailable ? `Settings — update ${updateVersion ?? ""} available`.trim() : "Settings"}
          aria-label={updateAvailable ? "Settings, update available" : "Settings"}
        >
          <GearIcon />
          {updateAvailable && <span className="tb-btn__badge" aria-hidden />}
        </button>
      </div>

      {!nativeTitlebar && (
        <div className="titlebar__window">
          <button type="button" className="tb-btn" onClick={onMinimize} title="Minimise">
            <MinimizeIcon />
          </button>
          <button
            type="button"
            className="tb-btn tb-btn--close"
            onClick={onRequestClose}
            title="Close"
            aria-label="Close window"
          >
            <CloseIcon />
          </button>
        </div>
      )}

      <span className="sr-only">{formatPercent(scale)} scale</span>
    </header>
  );
}
