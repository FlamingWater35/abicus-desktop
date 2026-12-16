# Changelog

All notable changes to Abicus Desktop are recorded here. Versions follow
[Semantic Versioning](https://semver.org/); releases are cut from tags and the
release workflow writes the new section (see `.github/workflows/release.yml`).

## 1.3.0 — 2026-12-16

### Added

- **shell:** focus the calculator on activation and drop the browser menu (ef7f7bf)

### Maintenance

- **tooling:** use tauri:dev and drop the Windows dev workaround (edf1dcb)

## 1.2.2 — 2026-12-15

### Fixed

- **desktop:** smooth startup, update links and resize pacing (ba74765)

## 1.2.1 — 2026-12-15

### Added

- **release:** link release downloads and list changes after downloads (3b8bec7)

### Fixed

- **shell:** smooth resize by compositing only the transform (130315e)

### Maintenance

- drop portable self-update note from README (cba6aec)

## 1.2.0 — 2026-12-15

### Added

- **release:** publish per-platform download tables in release notes (b8c1479)
- **i18n:** add Finnish language support and a language setting (81031d2)

## 1.1.0 — 2026-12-15

### Added

- **updater:** add in-app update check, download and restart flow (2903e31)

### Fixed

- **release:** compare tag builds against the previous tag (76ba213)

## 1.0.0 — 2026-12-15

First release.

### Added

- Single-webview Tauri v2 shell that mounts Digabi's Abicus unmodified from the
  `upstream/abicus` submodule — the calculator keeps its own math engine,
  keyboard handling and accessibility work.
- One resize behaviour: the calculator scales with the window and the window is kept on the
  calculator's aspect ratio *while* you drag (Windows rewrites the rectangle inside `WM_SIZING`, other
  platforms correct each resize event), so the keys always reach the edges, nothing is letterboxed and
  the window never jumps afterwards. There is no zoom control and no reflow mode.
- Undecorated 32 px title bar with drag region, scale readout, always-on-top,
  copy-last-result, theme switch, settings and window buttons.
- Eight-direction resize handles that invoke `startResizeDragging`, fixing the
  GTK/WebKitGTK bug where undecorated windows do not detect edge drags.
- Settings popover backed by `tauri-plugin-store`: opacity, native system title
  bar, remember size & position, close-to-tray, window size presets, theme,
  global summon shortcut and Linux safe rendering.
- System tray (show/hide, always-on-top, quit), global shortcut, persisted window
  state, and a close-to-tray flow that survives Wayland's missing always-on-top.
- Keyboard shortcuts: `Ctrl+Shift+C` to copy the last result, `Esc` to close the
  settings popover, double-click title bar to maximise; trackpad pinch/zoom is
  swallowed so it cannot fight the fixed-size calculator.
- Linux specifics: safe rendering mode (`WEBKIT_DISABLE_DMABUF_RENDERER=1`) for
  NVIDIA + Wayland, Wayland always-on-top detection, tray via
  libayatana-appindicator.
- Packaging: MSI and NSIS installers, `.deb`, `.rpm`, AppImage, a portable
  Windows zip and a portable Linux tarball; AppStream metadata, Flatpak manifest
  and generated icon set.
- CI: typecheck + bundle on Linux, `cargo fmt`/`clippy` on Windows, and an
  automatic release workflow that bumps the version, writes this changelog,
  tags, and publishes every build with `SHA256SUMS.txt`.
