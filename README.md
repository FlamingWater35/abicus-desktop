<p align="center">
  <img src="src-tauri/icons/icon.png" alt="Abicus Desktop icon" width="128">
  <h1 align="center">Abicus Desktop</h1>
  <p align="center">
    A native desktop shell for the Abicus scientific calculator: one webview, live aspect-locked
    resizing, always-on-top, adjustable opacity and a tray icon — on Windows and Linux.
    <br>
  </p>

  <p align="center">
    <a href="#-quick-setup">
      <img src="https://img.shields.io/badge/Get%20Started-Quick%20Setup-2ea44f?style=for-the-badge" alt="Get started">
    </a>
  </p>

  <p align="center">
    <img src="https://img.shields.io/badge/Tauri-2.x-24C8DB?logo=tauri&logoColor=white" alt="Tauri v2">
    <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black" alt="React 18">
    <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
    <img src="https://img.shields.io/badge/Rust-stable-orange?logo=rust&logoColor=white" alt="Rust">
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux-lightgrey" alt="Platform">
    <img src="https://img.shields.io/badge/License-MIT-green" alt="License">
  </p>
</p>

---

<p align="center">
  <img src="docs/screenshot.png" alt="Abicus Desktop main window" width="416">
  <br />
  <em>Abicus Desktop at 100%: a 32 px shell header above the untouched Abicus keypad</em>
</p>

---

## 📑 Table of Contents

- [✨ About & Key Features](#-about--key-features)
- [⚙️ Settings Reference](#️-settings-reference)
- [🚀 Quick Setup](#-quick-setup)
  - [📦 Pre-built Releases (Recommended)](#-pre-built-releases-recommended)
  - [💻 Development Setup (From Source)](#-development-setup-from-source)
  - [🔨 Building the Release](#-building-the-release)
- [🎯 Usage Examples](#-usage-examples)
- [⚡ Performance & Tuning](#-performance--tuning)
- [🌍 Platform Notes](#-platform-notes)
- [🛠️ Troubleshooting](#️-troubleshooting)
- [🙏 Credits](#-credits)
- [🪪 License](#-license)

---

## ✨ About & Key Features

> **Abicus is the calculator; this repository is the desktop.** Digabi's
> [Abicus](https://github.com/digabi/abicus) (MIT) is pulled in as a git submodule, built unmodified
> and mounted inside one Tauri v2 webview. Everything in `src/` and `src-tauri/` is the shell.

- **One webview** — the shell and the Abicus UI share one surface, so Windows (WebView2) and Linux
  (WebKitGTK) resize identically. No child webviews, no upstream edits.
- **Live aspect lock** — the window keeps the calculator's shape (`client width : client height −
  header = 416 : 616`) *while* you drag. Windows rewrites the rectangle in `WM_SIZING`; other
  platforms correct each resize event.
- **Scale only** — `scale = clamp(min(w/416, h/616), 0.4, 3)`, applied as a CSS `transform` on a
  fixed 416 × 616 box. No zoom control, no reflow, no `webview.setZoom()`.
- **Frameless chrome that resizes anywhere** — invisible 6 px edge / 12 px corner hit zones call
  `startResizeDragging()` (fixes the GTK undecorated-window bug), plus a visible bottom-right grip.
  A 32 px header carries the scale readout, pin, copy-result, settings and window buttons.
- **Native desktop behaviour** — tray (show/hide, always-on-top, quit), close-to-tray, configurable
  global summon shortcut (`Ctrl+Alt+A`), persisted bounds, opacity, theme and a native-titlebar
  option. Linux gets Wayland always-on-top detection and a safe-rendering mode for NVIDIA + Wayland.
- **Packaging from CI** — tag-driven releases produce MSI + NSIS + portable zip, AppImage + `.deb` +
  `.rpm` + portable tarball, and `SHA256SUMS.txt`.

---

## ⚙️ Settings Reference

All settings live in the **⚙ Settings** popover and persist through `tauri-plugin-store`. The
calculator's scale is not a setting — it is a pure function of the window size.

<details>
<summary><strong>📋 Click to expand the full settings table</strong></summary>

<br>

| Setting | Default | Description | Tip |
| :--- | :--- | :--- | :--- |
| **Window size presets** | — | **Mini** (320 wide), **Standard** (430), **Large** (720). | Height follows the ratio: 320 × 506, 430 × 669, 720 × 1098. |
| **Always on top** | off | Keeps the window above others (`setAlwaysOnTop`). | Wayland compositors may ignore it; the UI notes that. |
| **Window opacity** | 100% | Shell alpha over a transparent window, 60–100% in 5% steps. | Handy when pinned over exercises; needs a compositor on Linux. |
| **Use native system titlebar** | off | Hands the frame back to the OS (`decorations: true`); a slim 28 px header stays. | For GNOME / KDE / Hyprland / Sway. |
| **Remember size & position** | on | Restores bounds per monitor layout (`tauri-plugin-window-state`). | Turn off for a fixed window. |
| **Close button** | Quit | Quit or hide to the system tray. | Also applies to the OS close button and `Alt+F4`. |
| **Theme** | System | Light / dark shell chrome, following the OS by default. | Styles the shell only; Abicus stays light. |
| **Summon shortcut** | `Ctrl+Alt+A` | Global show/hide hotkey; **Set** / **Off** to change or disable. | Wayland needs the XDG GlobalShortcuts portal. |
| **Safe rendering mode** | off | Next start sets `WEBKIT_DISABLE_DMABUF_RENDERER=1`. | Linux only; turn on for NVIDIA + Wayland flicker. |

</details>

### Title bar & shortcuts

| Control | Action |
| :--- | :--- |
| Scale readout | Read-only fit; resize the window to change it |
| 📌 / 📋 / ⚙ | Always-on-top / copy last result / settings |
| Minimise, ✕ | Window buttons (hidden with the native titlebar) |
| Double-click title bar | Maximise / restore (custom chrome) |
| `Ctrl+Shift+C` | Copy the last evaluated result |
| `Esc` | Close the settings popover |
| `Ctrl+Alt+A` | Show / hide the window (global, configurable) |
| `Ctrl` + wheel | Swallowed — no zoom, and WebKitGTK pinch-zoom would fight the fixed-size box |

---

## 🚀 Quick Setup

### 📦 Pre-built Releases (Recommended)

Releases are cut from `v*` tags by `.github/workflows/release.yml`; each attaches these assets plus
`SHA256SUMS.txt`:

| File | Platform | What it is |
| :--- | :--- | :--- |
| `Abicus_<version>_x64-setup.exe` | Windows | NSIS installer (per-user, no admin rights) |
| `Abicus_<version>_x64_en-US.msi` | Windows | MSI installer |
| `AbicusDesktop_<version>_windows-x64_portable.zip` | Windows | Portable folder: unzip and run |
| `*.AppImage` / `*.deb` / `*.rpm` | Linux | AppImage, Debian/Ubuntu and Fedora/RHEL packages |
| `abicus-desktop_<version>_linux-x64_portable.tar.gz` | Linux | Portable folder: untar and run |

**Requirements:** Windows 10/11 x64 with the WebView2 runtime, or Linux x64 with WebKitGTK 4.1 and
GTK 3. Linux tray support needs `libayatana-appindicator3`. Settings and window state live in the
app config directory (`fi.abicus.desktop`).

### 💻 Development Setup (From Source)

*Requires Node.js ≥ 22, Rust ≥ 1.77 (stable) and npm.*

```bash
git clone <this repository>
cd abicus-desktop
git submodule update --init --recursive   # required: fetches upstream Abicus
npm install
npm run desktop                           # tauri dev (native window, hot reload)
npm run dev:windows                       # same, builds into %LOCALAPPDATA% (see note)
npm run dev                               # browser-only preview at 127.0.0.1:1420
```

| Platform | Build dependencies |
| :--- | :--- |
| Windows | MSVC build tools (VS 2022 C++ workload) and the WebView2 runtime |
| Linux | `libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev patchelf rpm` and a C toolchain |

> **Windows note.** If `npm run desktop` fails with `Access is denied. (os error 5)`, the checkout is
> in an ACL-restricted or synced folder; `npm run dev:windows` builds into
> `%LOCALAPPDATA%\abicus-desktop-target` instead.

### 🔨 Building the Release

```bash
npm run bundle                               # all native bundles for this platform
npx tauri build --bundles msi,nsis           # Windows installers
npx tauri build --bundles appimage,deb,rpm   # Linux bundles
npm run portable -- 1.0.0                    # Windows portable zip → dist/artifacts
npm run portable:linux -- 1.0.0              # Linux portable tarball → dist/artifacts
npm run verify:linux                         # build, launch under Xvfb, screenshot, assert painted
```

Pushing a `v1.0.0` tag publishes `1.0.0`; a manual dispatch takes a version input (empty = next patch
after the newest tag). The workflow resolves the version, builds on both platforms, writes the
changelog and version files, tags, and publishes every asset. By hand:

```bash
npm run set-version -- 1.1.0
npm run changelog -- --version 1.1.0 --previous v1.0.0
```

---

## 🎯 Usage Examples

1. **Start the app** — it opens at 416 × 648, exactly 100%.
2. **Resize from any edge or corner.** The calculator tracks the pointer in real time, the window
   keeps its shape, and nothing jumps when you let go.
3. **Use the presets** (Mini / Standard / Large) for a known size, or pin the window with 📌 and lower
   opacity to float it over a textbook.
4. **Compute normally** — Abicus's keyboard input and accessibility are untouched. 📋 or
   `Ctrl+Shift+C` copies the last result without selecting text.
5. **Customise** via ⚙: native titlebar for WM borders, theme, tray/close behaviour, global shortcut.

The calculator never reflows, scrolls or zooms: it is a fixed 416 × 616 box scaled by a CSS
`transform`, so controls stay sharp and proportional at any size.

### Other commands

```bash
npm run typecheck           # strict TypeScript gate
npm run build               # typecheck + Vite bundle
npm run upstream:status     # pinned commit and clean/dirty state of the submodule
npm run upstream:update     # fast-forward the submodule to upstream master
```

All Tauri IPC goes through `src/lib/bridge.ts` / `src/lib/window.ts` and no-ops when `isTauri` is
false, so the browser preview works for UI work.

---

## ⚡ Performance & Tuning

Resizing keeps the window manager, the webview and React in step:

- **Native constraint first** — on Windows `aspect_win.rs` rewrites the rectangle inside `WM_SIZING`
  before Windows applies it; the frame deltas and leading edge are decided once per gesture, and
  sub-2 px proposals are ignored. The post-hoc `Resized` correction stands down while a sizing loop
  is live, so there is one resize per mouse move, not two.
- **Scale in the same frame** — `useWindowScale` writes the stage size and transform straight to the
  DOM in the `ResizeObserver` callback, which runs before paint. React state only tracks the rounded
  percentage; the calculator subtree is memoised, so a drag doesn't re-render the keypad.
- **Measured** on Windows 11 over 40 forced resize steps: median frame **8.0 ms**, p95 8.1 ms, max
  8.9 ms — no dropped frames. A 60-step off-ratio sweep left the drawn calculator equal to the stage
  at every size, nothing clipped.

**Tips.** Prefer the OS frame with *Use native system titlebar*; turn on *Safe rendering mode* for
NVIDIA + Wayland flicker; keep opacity at 100% on Linux compositors without transparency support.
Minimum window size is 280 × 447 (67% scale).

---

## 🌍 Platform Notes

| Concern | Windows (WebView2) | Linux (WebKitGTK, X11/Wayland) |
| :--- | :--- | :--- |
| Drag & resize | drag region + `startResizeDragging`, live `WM_SIZING` lock | DOM handles required for undecorated windows; same ratio lock |
| Always on top | Native | X11 yes; Wayland may ignore — detected and surfaced in the UI |
| Opacity | Transparent window + composited WebView2 | Compositor dependent; guarded by safe-rendering mode |
| Tray | Notification area | `libayatana-appindicator` / StatusNotifierItem; never blocks startup |
| Pinch zoom | Disabled by the shell | Swallowed (`Ctrl`+wheel handler) |
| Global shortcut | Native registration | X11 yes; Wayland needs the XDG GlobalShortcuts portal |

`npm run verify:linux` builds and launches under Xvfb with software GL, screenshots the window and
fails unless it is at least 400 × 600 and actually painted. Validated on Ubuntu 26.04, WebKitGTK
2.52.6: window 416 × 648, 1 473 unique colours.

<p align="center">
  <img src="docs/screenshot-linux.png" alt="Abicus Desktop on Linux under Xvfb" width="416">
  <br />
  <em>Abicus Desktop on Linux under Xvfb with software GL</em>
</p>

---

## 🛠️ Troubleshooting

- **Blank window / port 1420 in use** — the dev server uses `strictPort`. If Vite says another dev
  process exists but none does, the command lock is stale: start Vite with `npx vite --bypass-lock`.
- **`Failed to setup app: Access is denied. (os error 5)` (Windows)** — run `npm run dev:windows`
  instead; the debug executable must not live under a synced/ACL-restricted folder.
- **Missing font metrics** — run `git submodule update --init --recursive`; the Vite plugin serves
  and emits the upstream fonts without copying them.
- **Flicker on Linux + NVIDIA/Wayland** — enable *Safe rendering mode* and restart.
- **No tray icon on Linux** — install `libayatana-appindicator3-1`.
- **Window not on ratio after restore** — the constraint skips while maximised; restores, presets
  and OS snap/drag resizes are corrected on the next resize event.

---

## 🙏 Credits

- **[Abicus](https://github.com/digabi/abicus)** by **Digabi** — the calculator, MIT licensed.
- **[Tauri v2](https://tauri.app/)**, **[React](https://react.dev/)**, **[Vite](https://vite.dev/)**,
  **[Tailwind CSS](https://tailwindcss.com/)** — native runtime and build pipeline.
- **IBM Plex Sans Condensed** and **Jost** — the calculator fonts, SIL Open Font License 1.1.
- **WebView2** and **WebKitGTK** — the rendering engines the shell is built and verified against.

## 🪪 License

[![GitHub](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

MIT — see [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). Abicus itself is MIT-licensed and © Digabi;
the fonts are under the SIL Open Font License. Abicus Desktop is an independent shell and not
affiliated with Digabi.
