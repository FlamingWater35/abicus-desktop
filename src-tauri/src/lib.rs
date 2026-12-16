use std::sync::Mutex;

use tauri::{Manager, RunEvent, WindowEvent};
use tauri_plugin_window_state::StateFlags;

mod aspect;
#[cfg(target_os = "windows")]
mod aspect_win;
mod commands;
mod platform;
mod settings;
mod shortcuts;
mod tray;
mod updater;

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
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(state_flags)
                .build(),
        )
        .plugin(shortcuts::plugin())
        .manage(AppState {
            settings: Mutex::new(early),
        })
        .manage(aspect::AspectLock::new())
        .manage(updater::UpdaterState::default())
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::set_settings,
            commands::platform_info,
            commands::apply_global_shortcut,
            commands::set_safe_rendering,
            commands::request_close,
            commands::set_window_chrome,
            commands::set_tray_language,
            commands::show_main_window,
            commands::open_release_page,
            updater::check_for_update,
            updater::download_update,
            updater::install_update,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let current = settings::load(&handle);

            commands::apply_window_settings(&handle, &current);
            shortcuts::apply(&handle, current.global_shortcut.as_deref()).ok();

            // The window-state plugin may have restored a size from an older
            // build; put it back on the calculator's ratio before it is shown.
            if let Some(window) = handle.get_webview_window("main") {
                aspect::install(&window);
            }
            aspect::normalize(&handle);
            platform::disable_context_menu(&handle);

            if let Err(error) = tray::create(&handle) {
                // A missing tray must never prevent the calculator from starting.
                eprintln!("[abicus-desktop] tray unavailable: {error}");
            }

            // The window starts hidden (`visible: false`) and the shell shows it
            // after the restored bounds and the first rendered frame are ready.
            // If the webview fails to get that far, reveal it anyway.
            let fallback = handle.clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(4));
                if !commands::window_shown() {
                    commands::reveal_main_window(&fallback);
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::Resized(size) => aspect::on_resized(window.app_handle(), *size),
            WindowEvent::CloseRequested { api, .. } => {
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
            _ => {}
        })
        .build(tauri::generate_context!())
        .expect("error while building the Tauri application")
        .run(|_app, event| {
            if let RunEvent::ExitRequested { .. } = event {
                // Windows/close paths already call `exit`; nothing else to flush.
            }
        });
}
