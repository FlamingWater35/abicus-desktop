use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::{AppHandle, LogicalSize, Manager, PhysicalSize};

/// Natural size of the upstream Abicus box; must match `BASE_SIZE` in
/// `src/lib/constants.ts`.
const BASE_WIDTH: f64 = 416.0;
const BASE_HEIGHT: f64 = 616.0;

/// The calculator always keeps this shape. The window is held to the same one,
/// so the keys reach the window edges at every size.
const ASPECT: f64 = BASE_WIDTH / BASE_HEIGHT;

/// Minimum client width, mirroring `minWidth` in `tauri.conf.json`.
const MIN_WIDTH: f64 = 280.0;

/// Header height used until the webview reports the real value. Matches
/// `TITLEBAR_HEIGHT` in `src/lib/constants.ts`.
const DEFAULT_CHROME: f64 = 32.0;

/// Window label shared with `tauri.conf.json` and `WINDOW_LABEL` in the shell.
const MAIN_WINDOW: &str = "main";

/// Correction smaller than this is left alone: it would only cause sub-pixel
/// churn on every window event.
const EPSILON: f64 = 0.75;

/// Keeps the window on the calculator's aspect ratio while it is being resized.
///
/// This runs on every native resize event rather than on a settled timer, so the
/// window never has to jump afterwards: the width/height pair the window manager
/// hands us is corrected immediately, and the calculator (which fills the stage)
/// therefore scales in step with the drag.
pub struct AspectLock {
    inner: Mutex<Inner>,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Axis {
    Width,
    Height,
}

/// A resize gesture is a burst of events; a gap longer than this starts a new one.
const GESTURE_GAP: Duration = Duration::from_millis(180);

struct Inner {
    /// Height of the shell header in logical pixels (32 custom, 28 native).
    chrome: f64,
    /// Last client size considered stable, in logical pixels.
    last: Option<(f64, f64)>,
    /// Physical size we just requested; the matching event is our own echo.
    expected: Option<(u32, u32)>,
    /// Axis that drives the current gesture; kept stable so the window does not
    /// wobble between "width leads" and "height leads" on consecutive events.
    leader: Option<Axis>,
    /// When the last resize event arrived.
    last_event: Option<Instant>,
}

impl AspectLock {
    pub fn new() -> Self {
        Self {
            inner: Mutex::new(Inner {
                chrome: DEFAULT_CHROME,
                last: None,
                expected: None,
                leader: None,
                last_event: None,
            }),
        }
    }
}

impl Default for AspectLock {
    fn default() -> Self {
        Self::new()
    }
}

/// Installs the platform-specific resize hooks (Windows intercepts WM_SIZING,
/// everything else relies on the correction below).
pub fn install(window: &tauri::WebviewWindow) {
    #[cfg(target_os = "windows")]
    crate::aspect_win::install(window);

    #[cfg(not(target_os = "windows"))]
    let _ = window;
}

/// Called by the webview with the measured height of its header. The header is
/// the only fixed chrome above the calculator, so the ratio needs it.
pub fn set_chrome(app: &AppHandle, chrome: f64) {
    #[cfg(target_os = "windows")]
    crate::aspect_win::set_chrome(chrome);
    if !(8.0..=80.0).contains(&chrome) {
        return;
    }

    let state = app.state::<AspectLock>();
    let changed = match state.inner.lock() {
        Ok(mut inner) => {
            if (inner.chrome - chrome).abs() < 0.01 {
                false
            } else {
                inner.chrome = chrome;
                inner.last = None;
                true
            }
        }
        Err(_) => false,
    };

    if changed {
        normalize(app);
    }
}

/// Forces a correction of the current size (startup, after the webview reported
/// its header, after the window manager restored a stale size).
pub fn normalize(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        return;
    };
    if let Ok(size) = window.inner_size() {
        on_resized(app, size);
    }
}

/// Window-event entry point. Cheap when the window is already on ratio.
pub fn on_resized(app: &AppHandle, size: PhysicalSize<u32>) {
    // On Windows the sizing hook in `aspect_win` already rewrites the rectangle
    // before it is applied. Correcting here as well would resize the window a
    // second time for every mouse move, which the user sees as a stutter.
    #[cfg(target_os = "windows")]
    if crate::aspect_win::dragging() {
        return;
    }

    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        return;
    };

    let scale = window.scale_factor().unwrap_or(1.0);
    if !scale.is_finite() || scale <= 0.0 {
        return;
    }

    let width = size.width as f64 / scale;
    let height = size.height as f64 / scale;
    if width < 1.0 || height < 1.0 {
        return;
    }

    // Maximised and fullscreen windows belong to the window manager; a tiled or
    // snapped window must not be re-shaped behind the user's back.
    let transient = window.is_maximized().unwrap_or(false)
        || window.is_fullscreen().unwrap_or(false)
        || window.is_minimized().unwrap_or(false);

    let request = {
        let state = app.state::<AspectLock>();
        let Ok(mut inner) = state.inner.lock() else {
            return;
        };

        // Our own `set_size` coming back: accept it as the stable size.
        if let Some(echo) = inner.expected.take() {
            if echo == (size.width, size.height) {
                inner.last = Some((width, height));
                return;
            }
            // The window manager altered our request; measure against reality
            // instead of the target we hoped for.
            inner.last = Some((width, height));
        }

        if transient {
            return;
        }

        let chrome = inner.chrome;
        let content_height = height - chrome;
        if content_height < 40.0 {
            return;
        }

        // The axis that moved most drives the correction: dragging the bottom
        // edge changes the height, dragging the right edge changes the width, a
        // corner changes both and the larger delta wins. The choice is sticky for
        // the duration of one gesture, otherwise a corner drag would flip between
        // the two on every event and the window would shake.
        let now = Instant::now();
        let new_gesture = inner
            .last_event
            .map(|at| now.duration_since(at) > GESTURE_GAP)
            .unwrap_or(true);
        inner.last_event = Some(now);

        let leader = match (inner.leader, new_gesture) {
            (Some(axis), false) => axis,
            _ => {
                let axis = match inner.last {
                    Some((last_width, last_height)) => {
                        if (width - last_width).abs() >= (height - last_height).abs() {
                            Axis::Width
                        } else {
                            Axis::Height
                        }
                    }
                    // Nothing to compare with (first event, restore, preset):
                    // the shell expresses sizes as widths, so the width leads.
                    None => Axis::Width,
                };
                inner.leader = Some(axis);
                axis
            }
        };

        let width_leads = leader == Axis::Width;

        let (mut target_width, mut target_height) = if width_leads {
            (width, width / ASPECT + chrome)
        } else {
            (content_height * ASPECT, height)
        };

        if target_width < MIN_WIDTH {
            target_width = MIN_WIDTH;
            target_height = MIN_WIDTH / ASPECT + chrome;
        }

        if (target_width - width).abs() < EPSILON && (target_height - height).abs() < EPSILON {
            inner.last = Some((width, height));
            return;
        }

        let target = LogicalSize::new(target_width, target_height);
        let physical: PhysicalSize<u32> = target.to_physical(scale);
        inner.expected = Some((physical.width, physical.height));
        inner.last = Some((target_width, target_height));
        target
    };

    let _ = window.set_size(request);
}
