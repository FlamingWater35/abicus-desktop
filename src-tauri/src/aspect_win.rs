//! Windows half of the aspect lock: `WM_SIZING` interception.
//!
//! Tao has no aspect-ratio support on Windows, and correcting the size *after*
//! the window manager resized it means the compositor can paint one frame of the
//! wrong shape â€” visible as a strip that appears and disappears while dragging.
//! So the window procedure is subclassed and the proposed rectangle is corrected
//! *before* Windows applies it: every mouse move produces exactly one size, and
//! the calculator scales in lockstep with the drag.

use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;

use tauri::WebviewWindow;

/// Must match `BASE_SIZE` in `src/lib/constants.ts`.
const ASPECT: f64 = 416.0 / 616.0;
/// Must match `minWidth` in `tauri.conf.json`.
const MIN_WIDTH: i32 = 280;

const WM_SIZING: u32 = 0x0214;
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

/// Last client size we approved, used to decide which axis the user is dragging.
static LAST_CLIENT: Mutex<(i32, i32)> = Mutex::new((0, 0));

/// Height of the shell header, reported by the webview.
pub fn set_chrome(chrome: f64) {
    CHROME_TENTHS.store((chrome * 10.0).round().max(0.0) as u32, Ordering::Relaxed);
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

/// Called for the window's own messages; anything that is not `WM_SIZING` is
/// forwarded untouched so tao keeps working.
unsafe extern "system" fn sizing_proc(
    hwnd: Hwnd,
    msg: u32,
    wparam: usize,
    lparam: isize,
    _id: usize,
    _data: usize,
) -> isize {
    if msg == WM_SIZING && lparam != 0 {
        let rect = &mut *(lparam as *mut Rect);
        if constrain(hwnd, wparam as u32, rect) {
            return 1; // TRUE: the window manager uses the corrected rectangle
        }
    }

    DefSubclassProc(hwnd, msg, wparam, lparam)
}

/// Rewrites `rect` (a proposed window rectangle) so the client area keeps the
/// calculator's shape. Returns whether the rectangle changed.
unsafe fn constrain(hwnd: Hwnd, edge: u32, rect: &mut Rect) -> bool {
    let original = *rect;

    let mut window_rect = Rect::default();
    let mut client_rect = Rect::default();
    if GetWindowRect(hwnd, &mut window_rect) == 0 || GetClientRect(hwnd, &mut client_rect) == 0 {
        return false;
    }

    // Non-client chrome (OS frame when decorations are on; zero when not).
    let frame_width =
        (window_rect.right - window_rect.left) - (client_rect.right - client_rect.left);
    let frame_height =
        (window_rect.bottom - window_rect.top) - (client_rect.bottom - client_rect.top);

    let client_width = (rect.right - rect.left - frame_width).max(1);
    let client_height = (rect.bottom - rect.top - frame_height).max(1);
    let chrome = CHROME_TENTHS.load(Ordering::Relaxed) as f64 / 10.0;

    let horizontal_edge = matches!(edge, WMSZ_LEFT | WMSZ_RIGHT);
    let vertical_edge = matches!(edge, WMSZ_TOP | WMSZ_BOTTOM);

    let width_leads = if horizontal_edge {
        true
    } else if vertical_edge {
        false
    } else {
        let (last_width, last_height) = LAST_CLIENT.lock().map(|last| *last).unwrap_or((0, 0));
        (client_width - last_width).abs() >= (client_height - last_height).abs()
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

    // Height: move the edge the user is dragging, otherwise grow downwards.
    let from_top = matches!(edge, WMSZ_TOP | WMSZ_TOPLEFT | WMSZ_TOPRIGHT);
    let outer_height = target_height + frame_height;
    if from_top {
        rect.top = rect.bottom - outer_height;
    } else {
        rect.bottom = rect.top + outer_height;
    }

    // Width: move the edge the user is dragging, otherwise grow to the right.
    let from_left = matches!(edge, WMSZ_LEFT | WMSZ_TOPLEFT | WMSZ_BOTTOMLEFT);
    let outer_width = target_width + frame_width;
    if from_left {
        rect.left = rect.right - outer_width;
    } else {
        rect.right = rect.left + outer_width;
    }

    if let Ok(mut last) = LAST_CLIENT.lock() {
        *last = (target_width, target_height);
    }

    *rect != original
}
