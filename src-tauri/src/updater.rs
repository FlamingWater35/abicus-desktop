use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::{Update, UpdaterExt};

/// Emit at most one progress event per interval so a fast download does not
/// flood the webview with thousands of IPC messages.
const PROGRESS_INTERVAL: Duration = Duration::from_millis(80);

/// State shared by the update check, download and install commands.
#[derive(Default)]
pub struct UpdaterState {
    pending: Mutex<Option<PendingUpdate>>,
}

struct PendingUpdate {
    update: Update,
    bytes: Option<Vec<u8>>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub current_version: String,
    pub available: bool,
    /// Whether this build can update itself at all. Portable and MSI builds are
    /// not in the release manifest, so they cannot install an update themselves;
    /// they still report a newer release so the UI can link to it.
    pub supported: bool,
    pub version: Option<String>,
    pub notes: Option<String>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct UpdateProgress {
    downloaded: u64,
    total: Option<u64>,
}

fn lock_error() -> String {
    "updater state is unavailable".to_string()
}

/// Manifest key of the package format this platform *could* install if the
/// build itself were updatable. MSI and portable builds use the same platform
/// release, so their version check goes through the NSIS/AppImage entry; they
/// never download or install it.
fn fallback_target() -> Option<String> {
    let base = tauri_plugin_updater::target()?;
    #[cfg(target_os = "windows")]
    return Some(format!("{base}-nsis"));
    #[cfg(target_os = "linux")]
    return Some(format!("{base}-appimage"));
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        let _ = base;
        None
    }
}

/// Checks the release manifest for unsupported builds: the current target is
/// not in it, but the platform's installable format is. Only version and notes
/// are returned, and the pending update stays empty so download/install cannot
/// be reached from the UI.
async fn check_unsupported(
    app: &AppHandle,
    state: &State<'_, UpdaterState>,
    current_version: String,
) -> Result<UpdateInfo, String> {
    if let Ok(mut pending) = state.pending.lock() {
        *pending = None;
    }

    let Some(target) = fallback_target() else {
        return Ok(UpdateInfo {
            current_version,
            available: false,
            supported: false,
            version: None,
            notes: None,
        });
    };

    let update = app
        .updater_builder()
        .target(target)
        .build()
        .map_err(|error| error.to_string())?
        .check()
        .await
        .map_err(|error| error.to_string())?;

    Ok(match update {
        Some(update) => UpdateInfo {
            current_version,
            available: true,
            supported: false,
            version: Some(update.version.clone()),
            notes: update.body.clone(),
        },
        None => UpdateInfo {
            current_version,
            available: false,
            supported: false,
            version: None,
            notes: None,
        },
    })
}

/// Checks the release manifest for a newer version and keeps it for the
/// subsequent download. Network errors are returned so the UI can stay quiet on
/// automatic checks and report them on manual ones.
#[tauri::command]
pub async fn check_for_update(
    app: AppHandle,
    state: State<'_, UpdaterState>,
) -> Result<UpdateInfo, String> {
    let current_version = app.package_info().version.to_string();
    let updater = app.updater().map_err(|error| error.to_string())?;

    let update = match updater.check().await {
        Ok(update) => update,
        Err(tauri_plugin_updater::Error::TargetsNotFound(_))
        | Err(tauri_plugin_updater::Error::TargetNotFound(_)) => {
            return check_unsupported(&app, &state, current_version).await;
        }
        Err(error) => return Err(error.to_string()),
    };

    let mut pending = state.pending.lock().map_err(|_| lock_error())?;
    match update {
        Some(update) => {
            let info = UpdateInfo {
                current_version,
                available: true,
                supported: true,
                version: Some(update.version.clone()),
                notes: update.body.clone(),
            };
            *pending = Some(PendingUpdate {
                update,
                bytes: None,
            });
            Ok(info)
        }
        None => {
            *pending = None;
            Ok(UpdateInfo {
                current_version,
                available: false,
                supported: true,
                version: None,
                notes: None,
            })
        }
    }
}

/// Downloads and verifies the pending update without installing it, emitting
/// `updater:progress` events along the way. Installation waits for the user's
/// confirmation in the settings popover.
#[tauri::command]
pub async fn download_update(app: AppHandle, state: State<'_, UpdaterState>) -> Result<(), String> {
    let update = {
        let pending = state.pending.lock().map_err(|_| lock_error())?;
        pending
            .as_ref()
            .ok_or_else(|| "No update is available; check again.".to_string())?
            .update
            .clone()
    };

    let progress_app = app.clone();
    let mut downloaded: u64 = 0;
    let mut last_emit = Instant::now();

    let bytes = update
        .download(
            |chunk, total| {
                downloaded += chunk as u64;
                if last_emit.elapsed() >= PROGRESS_INTERVAL {
                    last_emit = Instant::now();
                    let _ =
                        progress_app.emit("updater:progress", UpdateProgress { downloaded, total });
                }
            },
            || {},
        )
        .await
        .map_err(|error| error.to_string())?;

    // Always finish at 100%, even when the last throttled chunk was not emitted.
    let _ = app.emit(
        "updater:progress",
        UpdateProgress {
            downloaded: bytes.len() as u64,
            total: Some(bytes.len() as u64),
        },
    );

    let mut pending = state.pending.lock().map_err(|_| lock_error())?;
    pending
        .as_mut()
        .ok_or_else(|| "No update is available; check again.".to_string())?
        .bytes = Some(bytes);
    Ok(())
}

/// Installs the downloaded update and restarts.
///
/// On Windows the updater launches the silent NSIS installer, which relaunches
/// the app, and exits the process; on Linux/macOS the installer replaces the
/// bundle and we relaunch ourselves. Nothing is written to a console: the app
/// is built with the Windows GUI subsystem and the installer runs with `/S`.
#[tauri::command]
pub async fn install_update(_app: AppHandle, state: State<'_, UpdaterState>) -> Result<(), String> {
    let (update, bytes) = {
        let mut pending = state.pending.lock().map_err(|_| lock_error())?;
        let pending = pending
            .as_mut()
            .ok_or_else(|| "No update is ready to install.".to_string())?;
        let bytes = pending
            .bytes
            .take()
            .ok_or_else(|| "The update has not been downloaded yet.".to_string())?;
        (pending.update.clone(), bytes)
    };

    let result = update.install(&bytes).map_err(|error| error.to_string());

    #[cfg(target_os = "windows")]
    {
        // `install` exits the process once the installer has been launched, so
        // reaching this point means it failed. Keep the bytes for a retry.
        if let Err(error) = result {
            if let Ok(mut pending) = state.pending.lock() {
                if let Some(pending) = pending.as_mut() {
                    pending.bytes = Some(bytes);
                }
            }
            return Err(error);
        }
        Ok(())
    }

    #[cfg(not(target_os = "windows"))]
    {
        if let Err(error) = result {
            if let Ok(mut pending) = state.pending.lock() {
                if let Some(pending) = pending.as_mut() {
                    pending.bytes = Some(bytes);
                }
            }
            return Err(error);
        }
        _app.restart()
    }
}
