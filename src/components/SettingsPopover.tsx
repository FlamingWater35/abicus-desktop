import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { DEFAULT_SHORTCUT, OPACITY_LIMITS } from "@/lib/constants";
import { applyGlobalShortcut, isTauri, setSafeRendering } from "@/lib/bridge";
import { formatPercent } from "@/lib/layout";
import type { PlatformInfo } from "@/lib/platform";
import { WINDOW_PRESETS, presetHeight } from "@/lib/presets";
import type { WindowPreset } from "@/lib/presets";
import type { CloseBehavior, Settings, ThemePreference } from "@/lib/settings";
import type { Language, LanguagePreference, Translator } from "@/lib/i18n";
import type { UpdaterController } from "@/hooks/useUpdater";
import { UpdatePanel } from "./UpdatePanel";

interface SettingsPopoverProps {
  open: boolean;
  settings: Settings;
  platform: PlatformInfo;
  appVersion: string;
  upstreamRef: string;
  updater: UpdaterController;
  t: Translator;
  /** Language the `system` choice currently resolves to, shown in the picker. */
  systemLanguage: Language;
  update(patch: Partial<Settings>): void;
  onReset(): void;
  onClose(): void;
  onApplyPreset(preset: WindowPreset): void;
  /** Fires the restart hint after the safe-rendering flag is written. */
  onSafeRenderingChanged(requiresRestart: boolean): void;
}

/* ------------------------------------------------------------------ atoms */

function Row({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="row">
      <div className="row__text">
        <label className="row__label" htmlFor={htmlFor}>
          {label}
        </label>
        {hint && <span className="row__hint">{hint}</span>}
      </div>
      <div className="row__control">{children}</div>
    </div>
  );
}

function Switch({
  id,
  checked,
  disabled,
  label,
  onChange,
}: {
  id: string;
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange(next: boolean): void;
}) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      data-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="switch__thumb" />
    </button>
  );
}

function Slider({
  id,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  id: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange(next: number): void;
}) {
  return (
    <div className="slider">
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={event => onChange(Number(event.target.value))}
      />
      <output className="slider__value" htmlFor={id}>
        {display}
      </output>
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  label,
  onChange,
}: {
  value: T;
  options: ReadonlyArray<{ value: T; label: string; title?: string }>;
  label: string;
  onChange(next: T): void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          className="segmented__item"
          data-active={option.value === value}
          aria-pressed={option.value === value}
          title={option.title ?? option.label}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Select<T extends string>({
  id,
  value,
  options,
  onChange,
}: {
  id: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange(next: T): void;
}) {
  return (
    <select id={id} className="select" value={value} onChange={event => onChange(event.target.value as T)}>
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/* -------------------------------------------------------------- component */

export function SettingsPopover({
  open,
  settings,
  platform,
  appVersion,
  upstreamRef,
  updater,
  t,
  systemLanguage,
  update,
  onReset,
  onClose,
  onApplyPreset,
  onSafeRenderingChanged,
}: SettingsPopoverProps) {
  const [shortcutDraft, setShortcutDraft] = useState(settings.globalShortcut ?? "");
  const [shortcutError, setShortcutError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setShortcutDraft(settings.globalShortcut ?? "");
      setShortcutError(null);
    }
  }, [open, settings.globalShortcut]);

  if (!open) return null;

  const themeOptions: ReadonlyArray<{ value: ThemePreference; label: string }> = [
    { value: "system", label: t("theme.system") },
    { value: "light", label: t("theme.light") },
    { value: "dark", label: t("theme.dark") },
  ];
  const closeOptions: ReadonlyArray<{ value: CloseBehavior; label: string }> = [
    { value: "quit", label: t("closeBehavior.quit") },
    { value: "tray", label: t("closeBehavior.tray") },
  ];
  const languageOptions: ReadonlyArray<{ value: LanguagePreference; label: string }> = [
    {
      value: "system",
      label: t("language.system", { language: t(`language.name.${systemLanguage}`) }),
    },
    { value: "en", label: t("language.english") },
    { value: "fi", label: t("language.finnish") },
  ];

  const applyShortcut = async (accelerator: string | null) => {
    const error = await applyGlobalShortcut(accelerator);
    if (error) {
      setShortcutError(!isTauri ? t("shortcut.browserUnavailable") : error);
      return;
    }
    setShortcutError(null);
    update({ globalShortcut: accelerator });
  };

  const toggleSafeRendering = async (enabled: boolean) => {
    update({ safeRendering: enabled });
    onSafeRenderingChanged(await setSafeRendering(enabled));
  };

  const waylandAlwaysOnTopWarning =
    platform.isWayland && !platform.supportsAlwaysOnTop
      ? t("alwaysOnTopWayland")
      : undefined;

  return (
    <>
      <div className="popover-backdrop" onPointerDown={onClose} role="presentation" />

      <section className="popover" role="dialog" aria-label={t("settings.title")} aria-modal="false">
        <header className="popover__head">
          <h2 className="popover__title">{t("settings.title")}</h2>
          <button
            type="button"
            className="popover__close"
            onClick={onClose}
            aria-label={t("settings.closeAria")}
            title={t("settings.closeTitle")}
          >
            ×
          </button>
        </header>

        <UpdatePanel updater={updater} appVersion={appVersion} t={t} onClose={onClose} />

        <div className="section">
          <h3 className="section__title">{t("section.window")}</h3>

          <Row label={t("alwaysOnTop")} hint={waylandAlwaysOnTopWarning} htmlFor="setting-on-top">
            <Switch
              id="setting-on-top"
              label={t("alwaysOnTop")}
              checked={settings.alwaysOnTop}
              onChange={next => update({ alwaysOnTop: next })}
            />
          </Row>

          <Row label={t("opacity.label")} hint={t("opacity.hint")} htmlFor="setting-opacity">
            <Slider
              id="setting-opacity"
              value={settings.opacity}
              min={OPACITY_LIMITS.min}
              max={OPACITY_LIMITS.max}
              step={0.05}
              display={formatPercent(settings.opacity)}
              onChange={next => update({ opacity: next })}
            />
          </Row>

          <Row
            label={t("nativeTitlebar.label")}
            hint={t("nativeTitlebar.hint")}
            htmlFor="setting-native-titlebar"
          >
            <Switch
              id="setting-native-titlebar"
              label={t("nativeTitlebar.label")}
              checked={settings.nativeTitlebar}
              onChange={next => update({ nativeTitlebar: next })}
            />
          </Row>

          <Row label={t("remember.label")} htmlFor="setting-remember">
            <Switch
              id="setting-remember"
              label={t("remember.switch")}
              checked={settings.rememberBounds}
              onChange={next => update({ rememberBounds: next })}
            />
          </Row>

          <Row label={t("closeBehavior.label")} htmlFor="setting-close">
            <Select
              id="setting-close"
              value={settings.closeBehavior}
              options={closeOptions}
              onChange={next => update({ closeBehavior: next })}
            />
          </Row>

          <div className="presets" role="group" aria-label={t("presets.aria")}>
            {WINDOW_PRESETS.map(preset => {
              const label = t(preset.labelKey);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="btn presets__button"
                  title={`${label} — ${preset.width} × ${presetHeight(preset.width)}`}
                  onClick={() => onApplyPreset(preset)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="section">
          <h3 className="section__title">{t("section.appearance")}</h3>

          <Row label={t("language.label")} hint={t("language.hint")} htmlFor="setting-language">
            <Select
              id="setting-language"
              value={settings.language}
              options={languageOptions}
              onChange={next => update({ language: next })}
            />
          </Row>

          <Row label={t("theme.label")} hint={t("theme.hint")}>
            <Segmented
              value={settings.theme}
              options={themeOptions}
              label={t("theme.label")}
              onChange={next => update({ theme: next })}
            />
          </Row>

          <Row label={t("shortcut.label")} hint={t("shortcut.hint")} htmlFor="setting-shortcut">
            <div className="shortcut">
              <input
                id="setting-shortcut"
                className="text-input"
                value={shortcutDraft}
                spellCheck={false}
                placeholder={DEFAULT_SHORTCUT}
                onChange={event => setShortcutDraft(event.target.value)}
                onKeyDown={event => {
                  if (event.key === "Enter") void applyShortcut(shortcutDraft.trim() || null);
                }}
              />
              <button
                type="button"
                className="btn"
                onClick={() => void applyShortcut(shortcutDraft.trim() || null)}
                title={t("shortcut.setTitle")}
              >
                {t("shortcut.set")}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setShortcutDraft("");
                  void applyShortcut(null);
                }}
                title={t("shortcut.offTitle")}
              >
                {t("shortcut.off")}
              </button>
            </div>
          </Row>

          {shortcutError && <p className="note note--warn">{shortcutError}</p>}
          {platform.isWayland && (
            <p className="note">{t("shortcut.wayland")}</p>
          )}
        </div>

        <div className="section">
          <h3 className="section__title">{t("section.linux")}</h3>

          <Row
            label={t("safe.label")}
            hint={t("safe.hint")}
            htmlFor="setting-safe-rendering"
          >
            <Switch
              id="setting-safe-rendering"
              label={t("safe.label")}
              checked={settings.safeRendering}
              disabled={platform.os !== "linux"}
              onChange={next => void toggleSafeRendering(next)}
            />
          </Row>

          <p className="note">
            {platform.os === "linux"
              ? `${t("linux.session", { session: platform.sessionType })}${
                  platform.safeRenderingActive ? t("linux.sessionSafe") : ""
                }`
              : t("linux.onlyOnLinux")}
          </p>
        </div>

        <footer className="popover__foot">
          <span>
            v{appVersion} · abicus {upstreamRef}
          </span>
          <span className="popover__foot-actions">
            <button type="button" className="btn" onClick={onReset} title={t("footer.resetTitle")}>
              {t("footer.reset")}
            </button>
          </span>
        </footer>
      </section>
    </>
  );
}
