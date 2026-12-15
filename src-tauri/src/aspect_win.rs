//! Windows half of the aspect lock: `WM_SIZING` interception.
//!
//! Tao has no aspect-ratio support on Windows, and correcting the size *after*
//! the window manager resized it means the compositor can paint one frame of the
//! wrong shape - visible as a strip that appears and disappears while dragging.
//! So the window procedure is subclassed and the proposed rectangle is corrected
//! *before* Windows applies it: every mouse move produces exactly one size, and
//! the calculator scales in lockstep with the drag.
//!
//! Only the sizing loop is touched: `WM_ENTERSIZEMOVE` starts a gesture,
//! `WM_SIZING` carries the proposals, `WM_EXITSIZEMOVE` ends it. Outside a
//! gesture (snap, restore, presets) the correction in `aspect.rs` handles it.

use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU8, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::WebviewWindow;

/// Must match `BASE_SIZE` in `src/lib/constants.ts`.
const ASPECT: f64 = 416.0 / 616.0;
/// Must match `minWidth` in `tauri.conf.json`.
const MIN_WIDTH: i32 = 280;

const WM_SIZING: u32 = 0x0214;
const WM_ENTERSIZEMOVE: u32 = 0x0231;
const WM_EXITSIZEMOVE: u32 = 0x0232;
const WM_SIZE: u32 = 0x0005;
const WM_TIMER: u32 = 0x0113;
const WM_NCDESTROY: u32 = 0x0082;

/// Timer used to deliver a coalesced `WM_SIZE` to tao/wry.
const SIZE_TIMER_ID: usize = 0x4142_4354; // "ABCT"

/// `GetDeviceCaps` index for the monitor refresh rate.
const VREFRESH: i32 = 116;

const WMSZ_LEFT: u32 = 1;
const WMSZ_RIGHT: u32 = 2;
const WMSZ_TOP: u32 = 3;
const WMSZ_TOPLEFT: u32 = 4;
const WMSZ_TOPRIGHT: u32 = 5;
const WMSZ_BOTTOM: u32 = 6;
const WMSZ_BOTTOMLEFT: u32 = 7;

const SUBCLASS_ID: usize = 0x4142_4353; // "ABCS"

#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Eq)]
struct Rect {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

type Hwnd = isize;
type SubclassProc = unsafe extern "system" fn(Hwnd, u32, usize, isize, usize, usize) -> isize;

/// Pending resize forwarded no more often than the display can paint.
///
/// Mouse input arrives at up to 1000 Hz, and every `WM_SIZE` makes wry resize
/// the WebView2 controller and post a window move for the webview. A low-end
/// machine (or a 60 Hz panel) cannot keep up with that flood: the webview falls
/// behind the window edge and the content visibly stutters. Coalescing the
/// messages to one per display refresh keeps the webview in step with frames
/// instead of with mouse reports; the final size is always flushed.
struct PendingSize {
    wparam: usize,
    lparam: isize,
    deferred: bool,
    timer_armed: bool,
    last_forward: Option<Instant>,
}

static PENDING_SIZE: Mutex<PendingSize> = Mutex::new(PendingSize {
    wparam: 0,
    lparam: 0,
    deferred: false,
    timer_armed: false,
    last_forward: None,
});

/// Milliseconds between webview bounds updates, derived from the display.
static SIZE_INTERVAL_MS: AtomicU32 = AtomicU32::new(8);

#[link(name = "comctl32")]
extern "system" {
    fn SetWindowSubclass(hwnd: Hwnd, proc: SubclassProc, id: usize, data: usize) -> i32;
    fn DefSubclassProc(hwnd: Hwnd, msg: u32, wparam: usize, lparam: isize) -> isize;
}

#[link(name = "user32")]
extern "system" {
    fn GetClientRect(hwnd: Hwnd, rect: *mut Rect) -> i32;
    fn GetWindowRect(hwnd: Hwnd, rect: *mut Rect) -> i32;
    fn GetDpiForWindow(hwnd: Hwnd) -> u32;
    fn SetTimer(hwnd: Hwnd, id: usize, elapse_ms: u32, proc: usize) -> usize;
    fn KillTimer(hwnd: Hwnd, id: usize) -> i32;
}

#[link(name = "gdi32")]
extern "system" {
    fn GetDC(hwnd: Hwnd) -> isize;
    fn ReleaseDC(hwnd: Hwnd, hdc: isize) -> i32;
    fn GetDeviceCaps(hdc: isize, index: i32) -> i32;
}

/// Shell header height in tenths of a logical pixel (32.0 is the default).
/// Kept in an atomic because the window procedure cannot touch Tauri state.
static CHROME_TENTHS: AtomicU32 = AtomicU32::new(320);

/// True between `WM_ENTERSIZEMOVE` and `WM_EXITSIZEMOVE`.
static DRAGGING: AtomicBool = AtomicBool::new(false);

/// Axis leading the current gesture: 0 = undecided, 1 = width, 2 = height.
/// Decided once per gesture so the window cannot flip between the two.
static LEADER: AtomicU8 = AtomicU8::new(0);

/// Frame deltas (window minus client), measured when the gesture starts.
static FRAME: Mutex<(i32, i32)> = Mutex::new((0, 0));

/// Client size at the previous sizing step, used to pick the leading axis.
static LAST_CLIENT: Mutex<(i32, i32)> = Mutex::new((0, 0));

/// When the last `WM_SIZING` proposal arrived. The sizing loop is also detected
/// this way, because it keeps running even if a message is filtered out.
static LAST_SIZING: Mutex<Option<Instant>> = Mutex::new(None);

/// How long after the last proposal the gesture counts as finished.
const GESTURE_LINGER: Duration = Duration::from_millis(300);

/// Height of the shell header, reported by the webview.
pub fn set_chrome(chrome: f64) {
    CHROME_TENTHS.store((chrome * 10.0).round().max(0.0) as u32, Ordering::Relaxed);
}

/// Whether the user is currently dragging an edge or corner. `aspect.rs` must
/// stay out of the way while this is true: correcting the size here as well
/// would resize the window a second time per mouse move.
pub fn dragging() -> bool {
    if DRAGGING.load(Ordering::Relaxed) {
        return true;
    }

    LAST_SIZING
        .lock()
        .map(|last| {
            last.map(|at| at.elapsed() < GESTURE_LINGER)
                .unwrap_or(false)
        })
        .unwrap_or(false)
}

/// Installs the sizing hook on the window's native handle.
pub fn install(window: &WebviewWindow) {
    let Ok(hwnd) = window.hwnd() else {
        return;
    };
    update_interval(hwnd.0 as Hwnd);
    unsafe {
        SetWindowSubclass(hwnd.0 as Hwnd, sizing_proc, SUBCLASS_ID, 0);
    }
}

/// Reads the current display's refresh rate and arms the coalescing interval.
/// Falls back to ~125 Hz when the driver does not report a usable value.
fn update_interval(hwnd: Hwnd) {
    let hdc = unsafe { GetDC(hwnd) };
    if hdc == 0 {
        return;
    }
    let hz = unsafe { GetDeviceCaps(hdc, VREFRESH) };
    unsafe {
        ReleaseDC(hwnd, hdc);
    }
    if (24..=480).contains(&hz) {
        SIZE_INTERVAL_MS.store((1000 / hz as u32).clamp(3, 42), Ordering::Relaxed);
    }
}

/// Forwards a deferred `WM_SIZE` through the rest of the window-proc chain.
unsafe fn forward_size(hwnd: Hwnd, wparam: usize, lparam: isize) -> isize {
    DefSubclassProc(hwnd, WM_SIZE, wparam, lparam)
}

/// Called for the window's own messages; everything that is not part of a
/// sizing gesture is forwarded untouched so tao keeps working.
unsafe extern "system" fn sizing_proc(
    hwnd: Hwnd,
    msg: u32,
    wparam: usize,
    lparam: isize,
    _id: usize,
    _data: usize,
) -> isize {
    match msg {
        WM_ENTERSIZEMOVE => {
            DRAGGING.store(true, Ordering::Relaxed);
            LEADER.store(0, Ordering::Relaxed);
            update_interval(hwnd);
            measure(hwnd);
            DefSubclassProc(hwnd, msg, wparam, lparam)
        }
        WM_EXITSIZEMOVE => {
            DRAGGING.store(false, Ordering::Relaxed);
            LEADER.store(0, Ordering::Relaxed);
            // Deliver the last size before the gesture ends, so the webview
            // never stays one step behind the window edge.
            let pending = PENDING_SIZE.lock().ok().and_then(|mut state| {
                if state.deferred {
                    state.deferred = false;
                    state.timer_armed = false;
                    state.last_forward = Some(Instant::now());
                    Some((state.wparam, state.lparam))
                } else {
                    None
                }
            });
            if let Some((pending_wparam, pending_lparam)) = pending {
                unsafe {
                    KillTimer(hwnd, SIZE_TIMER_ID);
                }
                forward_size(hwnd, pending_wparam, pending_lparam);
            }
            DefSubclassProc(hwnd, msg, wparam, lparam)
        }
        WM_SIZE => {
            // Maximise / minimise are state transitions, not drag resizes:
            // forward them immediately and drop any coalesced size, so a stale
            // timer cannot replay the old rectangle afterwards.
            if wparam != 0 {
                if let Ok(mut state) = PENDING_SIZE.lock() {
                    state.deferred = false;
                    state.last_forward = Some(Instant::now());
                    let had_timer = std::mem::replace(&mut state.timer_armed, false);
                    drop(state);
                    if had_timer {
                        unsafe {
                            KillTimer(hwnd, SIZE_TIMER_ID);
                        }
                    }
                }
                return DefSubclassProc(hwnd, msg, wparam, lparam);
            }

            let now = Instant::now();
            let interval = Duration::from_millis(SIZE_INTERVAL_MS.load(Ordering::Relaxed) as u64);
            let mut state = match PENDING_SIZE.lock() {
                Ok(state) => state,
                Err(_) => return DefSubclassProc(hwnd, msg, wparam, lparam),
            };
            let due = state
                .last_forward
                .map(|last| now.duration_since(last) >= interval)
                .unwrap_or(true);
            if due {
                let had_timer = state.timer_armed;
                state.timer_armed = false;
                state.deferred = false;
                state.last_forward = Some(now);
                drop(state);
                if had_timer {
                    unsafe {
                        KillTimer(hwnd, SIZE_TIMER_ID);
                    }
                }
                return DefSubclassProc(hwnd, msg, wparam, lparam);
            }

            state.wparam = wparam;
            state.lparam = lparam;
            state.deferred = true;
            if !state.timer_armed {
                let elapsed = state
                    .last_forward
                    .map(|last| now.duration_since(last))
                    .unwrap_or(interval);
                let wait_ms = interval.saturating_sub(elapsed).as_millis().clamp(1, 1000) as u32;
                unsafe {
                    SetTimer(hwnd, SIZE_TIMER_ID, wait_ms, 0);
                }
                state.timer_armed = true;
            }
            drop(state);
            0
        }
        WM_TIMER if wparam == SIZE_TIMER_ID => {
            unsafe {
                KillTimer(hwnd, SIZE_TIMER_ID);
            }
            let pending = PENDING_SIZE.lock().ok().and_then(|mut state| {
                state.timer_armed = false;
                if state.deferred {
                    state.deferred = false;
                    state.last_forward = Some(Instant::now());
                    Some((state.wparam, state.lparam))
                } else {
                    None
                }
            });
            match pending {
                Some((pending_wparam, pending_lparam)) => {
                    forward_size(hwnd, pending_wparam, pending_lparam)
                }
                None => 0,
            }
        }
        WM_NCDESTROY => {
            unsafe {
                KillTimer(hwnd, SIZE_TIMER_ID);
            }
            if let Ok(mut state) = PENDING_SIZE.lock() {
                state.deferred = false;
                state.timer_armed = false;
            }
            DefSubclassProc(hwnd, msg, wparam, lparam)
        }
        WM_SIZING if lparam != 0 => {
            if let Ok(mut last) = LAST_SIZING.lock() {
                *last = Some(Instant::now());
            }
            let rect = &mut *(lparam as *mut Rect);
            if constrain(hwnd, wparam as u32, rect) {
                return 1; // TRUE: the window manager uses the corrected rectangle
            }
            DefSubclassProc(hwnd, msg, wparam, lparam)
        }
        _ => DefSubclassProc(hwnd, msg, wparam, lparam),
    }
}

/// Caches the frame deltas and the starting client size for a new gesture.
unsafe fn measure(hwnd: Hwnd) {
    let mut window_rect = Rect::default();
    let mut client_rect = Rect::default();
    if GetWindowRect(hwnd, &mut window_rect) == 0 || GetClientRect(hwnd, &mut client_rect) == 0 {
        return;
    }

    let frame_width =
        (window_rect.right - window_rect.left) - (client_rect.right - client_rect.left);
    let frame_height =
        (window_rect.bottom - window_rect.top) - (client_rect.bottom - client_rect.top);

    if let Ok(mut frame) = FRAME.lock() {
        *frame = (frame_width, frame_height);
    }
    if let Ok(mut last) = LAST_CLIENT.lock() {
        *last = (
            client_rect.right - client_rect.left,
            client_rect.bottom - client_rect.top,
        );
    }
}

/// Rewrites `rect` (a proposed window rectangle) so the client area keeps the
/// calculator's shape. Returns whether the rectangle changed.
unsafe fn constrain(hwnd: Hwnd, edge: u32, rect: &mut Rect) -> bool {
    let original = *rect;
    let (frame_width, frame_height) = FRAME.lock().map(|frame| *frame).unwrap_or((0, 0));
    // `GetClientRect`/`GetWindowRect` are physical pixels; the header height and
    // the minimum width are logical, so scale them by the window's DPI.
    let dpi = GetDpiForWindow(hwnd);
    let dpi_scale = if dpi == 0 { 1.0 } else { dpi as f64 / 96.0 };

    let client_width = (rect.right - rect.left - frame_width).max(1);
    let client_height = (rect.bottom - rect.top - frame_height).max(1);
    let chrome = CHROME_TENTHS.load(Ordering::Relaxed) as f64 / 10.0 * dpi_scale;

    let width_leads = match LEADER.load(Ordering::Relaxed) {
        1 => true,
        2 => false,
        _ => {
            let leads = if matches!(edge, WMSZ_LEFT | WMSZ_RIGHT) {
                true
            } else if matches!(edge, WMSZ_TOP | WMSZ_BOTTOM) {
                false
            } else {
                // A corner moves both edges; the axis that moved more is the one
                // the pointer is following.
                let (last_width, last_height) =
                    LAST_CLIENT.lock().map(|last| *last).unwrap_or((0, 0));
                (client_width - last_width).abs() >= (client_height - last_height).abs()
            };
            LEADER.store(if leads { 1 } else { 2 }, Ordering::Relaxed);
            leads
        }
    };

    let (target_width, target_height) = if width_leads {
        (client_width as f64, client_width as f64 / ASPECT + chrome)
    } else {
        (
            (client_height as f64 - chrome) * ASPECT,
            client_height as f64,
        )
    };

    let min_width = MIN_WIDTH as f64 * dpi_scale;
    let (target_width, target_height) = if target_width < min_width {
        (min_width, min_width / ASPECT + chrome)
    } else {
        (target_width, target_height)
    };
    let target_width = target_width.round() as i32;
    let target_height = target_height.round() as i32;

    if target_height < 40 || target_width < 40 {
        return false;
    }

    let outer_width = target_width + frame_width;
    let outer_height = target_height + frame_height;

    // Height: move the edge the user is dragging, otherwise grow downwards.
    if matches!(edge, WMSZ_TOP | WMSZ_TOPLEFT | WMSZ_TOPRIGHT) {
        rect.top = rect.bottom - outer_height;
    } else {
        rect.bottom = rect.top + outer_height;
    }

    // Width: move the edge the user is dragging, otherwise grow to the right.
    if matches!(edge, WMSZ_LEFT | WMSZ_TOPLEFT | WMSZ_BOTTOMLEFT) {
        rect.left = rect.right - outer_width;
    } else {
        rect.right = rect.left + outer_width;
    }

    if let Ok(mut last) = LAST_CLIENT.lock() {
        *last = (target_width, target_height);
    }

    *rect != original
}
