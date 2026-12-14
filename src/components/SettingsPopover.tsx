import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { DEFAULT_SHORTCUT, OPACITY_LIMITS, UI_SCALE_LIMITS } from "@/lib/constants";
import { applyGlobalShortcut, setSafeRendering } from "@/lib/bridge";
import { formatPercent } from "@/lib/layout";
import type { PlatformInfo } from "@/lib/platform";
import { WINDOW_PRESETS } from "@/lib/presets";
import type { WindowPreset } from "@/lib/presets";
import type { CloseBehavior, ResizeMode, Settings, ThemePreference } from "@/lib/settings";
import { modeDescription } from "@/lib/settings";

interface SettingsPopoverProps {
  open: boolean;
  settings: Settings;
  platform: PlatformInfo;
  /** Current effective zoom, shown in the scaling section. */
  scale: number;
  appVersion: string;
  upstreamRef: string;
  update(patch: Partial<Settings>): void;
  onReset(): void;
  onClose(): void;
  onApplyPreset(preset: WindowPreset): void;
  /** Fires the restart hint after the safe-rendering flag is written. */
  onSafeRenderingChanged(requiresRestart: boolean): void;
}

const RESIZE_OPTIONS: ReadonlyArray<{ value: ResizeMode; label: string; title: string }> = [
  { value: "scale", label: "Scale", title: "Scale the whole calculator with the window" },
  { value: "expand", label: "Expand", title: "Keep the keypad, grow the display area" },
  { value: "manual", label: "Manual", title: "Fixed zoom, scroll when the window is small" },
];

const THEME_OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const CLOSE_OPTIONS: ReadonlyArray<{ value: CloseBehavior; label: string }> = [
  { value: "quit", label: "Quit the app" },
  { value: "tray", label: "Minimise to tray" },
];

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
  scale,
  appVersion,
  upstreamRef,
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

  const applyShortcut = async (accelerator: string | null) => {
    const error = await applyGlobalShortcut(accelerator);
    if (error) {
      setShortcutError(error);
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
      ? "Wayland blocks client-side always-on-top; the compositor may ignore this."
      : undefined;

  return (
    <>
      <div className="popover-backdrop" onPointerDown={onClose} role="presentation" />

      <section className="popover" role="dialog" aria-label="Settings" aria-modal="false">
        <header className="popover__head">
          <h2 className="popover__title">Settings</h2>
          <button type="button" className="popover__close" onClick={onClose} aria-label="Close settings" title="Close">
            ×
          </button>
        </header>

        <div className="section">
          <h3 className="section__title">Window &amp; behaviour</h3>

          <Row label="Always on top" hint={waylandAlwaysOnTopWarning} htmlFor="setting-on-top">
            <Switch
              id="setting-on-top"
              label="Always on top"
              checked={settings.alwaysOnTop}
              onChange={next => update({ alwaysOnTop: next })}
            />
          </Row>

          <Row label="Window opacity" hint="Handy when pinned over exercises." htmlFor="setting-opacity">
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
            label="Use native system titlebar"
            hint="Let the OS draw borders (GNOME, KDE, Hyprland, Sway)."
            htmlFor="setting-native-titlebar"
          >
            <Switch
              id="setting-native-titlebar"
              label="Use native system titlebar"
              checked={settings.nativeTitlebar}
              onChange={next => update({ nativeTitlebar: next })}
            />
          </Row>

          <Row label="Remember size & position" htmlFor="setting-remember">
            <Switch
              id="setting-remember"
              label="Remember size and position"
              checked={settings.rememberBounds}
              onChange={next => update({ rememberBounds: next })}
            />
          </Row>

          <Row label="Close button" htmlFor="setting-close">
            <Select
              id="setting-close"
              value={settings.closeBehavior}
              options={CLOSE_OPTIONS}
              onChange={next => update({ closeBehavior: next })}
            />
          </Row>

          <div className="presets" role="group" aria-label="Window size presets">
            {WINDOW_PRESETS.map(preset => (
              <button
                key={preset.id}
                type="button"
                className="btn presets__button"
                title={`${preset.label} — ${preset.hint}`}
                onClick={() => onApplyPreset(preset)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="section">
          <h3 className="section__title">Scaling &amp; layout</h3>

          <Row label="Resize behaviour" hint={modeDescription(settings.resizeMode)}>
            <Segmented value={settings.resizeMode} options={RESIZE_OPTIONS} label="Resize behaviour" onChange={next => update({ resizeMode: next })} />
          </Row>

          <Row label="UI scale" hint={`Effective zoom ${formatPercent(scale)}`} htmlFor="setting-ui-scale">
            <Slider
              id="setting-ui-scale"
              value={settings.uiScale}
              min={UI_SCALE_LIMITS.min}
              max={UI_SCALE_LIMITS.max}
              step={0.05}
              display={formatPercent(settings.uiScale)}
              onChange={next => update({ uiScale: next })}
            />
          </Row>

          <Row label="Lock aspect ratio" hint="Corrects the ratio once a resize settles." htmlFor="setting-aspect">
            <Switch
              id="setting-aspect"
              label="Lock aspect ratio"
              checked={settings.lockAspect}
              onChange={next => update({ lockAspect: next })}
            />
          </Row>
        </div>

        <div className="section">
          <h3 className="section__title">Appearance &amp; shortcuts</h3>

          <Row label="Theme" hint="Abicus itself stays light; this styles the shell.">
            <Segmented value={settings.theme} options={THEME_OPTIONS} label="Theme" onChange={next => update({ theme: next })} />
          </Row>

          <Row label="Show result tape" htmlFor="setting-tape">
            <Switch
              id="setting-tape"
              label="Show result tape"
              checked={settings.showTape}
              onChange={next => update({ showTape: next })}
            />
          </Row>

          <Row label="Summon shortcut" hint="Global; registered by the OS window manager." htmlFor="setting-shortcut">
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
              <button type="button" className="btn" onClick={() => void applyShortcut(shortcutDraft.trim() || null)} title="Register the shortcut">
                Set
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setShortcutDraft("");
                  void applyShortcut(null);
                }}
                title="Disable the shortcut"
              >
                Off
              </button>
            </div>
          </Row>

          {shortcutError && <p className="note note--warn">{shortcutError}</p>}
          {platform.isWayland && (
            <p className="note">
              Wayland: global shortcuts only work if the compositor implements the XDG GlobalShortcuts portal.
            </p>
          )}
        </div>

        <div className="section">
          <h3 className="section__title">Linux compatibility</h3>

          <Row
            label="Safe rendering mode"
            hint="Disables the WebKitGTK DMABUF renderer at next start (NVIDIA + Wayland flicker)."
            htmlFor="setting-safe-rendering"
          >
            <Switch
              id="setting-safe-rendering"
              label="Safe rendering mode"
              checked={settings.safeRendering}
              disabled={platform.os !== "linux"}
              onChange={next => void toggleSafeRendering(next)}
            />
          </Row>

          <p className="note">
            {platform.os === "linux"
              ? `Session ${platform.sessionType}${platform.safeRenderingActive ? " · DMABUF renderer disabled" : ""}`
              : "Only meaningful on Linux (WebKitGTK)."}
          </p>
        </div>

        <footer className="popover__foot">
          <span>
            v{appVersion} · abicus {upstreamRef}
          </span>
          <span className="popover__foot-actions">
            <button type="button" className="btn" onClick={onReset} title="Restore every default">
              Reset
            </button>
          </span>
        </footer>
      </section>
    </>
  );
}
