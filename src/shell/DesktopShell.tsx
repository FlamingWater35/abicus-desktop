import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

import App from "#/app";
import ErrorBoundary from "#/error-boundary";
import CalculatorProvider from "#/state";

import { ResizeHandles } from "@/components/ResizeHandles";
import { ResultBridge } from "@/components/ResultBridge";
import { SettingsPopover } from "@/components/SettingsPopover";
import { Tape } from "@/components/Tape";
import { TitleBar } from "@/components/TitleBar";
import { useAnswer } from "@/hooks/useStores";
import { usePlatform } from "@/hooks/usePlatform";
import { useSettings } from "@/hooks/useSettings";
import { useShellShortcuts } from "@/hooks/useShellShortcuts";
import { useResolvedTheme } from "@/hooks/useTheme";
import { useWindowScale } from "@/hooks/useWindowScale";
import { useAspectLock, useMaximized } from "@/hooks/useWindowState";
import { BASE_SIZE, TITLEBAR_HEIGHT } from "@/lib/constants";
import { nextUiScale } from "@/lib/layout";
import type { WindowPreset } from "@/lib/presets";
import { copyText, minimizeWindow, requestClose, resizeTo, toggleMaximize } from "@/lib/window";

const APP_VERSION = __APP_VERSION__;

/**
 * Composition root: one webview, one React tree.
 *
 * Everything upstream (providers, error boundary, calculator UI) is imported
 * verbatim from the `upstream/abicus` submodule and wrapped in the desktop
 * chrome. The stage is the only place that knows about zoom: it applies a CSS
 * `transform: scale()` to a fixed-size content box, which keeps the title bar at
 * native 1:1 DPI and avoids `webview.setZoom()` feedback loops.
 */
export function DesktopShell() {
  const { settings, update, reset } = useSettings();
  const platform = usePlatform();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const theme = useResolvedTheme(settings.theme);
  const maximized = useMaximized();
  const answer = useAnswer();
  const { containerRef, layout } = useWindowScale({ mode: settings.resizeMode, uiScale: settings.uiScale });

  useAspectLock(settings.lockAspect, BASE_SIZE.width / BASE_SIZE.height, settings.nativeTitlebar ? 0 : TITLEBAR_HEIGHT);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  const copy = useCallback(
    async (text: string) => {
      const ok = await copyText(text);
      notify(ok ? `Copied ${text}` : "Clipboard unavailable");
    },
    [notify],
  );

  const copyResult = useCallback(() => {
    if (answer.result) void copy(answer.result);
  }, [answer.result, copy]);

  const zoomIn = useCallback(
    () => update({ uiScale: nextUiScale(settings.uiScale, settings.resizeMode, 1) }),
    [settings.uiScale, settings.resizeMode, update],
  );
  const zoomOut = useCallback(
    () => update({ uiScale: nextUiScale(settings.uiScale, settings.resizeMode, -1) }),
    [settings.uiScale, settings.resizeMode, update],
  );
  const zoomReset = useCallback(() => update({ uiScale: 1 }), [update]);

  const closeOverlay = useCallback(() => setPopoverOpen(false), []);

  useShellShortcuts({ zoomIn, zoomOut, zoomReset, copyResult, closeOverlay });

  const cycleMode = useCallback(() => {
    update({ resizeMode: settings.resizeMode === "expand" ? "scale" : "expand" });
  }, [settings.resizeMode, update]);

  const applyPreset = useCallback((preset: WindowPreset) => {
    void resizeTo(preset.width, preset.height);
    setPopoverOpen(false);
  }, []);

  const shellStyle = {
    "--shell-opacity": settings.opacity,
  } as CSSProperties;

  return (
    <div
      className="shell"
      data-mode={settings.resizeMode}
      data-theme={theme}
      data-maximized={maximized}
      data-native-titlebar={settings.nativeTitlebar}
      data-tape={settings.showTape}
      style={shellStyle}
    >
      <TitleBar
        mode={settings.resizeMode}
        scale={layout.scale}
        pinned={settings.alwaysOnTop}
        canCopy={answer.result !== null}
        nativeTitlebar={settings.nativeTitlebar}
        onCycleMode={cycleMode}
        onTogglePin={() => update({ alwaysOnTop: !settings.alwaysOnTop })}
        onCopyResult={copyResult}
        onOpenSettings={() => setPopoverOpen(open => !open)}
        onMinimize={() => void minimizeWindow()}
        onRequestClose={() => void requestClose()}
        onToggleMaximize={() => {
          if (settings.nativeTitlebar) return;
          void toggleMaximize();
        }}
        onResetScale={zoomReset}
        onNudgeScale={direction => (direction === 1 ? zoomIn() : zoomOut())}
      />

      <main className="shell__body">
        <div className="stage-area" ref={containerRef}>
          <div className="stage" style={{ width: layout.stage.width, height: layout.stage.height }}>
            <div
              className="stage__content"
              style={{
                width: layout.content.width,
                height: layout.content.height,
                transform: `scale(${layout.scale})`,
              }}
            >
              <div className="abi-app" data-upstream-ref={__GIT_REF__}>
                <ErrorBoundary>
                  <CalculatorProvider>
                    <App />
                    <ResultBridge />
                  </CalculatorProvider>
                </ErrorBoundary>
              </div>
            </div>
          </div>
        </div>

        {settings.showTape && <Tape onCopy={text => void copy(text)} />}
      </main>

      <ResizeHandles visible={!settings.nativeTitlebar} />

      <SettingsPopover
        open={popoverOpen}
        settings={settings}
        platform={platform}
        scale={layout.scale}
        appVersion={APP_VERSION}
        upstreamRef={__GIT_REF__}
        update={update}
        onReset={reset}
        onClose={closeOverlay}
        onApplyPreset={applyPreset}
        onSafeRenderingChanged={requiresRestart =>
          notify(requiresRestart ? "Safe rendering saved — restart to apply" : "Safe rendering updated")
        }
      />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
