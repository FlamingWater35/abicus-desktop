import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

import App from "#/app";
import ErrorBoundary from "#/error-boundary";
import CalculatorProvider from "#/state";

import { ResizeHandles } from "@/components/ResizeHandles";
import { ResultBridge } from "@/components/ResultBridge";
import { SettingsPopover } from "@/components/SettingsPopover";
import { TitleBar } from "@/components/TitleBar";
import { useAnswer } from "@/hooks/useStores";
import { usePlatform } from "@/hooks/usePlatform";
import { useSettings } from "@/hooks/useSettings";
import { useShellShortcuts } from "@/hooks/useShellShortcuts";
import { useResolvedTheme } from "@/hooks/useTheme";
import { useWindowScale } from "@/hooks/useWindowScale";
import { useMaximized } from "@/hooks/useWindowState";
import { NATIVE_TITLEBAR_HEIGHT, TITLEBAR_HEIGHT } from "@/lib/constants";
import type { WindowPreset } from "@/lib/presets";
import { presetHeight } from "@/lib/presets";
import { copyText, minimizeWindow, requestClose, resizeTo, setWindowChrome, toggleMaximize } from "@/lib/window";

const APP_VERSION = __APP_VERSION__;

/**
 * Composition root: one webview, one React tree.
 *
 * Everything upstream (providers, error boundary, calculator UI) is imported
 * verbatim from the `upstream/abicus` submodule and wrapped in the desktop
 * chrome. The calculator has exactly one behaviour — it scales with the window
 * and never reflows or zooms — and the window is kept on its aspect ratio, so
 * the keys always reach the edges with no empty space around them.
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
  const { containerRef, layout } = useWindowScale();

  // The OS frame replaces the custom header with a slim 28px strip, and the
  // calculator owns the rest of the client area in both cases. The native side
  // needs that number to keep the window on the calculator's ratio.
  const chromeHeight = settings.nativeTitlebar ? NATIVE_TITLEBAR_HEIGHT : TITLEBAR_HEIGHT;

  useEffect(() => {
    void setWindowChrome(chromeHeight);
  }, [chromeHeight]);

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

  const closeOverlay = useCallback(() => setPopoverOpen(false), []);

  useShellShortcuts({ copyResult, closeOverlay });

  const applyPreset = useCallback((preset: WindowPreset) => {
    void resizeTo(preset.width, presetHeight(preset.width));
    setPopoverOpen(false);
  }, []);

  const shellStyle = {
    "--shell-opacity": settings.opacity,
  } as CSSProperties;

  return (
    <div
      className="shell"
      data-theme={theme}
      data-maximized={maximized}
      data-native-titlebar={settings.nativeTitlebar}
      style={shellStyle}
    >
      <TitleBar
        scale={layout.scale}
        pinned={settings.alwaysOnTop}
        canCopy={answer.result !== null}
        nativeTitlebar={settings.nativeTitlebar}
        onTogglePin={() => update({ alwaysOnTop: !settings.alwaysOnTop })}
        onCopyResult={copyResult}
        onOpenSettings={() => setPopoverOpen(open => !open)}
        onMinimize={() => void minimizeWindow()}
        onRequestClose={() => void requestClose()}
        onToggleMaximize={() => {
          if (settings.nativeTitlebar) return;
          void toggleMaximize();
        }}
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
      </main>

      <ResizeHandles visible={!settings.nativeTitlebar} />

      <SettingsPopover
        open={popoverOpen}
        settings={settings}
        platform={platform}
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
