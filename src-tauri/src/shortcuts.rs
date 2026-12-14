use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

/// Global summon shortcut. Wayland only honours this through the XDG
/// GlobalShortcuts portal; failures are reported to the UI instead of panicking.
pub fn plugin<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                toggle_main_window(app);
            }
        })
        .build()
}

/// Replaces the registered accelerator with `accelerator`.
pub fn apply<R: tauri::Runtime>(
    app: &AppHandle<R>,
    accelerator: Option<&str>,
) -> Result<(), String> {
    let manager = app.global_shortcut();
    manager
        .unregister_all()
        .map_err(|error| error.to_string())?;

    let Some(accelerator) = accelerator.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(());
    };

    manager
        .register(accelerator)
        .map_err(|error| error.to_string())
}

pub fn toggle_main_window<R: tauri::Runtime>(app: &AppHandle<R>) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    let visible = window.is_visible().unwrap_or(false);
    let focused = window.is_focused().unwrap_or(false);

    if visible && focused {
        let _ = window.hide();
    } else {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}
