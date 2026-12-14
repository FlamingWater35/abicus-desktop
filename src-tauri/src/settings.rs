use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::{AppHandle, Runtime};
use tauri_plugin_store::StoreExt;

/// File name used by `tauri-plugin-store`, inside the app config dir.
pub const SETTINGS_STORE: &str = "settings.json";
pub const SETTINGS_KEY: &str = "settings";
/// Must match `identifier` in `tauri.conf.json` and `APP_IDENTIFIER` in `src/lib/constants.ts`.
pub const IDENTIFIER: &str = "fi.abicus.desktop";
/// Presence of this file disables the WebKitGTK DMABUF renderer on the next start.
pub const SAFE_RENDERING_FLAG: &str = "safe-rendering.flag";

pub const MIN_UI_SCALE: f64 = 0.6;
pub const MAX_UI_SCALE: f64 = 2.0;
pub const MIN_OPACITY: f64 = 0.6;
pub const MAX_OPACITY: f64 = 1.0;

/// Serialised shape must stay in sync with `Settings` in `src/lib/settings.ts`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub version: u32,
    pub resize_mode: String,
    pub ui_scale: f64,
    pub lock_aspect: bool,
    pub always_on_top: bool,
    pub opacity: f64,
    pub native_titlebar: bool,
    pub remember_bounds: bool,
    pub close_behavior: String,
    pub theme: String,
    pub show_tape: bool,
    pub global_shortcut: Option<String>,
    pub safe_rendering: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            version: 1,
            resize_mode: "scale".into(),
            ui_scale: 1.0,
            lock_aspect: false,
            always_on_top: false,
            opacity: 1.0,
            native_titlebar: false,
            remember_bounds: true,
            close_behavior: "quit".into(),
            theme: "system".into(),
            show_tape: false,
            global_shortcut: Some("ctrl+alt+a".into()),
            safe_rendering: false,
        }
    }
}

impl Settings {
    /// Defensive normalisation: the JSON file is user-editable.
    pub fn sanitized(mut self) -> Self {
        self.version = 1;
        if !matches!(self.resize_mode.as_str(), "scale" | "expand" | "manual") {
            self.resize_mode = "scale".into();
        }
        if !matches!(self.close_behavior.as_str(), "quit" | "tray") {
            self.close_behavior = "quit".into();
        }
        if !matches!(self.theme.as_str(), "system" | "light" | "dark") {
            self.theme = "system".into();
        }
        self.ui_scale = self.ui_scale.clamp(MIN_UI_SCALE, MAX_UI_SCALE);
        self.opacity = self.opacity.clamp(MIN_OPACITY, MAX_OPACITY);
        if let Some(shortcut) = self.global_shortcut.as_ref() {
            if shortcut.trim().is_empty() {
                self.global_shortcut = None;
            }
        }
        self
    }
}

pub fn config_dir() -> Option<PathBuf> {
    dirs::config_dir().map(|dir| dir.join(IDENTIFIER))
}

fn store_path() -> Option<PathBuf> {
    config_dir().map(|dir| dir.join(SETTINGS_STORE))
}

pub fn safe_rendering_flag_path() -> Option<PathBuf> {
    config_dir().map(|dir| dir.join(SAFE_RENDERING_FLAG))
}

pub fn safe_rendering_enabled() -> bool {
    safe_rendering_flag_path()
        .map(|path| path.exists())
        .unwrap_or(false)
}

pub fn set_safe_rendering(enabled: bool) -> Result<(), String> {
    let Some(path) = safe_rendering_flag_path() else {
        return Err("config directory is unavailable".into());
    };

    if enabled {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|error| error.to_string())?;
        }
        std::fs::write(&path, "1").map_err(|error| error.to_string())
    } else {
        match std::fs::remove_file(&path) {
            Ok(()) => Ok(()),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(error) => Err(error.to_string()),
        }
    }
}

/// Reads the settings before a Tauri app handle exists (startup guards,
/// window-state flags). Falls back to defaults on any problem.
pub fn load_early() -> Settings {
    let Some(path) = store_path() else {
        return Settings::default();
    };
    let Ok(raw) = std::fs::read_to_string(path) else {
        return Settings::default();
    };
    let Ok(value) = serde_json::from_str::<serde_json::Value>(&raw) else {
        return Settings::default();
    };
    value
        .get(SETTINGS_KEY)
        .and_then(|entry| serde_json::from_value::<Settings>(entry.clone()).ok())
        .map(Settings::sanitized)
        .unwrap_or_default()
}

pub fn load<R: Runtime>(app: &AppHandle<R>) -> Settings {
    let Some(path) = store_path() else {
        return load_early();
    };

    match app.store(path) {
        Ok(store) => store
            .get(SETTINGS_KEY)
            .and_then(|entry| serde_json::from_value::<Settings>(entry).ok())
            .map(Settings::sanitized)
            .unwrap_or_else(load_early),
        Err(_) => load_early(),
    }
}

pub fn save<R: Runtime>(app: &AppHandle<R>, settings: &Settings) -> Result<(), String> {
    let Some(path) = store_path() else {
        return Err("config directory is unavailable".into());
    };
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }

    let store = app.store(path).map_err(|error| error.to_string())?;
    let value = serde_json::to_value(settings).map_err(|error| error.to_string())?;
    store.set(SETTINGS_KEY, value);
    store.save().map_err(|error| error.to_string())
}
