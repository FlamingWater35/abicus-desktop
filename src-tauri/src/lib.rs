use std::sync::Mutex;

use tauri::{Manager, RunEvent, WindowEvent};
use tauri_plugin_window_state::StateFlags;

mod commands;
mod platform;
mod settings;
mod shortcuts;
mod tray;

/// Settings cached in memory so window events (close, tray menu) do not have
/// to read the store on every callback.
pub struct AppState {
    pub settings: Mutex<settings::Settings>,
}

pub fn run() {
    // Must happen before the webview (and therefore WebKitGTK) is initialised.
    platform::apply_startup_env();

    let early = settings::load_early();
    let state_flags = if early.remember_bounds {
        StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED
    } else {
        StateFlags::empty()
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(state_flags)
                .build(),
        )
        .plugin(shortcuts::plugin())
        .manage(AppState {
            settings: Mutex::new(early),
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::set_settings,
            commands::platform_info,
            commands::apply_global_shortcut,
            commands::set_safe_rendering,
            commands::request_close,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let current = settings::load(&handle);

            commands::apply_window_settings(&handle, &current);
            shortcuts::apply(&handle, current.global_shortcut.as_deref()).ok();

            if let Err(error) = tray::create(&handle) {
                // A missing tray must never prevent the calculator from starting.
                eprintln!("[abicus-desktop] tray unavailable: {error}");
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let app = window.app_handle();
                let behavior = app
                    .state::<AppState>()
                    .settings
                    .lock()
                    .map(|settings| settings.close_behavior.clone())
                    .unwrap_or_else(|_| "quit".to_string());

                if behavior == "tray" && app.tray_by_id(tray::TRAY_ID).is_some() {
                    api.prevent_close();
                    let _ = window.hide();
                } else {
                    app.exit(0);
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building the Tauri application")
        .run(|_app, event| {
            if let RunEvent::ExitRequested { .. } = event {
                // Windows/close paths already call `exit`; nothing else to flush.
            }
        });
}
