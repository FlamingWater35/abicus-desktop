import { useCallback, useEffect, useRef, useState } from "react";
import { loadSettings, saveSettings } from "@/lib/bridge";
import { DEFAULT_SETTINGS, normalizeSettings } from "@/lib/settings";
import type { Settings } from "@/lib/settings";

const PERSIST_DELAY_MS = 220;

export interface SettingsController {
  settings: Settings;
  /** False until the persisted settings have been read back. */
  ready: boolean;
  update(patch: Partial<Settings>): void;
  reset(): void;
}

/**
 * Single source of truth for shell settings.
 *
 * Writes are optimistic (the UI updates on the same frame) and debounced, which
 * matters for sliders: dragging the UI scale must not queue twenty IPC calls.
 */
export function useSettings(): SettingsController {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  const latest = useRef<Settings>(DEFAULT_SETTINGS);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    void loadSettings().then(loaded => {
      if (!alive) return;
      latest.current = loaded;
      setSettings(loaded);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const persist = useCallback((next: Settings) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void saveSettings(next);
    }, PERSIST_DELAY_MS);
  }, []);

  const update = useCallback(
    (patch: Partial<Settings>) => {
      const next = normalizeSettings({ ...latest.current, ...patch });
      latest.current = next;
      setSettings(next);
      persist(next);
    },
    [persist],
  );

  const reset = useCallback(() => {
    const next = normalizeSettings(DEFAULT_SETTINGS);
    latest.current = next;
    setSettings(next);
    persist(next);
  }, [persist]);

  return { settings, ready, update, reset };
}
