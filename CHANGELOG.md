# Changelog

All notable changes to Abicus Desktop are recorded here. Versions follow
[Semantic Versioning](https://semver.org/); the release workflow appends a new
section on every push to `main` (see `.github/workflows/release.yml`).

## 1.0.0 — 2026-12-14

First release.

### Added

- Single-webview Tauri v2 shell that mounts Digabi's Abicus unmodified from the
  `upstream/abicus` submodule — the calculator keeps its own math engine,
  keyboard handling and accessibility work.
- Two resize behaviours: **Proportional scale** keeps the whole keypad visible and
  scales the calculator to the window, **Expand** pins the keypad and grows the
  calculation display for long multi-step work.
- Undecorated 32 px title bar with drag region, scale pill (click to reset, scroll
  to step by 5 %), resize-mode switch, always-on-top, copy-last-result,
  theme switch, settings and window buttons.
- Eight-direction resize handles that invoke `startResizeDragging`, fixing the
  GTK/WebKitGTK bug where undecorated windows do not detect edge drags.
- Settings popover backed by `tauri-plugin-store`: opacity, native system title
  bar, remember size & position, close-to-tray, UI scale, lock aspect ratio,
  theme, global summon shortcut and Linux safe rendering.
- System tray (show/hide, pin, theme, quit), global shortcut, persisted window
  state, and a close-to-tray flow that survives Wayland's missing always-on-top.
- Result tape listing recent calculations with copy and clear actions.
- Keyboard shortcuts: `Ctrl +/-/0` for zoom, `Ctrl + wheel` for stepping,
  `Ctrl+Shift+C` to copy the last result, double-click title bar to maximise.
- Linux specifics: safe rendering mode (`WEBKIT_DISABLE_DMABUF_RENDERER=1`) for
  NVIDIA + Wayland, Wayland always-on-top detection, tray via
  libayatana-appindicator.
- Packaging: MSI and NSIS installers, `.deb`, `.rpm`, AppImage, a portable
  Windows zip and a portable Linux tarball; AppStream metadata, Flatpak manifest
  and generated icon set.
- CI: typecheck + bundle on Linux, `cargo fmt`/`clippy` on Windows, and an
  automatic release workflow that bumps the version, writes this changelog,
  tags, and publishes every build with `SHA256SUMS.txt`.
