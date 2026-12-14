//! Tauri binary entry point.
//!
//! All logic lives in the library crate so that `cargo test` can link it.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    abicus_desktop_lib::run();
}
