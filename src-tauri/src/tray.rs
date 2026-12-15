use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, Runtime};

pub const TRAY_ID: &str = "abicus-tray";

/// Tray labels for the resolved UI language (`en` or `fi`).
fn labels(language: &str) -> (&'static str, &'static str, &'static str) {
    if language == "fi" {
        ("Näytä / piilota", "Aina päällimmäisenä", "Lopeta Abicus")
    } else {
        ("Show / Hide", "Always on Top", "Quit Abicus")
    }
}

fn build_menu<R: Runtime>(app: &AppHandle<R>, language: &str) -> tauri::Result<Menu<R>> {
    let (toggle_label, pin_label, quit_label) = labels(language);
    let toggle = MenuItem::with_id(app, "toggle", toggle_label, true, None::<&str>)?;
    let pin = MenuItem::with_id(app, "pin", pin_label, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", quit_label, true, None::<&str>)?;
    Menu::with_items(app, &[&toggle, &pin, &quit])
}

/// System tray: works with the Windows notification area and with
/// StatusNotifierItem / libayatana-appindicator on Linux.
pub fn create<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let menu = build_menu(app, "en")?;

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

/// Rebuilds the menu with labels for the resolved UI language. Called by the
/// shell whenever the language setting or the system locale changes.
pub fn set_language<R: Runtime>(app: &AppHandle<R>, language: &str) -> tauri::Result<()> {
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return Ok(());
    };
    let menu = build_menu(app, language)?;
    tray.set_menu(Some(menu))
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
