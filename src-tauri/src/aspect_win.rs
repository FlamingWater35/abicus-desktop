//! Windows half of the aspect lock: `WM_SIZING` interception.
//!
//! Tao has no aspect-ratio support on Windows, and correcting the size *after*
//! the window manager resized it means the compositor can paint one frame of the
//! wrong shape â€” visible as a strip that appears and disappears while dragging.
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

const WMSZ_LEFT: u32 = 1;
const WMSZ_RIGHT: u32 = 2;
const WMSZ_TOP: u32 = 3;
const WMSZ_TOPLEFT: u32 = 4;
const WMSZ_TOPRIGHT: u32 = 5;
const WMSZ_BOTTOM: u32 = 6;
const WMSZ_BOTTOMLEFT: u32 = 7;

/// `GetWindowRect` includes the invisible border a resizable window keeps even
/// when it is undecorated (16 x 9 px at 100% on Windows 11).
const MIN_CHANGE: i32 = 2;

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

#[link(name = "comctl32")]
extern "system" {
    fn SetWindowSubclass(hwnd: Hwnd, proc: SubclassProc, id: usize, data: usize) -> i32;
    fn DefSubclassProc(hwnd: Hwnd, msg: u32, wparam: usize, lparam: isize) -> isize;
}

#[link(name = "user32")]
extern "system" {
    fn GetClientRect(hwnd: Hwnd, rect: *mut Rect) -> i32;
    fn GetWindowRect(hwnd: Hwnd, rect: *mut Rect) -> i32;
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
    unsafe {
        SetWindowSubclass(hwnd.0 as Hwnd, sizing_proc, SUBCLASS_ID, 0);
    }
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
            measure(hwnd);
            DefSubclassProc(hwnd, msg, wparam, lparam)
        }
        WM_EXITSIZEMOVE => {
            DRAGGING.store(false, Ordering::Relaxed);
            LEADER.store(0, Ordering::Relaxed);
            DefSubclassProc(hwnd, msg, wparam, lparam)
        }
        WM_SIZING if lparam != 0 => {
            if let Ok(mut last) = LAST_SIZING.lock() {
                *last = Some(Instant::now());
            }
            let rect = &mut *(lparam as *mut Rect);
            if constrain(wparam as u32, rect) {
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
unsafe fn constrain(edge: u32, rect: &mut Rect) -> bool {
    let original = *rect;
    let (frame_width, frame_height) = FRAME.lock().map(|frame| *frame).unwrap_or((0, 0));

    let client_width = (rect.right - rect.left - frame_width).max(1);
    let client_height = (rect.bottom - rect.top - frame_height).max(1);
    let chrome = CHROME_TENTHS.load(Ordering::Relaxed) as f64 / 10.0;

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

    let (target_width, mut target_height) = if width_leads {
        (
            client_width,
            (client_width as f64 / ASPECT + chrome).round() as i32,
        )
    } else {
        (
            ((client_height as f64 - chrome) * ASPECT).round() as i32,
            client_height,
        )
    };

    let target_width = if target_width < MIN_WIDTH {
        target_height = (MIN_WIDTH as f64 / ASPECT + chrome).round() as i32;
        MIN_WIDTH
    } else {
        target_width
    };

    if target_height < 40 || target_width < 40 {
        return false;
    }

    let outer_width = target_width + frame_width;
    let outer_height = target_height + frame_height;

    // Close enough: rewriting the rectangle for a pixel or two would make the
    // window manager and this hook trade single-pixel changes every frame.
    let width_off = (outer_width - (rect.right - rect.left)).abs();
    let height_off = (outer_height - (rect.bottom - rect.top)).abs();
    if width_off < MIN_CHANGE && height_off < MIN_CHANGE {
        if let Ok(mut last) = LAST_CLIENT.lock() {
            *last = (target_width, target_height);
        }
        return false;
    }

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
