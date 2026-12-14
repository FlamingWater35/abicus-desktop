use serde::Serialize;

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
