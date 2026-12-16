use serde::Serialize;
use tauri::Manager;

/// Removes the webview's built-in right-click menu. The calculator has no
/// browser chrome and no use for "Reload", "Save as" or "Print".
pub fn disable_context_menu(app: &tauri::AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    #[cfg(target_os = "windows")]
    {
        let _ = window.with_webview(|webview| {
            let controller = webview.controller();
            let result = unsafe {
                controller
                    .CoreWebView2()
                    .and_then(|core| core.Settings())
                    .and_then(|settings| settings.SetAreDefaultContextMenusEnabled(false))
            };
            if let Err(error) = result {
                eprintln!(
                    "[abicus-desktop] webview context menu could not be disabled: {error}"
                );
            }
        });
    }

    #[cfg(target_os = "linux")]
    {
        use webkit2gtk::WebViewExt;
        let _ = window.with_webview(|webview| {
            webview.inner().connect_context_menu(|_, _, _, _| true);
        });
    }

    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        let _ = window;
    }
}

/// Host capabilities reported to the shell so the UI can explain itself
/// instead of silently doing nothing (Wayland, missing tray, ...).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformInfo {
    pub os: String,
    pub session_type: String,
    pub is_wayland: bool,
    pub supports_always_on_top: bool,
    pub supports_tray: bool,
    pub safe_rendering_active: bool,
    pub notes: Vec<String>,
}

pub fn session_type() -> String {
    std::env::var("XDG_SESSION_TYPE")
        .map(|value| value.to_lowercase())
        .unwrap_or_else(|_| "unknown".to_string())
}

pub fn is_wayland() -> bool {
    cfg!(target_os = "linux")
        && (std::env::var_os("WAYLAND_DISPLAY").is_some() || session_type() == "wayland")
}

/// Opens a URL in the user's default browser. The URL is always a constant
/// owned by this app; never pass webview-provided text through here.
pub fn open_url(url: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::ffi::OsStrExt;

        #[link(name = "shell32")]
        extern "system" {
            fn ShellExecuteW(
                hwnd: isize,
                operation: *const u16,
                file: *const u16,
                parameters: *const u16,
                directory: *const u16,
                show_cmd: i32,
            ) -> isize;
        }

        let wide = |text: &str| -> Vec<u16> {
            std::ffi::OsStr::new(text)
                .encode_wide()
                .chain(std::iter::once(0))
                .collect()
        };
        let operation = wide("open");
        let file = wide(url);
        let result = unsafe {
            ShellExecuteW(
                0,
                operation.as_ptr(),
                file.as_ptr(),
                std::ptr::null(),
                std::ptr::null(),
                1,
            )
        };
        if result > 32 {
            Ok(())
        } else {
            Err("the browser could not be started".to_string())
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        let opener = if cfg!(target_os = "macos") {
            "open"
        } else {
            "xdg-open"
        };
        std::process::Command::new(opener)
            .arg(url)
            .spawn()
            .map(|_| ())
            .map_err(|error| error.to_string())
    }
}

pub fn info() -> PlatformInfo {
    let os = std::env::consts::OS.to_string();
    let session_type = session_type();
    let is_wayland = is_wayland();
    let safe_rendering_active = crate::settings::safe_rendering_enabled()
        || std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_some();

    let mut notes = Vec::new();

    if is_wayland {
        notes.push(
            "Wayland: always-on-top and global shortcuts depend on the compositor; \
             enable the native titlebar if edge resizing misbehaves."
                .to_string(),
        );
    }
    if cfg!(target_os = "linux") {
        notes.push(
            "Linux: a tray needs libayatana-appindicator (StatusNotifierItem); without it \
             the close button should stay on \"Quit\"."
                .to_string(),
        );
    }
    if safe_rendering_active {
        notes.push("WebKitGTK DMABUF renderer is disabled (safe rendering mode).".to_string());
    }

    PlatformInfo {
        os,
        session_type,
        is_wayland,
        // GTK cannot reliably raise an undecorated X11/Wayland window above others.
        supports_always_on_top: !is_wayland,
        supports_tray: true,
        safe_rendering_active,
        notes,
    }
}

/// Environment guards that must be set before WebKitGTK starts.
pub fn apply_startup_env() {
    #[cfg(target_os = "linux")]
    {
        if crate::settings::safe_rendering_enabled() {
            // NVIDIA + Wayland resize flicker / crashes in WebKitGTK 2.4x.
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
            eprintln!("[abicus-desktop] safe rendering mode: DMABUF renderer disabled");
        }

        // WebKitGTK silently ignores `WEBKIT_DISABLE_COMPOSITING_MODE` for some
        // drivers; keep the guard narrow and documented rather than guessing.
        if std::env::var_os("ABICUS_DESKTOP_FORCE_X11").is_some() {
            std::env::set_var("GDK_BACKEND", "x11");
        }
    }
}
