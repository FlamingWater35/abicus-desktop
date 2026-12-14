use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, Runtime};

pub const TRAY_ID: &str = "abicus-tray";

/// System tray: works with the Windows notification area and with
/// StatusNotifierItem / libayatana-appindicator on Linux.
pub fn create<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let toggle = MenuItem::with_id(app, "toggle", "Show / Hide", true, None::<&str>)?;
    let pin = MenuItem::with_id(app, "pin", "Always on Top", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Abicus", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&toggle, &pin, &quit])?;

    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip("Abicus")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| {
            let id = event.id();
            if id == "toggle" {
                super::shortcuts::toggle_main_window(app);
            } else if id == "pin" {
                toggle_always_on_top(app);
            } else if id == "quit" {
                app.exit(0);
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                super::shortcuts::toggle_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder.build(app)?;
    Ok(())
}

fn toggle_always_on_top<R: Runtime>(app: &AppHandle<R>) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let next = !window.is_always_on_top().unwrap_or(false);
    let _ = window.set_always_on_top(next);

    // Keep the persisted setting in step with the tray shortcut.
    if let Ok(mut settings) = app.state::<crate::AppState>().settings.lock() {
        settings.always_on_top = next;
        let snapshot = settings.clone();
        drop(settings);
        let _ = crate::settings::save(app, &snapshot);
        let _ = app.emit("settings:changed", &snapshot);
    }
}
