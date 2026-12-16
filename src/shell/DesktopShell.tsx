import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useSystemLanguages } from "@/hooks/useSystemLanguages";
import { useResolvedTheme } from "@/hooks/useTheme";
import { useUpdater } from "@/hooks/useUpdater";
import { useWindowScale } from "@/hooks/useWindowScale";
import { useMaximized } from "@/hooks/useWindowState";
import { NATIVE_TITLEBAR_HEIGHT, TITLEBAR_HEIGHT } from "@/lib/constants";
import { focusCalculatorInput } from "@/lib/focus";
import { createTranslator, detectSystemLanguage, resolveLanguage } from "@/lib/i18n";
import type { WindowPreset } from "@/lib/presets";
import { presetHeight } from "@/lib/presets";
import {
  copyText,
  minimizeWindow,
  onMainWindowFocus,
  requestClose,
  resizeTo,
  setTrayLanguage,
  setWindowChrome,
  showMainWindow,
  toggleMaximize,
} from "@/lib/window";

const APP_VERSION = __APP_VERSION__;

/**
 * The untouched calculator: upstream providers, error boundary and UI.
 *
 * Memoised with no props so it never re-renders when the shell re-renders (a
 * resize updates the scale readout; the calculator itself is scaled by the CSS
 * transform alone and does not need to render for that).
 */
const Calculator = memo(function Calculator() {
  return (
    <div className="abi-app" data-upstream-ref={__GIT_REF__}>
      <ErrorBoundary>
        <CalculatorProvider>
          <App />
          <ResultBridge />
        </CalculatorProvider>
      </ErrorBoundary>
    </div>
  );
});

/**
 * Composition root: one webview, one React tree.
 *
 * Everything upstream is imported verbatim from the `upstream/abicus` submodule
 * and wrapped in the desktop chrome. The calculator has exactly one behaviour —
 * it scales with the window and never reflows or zooms — and the window is kept
 * on its aspect ratio, so the keys always reach the edges with no empty space.
 */
export function DesktopShell() {
  const { settings, ready, update, reset } = useSettings();
  const platform = usePlatform();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const theme = useResolvedTheme(settings.theme);
  const systemLanguages = useSystemLanguages();
  const systemLanguage = detectSystemLanguage(systemLanguages);
  const language = resolveLanguage(settings.language, systemLanguages);
  const t = useMemo(() => createTranslator(language), [language]);
  const maximized = useMaximized();
  const answer = useAnswer();
  const updater = useUpdater();
  const { containerRef, stageRef, contentRef, scale } = useWindowScale();
  const revealed = useRef(false);

  // The native side keeps the window on the calculator's ratio, and it needs to
  // know how much of the client area the shell chrome takes to do that.
  const chromeHeight = settings.nativeTitlebar ? NATIVE_TITLEBAR_HEIGHT : TITLEBAR_HEIGHT;
  useEffect(() => {
    void setWindowChrome(chromeHeight);
  }, [chromeHeight]);

  // The native window is created hidden so it cannot flash at the centered
  // startup position before the saved bounds are restored. Reveal it only once
  // the persisted settings are loaded, the header height is reported and the
  // first layout has been painted.
  useEffect(() => {
    if (!ready || revealed.current) return;
    let cancelled = false;
    void setWindowChrome(chromeHeight).finally(() => {
      if (cancelled) return;
      window.requestAnimationFrame(() => {
        if (cancelled) return;
        revealed.current = true;
        void showMainWindow().then(() => {
          // DOM focus only sticks once the window itself is visible.
          window.requestAnimationFrame(() => {
            if (!cancelled) focusCalculatorInput();
          });
        });
      });
    });
    return () => {
      cancelled = true;
    };
  }, [ready, chromeHeight]);

  // Give the keyboard back to the calculator whenever the window comes to the
  // foreground: after a restore from minimized, switching back to the app, or
  // a tray / global-shortcut summon.
  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void onMainWindowFocus(focused => {
      if (focused) focusCalculatorInput();
    }).then(stop => {
      if (disposed) stop();
      else unlisten = stop;
    });
    const refocus = () => focusCalculatorInput();
    window.addEventListener("focus", refocus);
    return () => {
      disposed = true;
      unlisten?.();
      window.removeEventListener("focus", refocus);
    };
  }, []);

  // The calculator has no browser chrome and no use for its context menu. The
  // native side disables the WebView menu too; this also covers the browser preview.
  useEffect(() => {
    const blockContextMenu = (event: MouseEvent) => event.preventDefault();
    document.addEventListener("contextmenu", blockContextMenu, true);
    return () => document.removeEventListener("contextmenu", blockContextMenu, true);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // The tray menu is native; keep its labels in step with the shell language
  // (including a change of the OS locale while `system` is selected).
  useEffect(() => {
    void setTrayLanguage(language);
  }, [language]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  const copy = useCallback(
    async (text: string) => {
      const ok = await copyText(text);
      notify(ok ? t("toast.copied", { text }) : t("toast.clipboardUnavailable"));
    },
    [notify, t],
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
        scale={scale}
        pinned={settings.alwaysOnTop}
        canCopy={answer.result !== null}
        nativeTitlebar={settings.nativeTitlebar}
        updateAvailable={updater.updateAvailable}
        updateVersion={updater.info?.version ?? null}
        t={t}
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
          <div className="stage" ref={stageRef}>
            <div className="stage__content" ref={contentRef}>
              <Calculator />
            </div>
          </div>
        </div>
      </main>

      <ResizeHandles visible={!settings.nativeTitlebar} t={t} />

      <SettingsPopover
        open={popoverOpen}
        settings={settings}
        platform={platform}
        appVersion={APP_VERSION}
        upstreamRef={__GIT_REF__}
        updater={updater}
        t={t}
        systemLanguage={systemLanguage}
        update={update}
        onReset={reset}
        onClose={closeOverlay}
        onApplyPreset={applyPreset}
        onSafeRenderingChanged={requiresRestart =>
          notify(t(requiresRestart ? "toast.safeRenderingRestart" : "toast.safeRenderingUpdated"))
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
