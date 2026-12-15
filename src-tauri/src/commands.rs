use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Emitter, Manager, State};

use crate::platform::{self, PlatformInfo};
use crate::settings::{self, Settings};
use crate::{shortcuts, AppState};

/// Public releases page used by builds that cannot install updates themselves.
const RELEASES_URL: &str = "https://github.com/FlamingWater35/abicus-desktop/releases/latest";

/// Set once the shell (or the startup fallback) has revealed the window.
static WINDOW_SHOWN: AtomicBool = AtomicBool::new(false);

/// Reveals the main window after the webview has painted its first frame.
///
/// The window is created hidden so the centered, still-empty window does not
/// flash before the window-state plugin moves it to its restored position.
pub fn reveal_main_window(app: &AppHandle) {
    WINDOW_SHOWN.store(true, Ordering::SeqCst);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

pub fn window_shown() -> bool {
    WINDOW_SHOWN.load(Ordering::SeqCst)
}

#[tauri::command]
pub fn get_settings(app: AppHandle) -> Settings {
    settings::load(&app)
}

/// Persists the settings and applies the ones that touch the native window.
#[tauri::command]
pub fn set_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    settings: Settings,
) -> Result<Settings, String> {
    let next = settings.sanitized();
    let previous = state
        .settings
        .lock()
        .map(|current| current.clone())
        .map_err(|_| "settings lock poisoned".to_string())?;

    settings::save(&app, &next)?;

    if let Ok(mut current) = state.settings.lock() {
        *current = next.clone();
    }

    apply_window_settings(&app, &next);

    if previous.global_shortcut != next.global_shortcut {
        // Best effort: an invalid accelerator must not reject the whole save.
        if let Err(error) = shortcuts::apply(&app, next.global_shortcut.as_deref()) {
            eprintln!("[abicus-desktop] global shortcut not applied: {error}");
        }
    }

    let _ = app.emit("settings:changed", &next);
    Ok(next)
}

/// Applies window-level flags from the given settings.
pub fn apply_window_settings(app: &AppHandle, settings: &Settings) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_always_on_top(settings.always_on_top);

        if !cfg!(target_os = "linux") || !platform::is_wayland() {
            // GTK on Wayland cannot re-decorate a mapped window; the setting is
            // applied anyway on X11 and Windows.
            let _ = window.set_decorations(settings.native_titlebar);
        }
    }
}

#[tauri::command]
pub fn platform_info() -> PlatformInfo {
    platform::info()
}

#[tauri::command]
pub fn apply_global_shortcut(app: AppHandle, accelerator: Option<String>) -> Result<(), String> {
    shortcuts::apply(&app, accelerator.as_deref())
}

/// Writes or removes the safe-rendering flag. Returns `true` when a restart is
/// required for the change to take effect.
#[tauri::command]
pub fn set_safe_rendering(enabled: bool) -> Result<bool, String> {
    settings::set_safe_rendering(enabled)?;
    Ok(true)
}

/// Single entry point for the custom close button so the configured close
/// behaviour (quit / minimise to tray) is honoured in one place.
#[tauri::command]
pub fn request_close(app: AppHandle, state: State<'_, AppState>) {
    let behavior = state
        .settings
        .lock()
        .map(|settings| settings.close_behavior.clone())
        .unwrap_or_else(|_| "quit".to_string());

    if behavior == "tray" {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.hide();
        }
    } else {
        app.exit(0);
    }
}

/// Reports the height of the shell header (32px custom, 28px with the OS frame)
/// so the native aspect lock can size the window around the calculator rather
/// than around the whole client area.
#[tauri::command]
pub fn set_window_chrome(app: AppHandle, height: f64) {
    crate::aspect::set_chrome(&app, height);
}

/// Relabels the native tray menu to match the shell's resolved language.
#[tauri::command]
pub fn set_tray_language(app: AppHandle, language: String) -> Result<(), String> {
    crate::tray::set_language(&app, &language).map_err(|error| error.to_string())
}

/// Called by the shell once persisted settings are loaded and the first layout
/// has been applied, so the window becomes visible already sized and themed.
#[tauri::command]
pub fn show_main_window(app: AppHandle) {
    reveal_main_window(&app);
}

/// Opens the latest release page in the default browser. Used by builds that
/// cannot self-update (MSI, portable) when a newer version exists.
#[tauri::command]
pub fn open_release_page() -> Result<(), String> {
    platform::open_url(RELEASES_URL)
}
