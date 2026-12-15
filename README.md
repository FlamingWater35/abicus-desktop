<p align="center">
  <img src="src-tauri/icons/icon.png" alt="Abicus Desktop icon" width="128">
  <h1 align="center">Abicus Desktop</h1>
  <p align="center">
    The Abicus scientific calculator as a native desktop app: one webview, a window that keeps the
    calculator's exact shape as you drag, always-on-top, adjustable opacity and a tray icon — on
    Windows and Linux.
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
- [🧩 How It Fits Together](#-how-it-fits-together)
- [⚙️ Settings Reference](#️-settings-reference)
- [🚀 Quick Setup](#-quick-setup)
  - [📦 Pre-built Releases (Recommended)](#-pre-built-releases-recommended)
  - [💻 Development Setup (From Source)](#-development-setup-from-source)
  - [🔨 Building the Release](#-building-the-release)
- [🎯 Usage Examples](#-usage-examples)
- [⚡ Performance & Tuning](#-performance--tuning)
- [🌍 Platform Notes](#-platform-notes)
- [🛠️ Troubleshooting](#️-troubleshooting)
- [🔄 Syncing Upstream](#-syncing-upstream)
- [🙏 Credits](#-credits)
- [🪪 License](#-license)

---

## ✨ About & Key Features

> **Abicus is the calculator; this repository is the desktop.** No part of the math engine is
> reimplemented. [Digabi's Abicus](https://github.com/digabi/abicus) (MIT) is pulled in as a git
> submodule, built unmodified, and mounted inside one Tauri v2 webview. Everything in `src/` and
> `src-tauri/` is the shell that makes the web app feel like a native utility.

Abicus Desktop wraps the Abicus React + TypeScript + Vite calculator — decimal arithmetic, unit and
function support, keyboard handling, accessibility — in a proper desktop window. It adds exactly the
things a browser tab cannot give you: reliable edge and corner resizing, a window that keeps the
calculator's shape at every pointer position, always-on-top, adjustable opacity, a tray icon and a
global summon shortcut.

- **Windows and Linux, one webview**: both the desktop chrome and the Abicus React root share a
  single webview. Linux WebKitGTK child-webview layouts are unstable and prone to resize desyncs;
  one surface keeps Windows (WebView2) and Linux (WebKitGTK) behaviour identical.
- **A submodule, not a fork**: Vite aliases `#/*` to `upstream/abicus/src/*`, so the wrapper imports
  the real entry points (`App`, `CalculatorProvider`, `ErrorBoundary`, `main.css`). Upstream updates
  arrive with `npm run upstream:update`; no upstream file is ever edited.
- **Live aspect-locked resizing**: the window is held to the calculator's ratio
  (`client_width : client_height − header = 416 : 616`) *while* you drag. On Windows the window
  procedure is subclassed and the rectangle rewritten in `WM_SIZING`, before Windows applies it; on
  every platform each `Resized` event corrects the size as a fallback. One size per mouse move, no
  jump when you let go, no empty strips beside the calculator.
- **One behaviour: it scales**: `scale = clamp(min(w/416, h/616), 0.4, 3)`. There is no zoom control
  and no reflow mode; resizing the window is the only way to change the size. The keypad never
  leaves a gutter and never scrolls.
- **CSS transform, never `webview.setZoom()`**: the calculator is a fixed `416 × 616` box scaled by a
  CSS `transform`, so the title bar and menus stay crisp at native DPI. `setZoom()` shrinks the
  chrome and triggers resize feedback loops on WebKitGTK; it is deliberately not used anywhere.
- **Edge and corner resizing that works on Linux**: frameless GTK windows are not reliably
  hit-tested by the window manager, so `ResizeHandles.tsx` lays invisible 6 px edge and 12 px corner
  zones (plus a visible bottom-right grip) that call `startResizeDragging()`. That maps to
  `gtk_window_begin_resize_drag` on Linux and `WM_NCLBUTTONDOWN` on Windows.
- **A 32 px integrated title bar**: scale readout, pin (always-on-top), copy-last-result, settings,
  minimise and close. Double-click maximises or restores. Prefer the OS frame? Switch to the native
  system titlebar in settings — the shell buttons hide and the WM borders return.
- **Native controls without clutter**: system tray (show/hide, always-on-top, quit), close-to-tray,
  configurable global summon shortcut (`Ctrl+Alt+A` by default) and persisted window bounds.
  Settings live in `tauri-plugin-store` and survive restarts.
- **Linux-specific care**: Wayland always-on-top detection with a clear note in the UI, a safe
  rendering mode that sets `WEBKIT_DISABLE_DMABUF_RENDERER=1` for NVIDIA + Wayland flicker/crashes,
  and a tray that uses `libayatana-appindicator` without ever blocking startup when unavailable.
- **Packaging from CI**: tag-driven releases attach MSI + NSIS installers and a portable zip on
  Windows, AppImage + `.deb` + `.rpm` and a portable tarball on Linux, plus `SHA256SUMS.txt`.

---

## 🧩 How It Fits Together

```text
abicus-desktop/
├── upstream/abicus/          # git submodule → digabi/abicus (never edited)
├── src/
│   ├── main.tsx              # mounts <DesktopShell/>; imports upstream main.css + shell CSS
│   ├── shell/
│   │   └── DesktopShell.tsx  # composition root: chrome + scaled Abicus stage
│   ├── components/
│   │   ├── TitleBar.tsx      # 32px header: brand, scale readout, pin/copy/settings, window buttons
│   │   ├── ResizeHandles.tsx # 8-direction edge/corner hit zones (the Linux fix)
│   │   ├── SettingsPopover.tsx
│   │   ├── ScalePill.tsx     # read-only scale readout
│   │   └── ResultBridge.tsx  # mirrors calculator answers into the shell store
│   ├── hooks/                # useSettings, useWindowScale, usePlatform, useShellShortcuts, …
│   ├── lib/                  # pure logic: layout math, settings schema, Tauri bridge, presets
│   └── styles/               # theme.css (tokens), shell.css (chrome), abicus.css (stage overrides)
├── vite/upstream-assets.ts   # serves/emits upstream fonts without copying them
├── src-tauri/
│   ├── src/lib.rs            # builder: plugins, tray, close handling, Linux startup guards
│   ├── src/commands.rs       # settings, platform info, shortcut, safe rendering, close request
│   ├── src/aspect.rs         # aspect lock on every Resized event (all platforms, fallback)
│   ├── src/aspect_win.rs     # WM_SIZING subclass: constrain before Windows applies the size
│   ├── src/settings.rs       # settings schema + persistence (tauri-plugin-store)
│   ├── src/platform.rs       # XDG/Wayland detection, DMABUF guard
│   ├── src/shortcuts.rs      # global summon shortcut
│   ├── src/tray.rs           # tray icon and menu
│   ├── capabilities/default.json
│   └── tauri.conf.json
├── packaging/                # .desktop entry + AppStream metainfo
├── flatpak/                  # optional local Flatpak manifest
└── .github/workflows/        # ci.yml, release.yml (MSI/NSIS/AppImage/deb/rpm)
```

---

## ⚙️ Settings Reference

All settings live in the **⚙ Settings** popover and persist through `tauri-plugin-store`
(`settings.json` in the app config directory). The calculator's scale is deliberately *not* a
setting: it is a pure function of the window size.

<details>
<summary><strong>📋 Click to expand the full settings table</strong></summary>

<br>

| Setting | Default | Description | Tuning Tip |
| :--- | :--- | :--- | :--- |
| **Window size presets** | — | One-click **Mini** (320 wide), **Standard** (430) and **Large** (720) presets. | Height always follows the ratio: 320 × 506, 430 × 669, 720 × 1098. Apply whenever you want a known-good size. |
| **Always on top** | off | Keeps the window above other apps (`setAlwaysOnTop`). | Wayland compositors may ignore client-side always-on-top; the popover says so when the session is Wayland. |
| **Window opacity** | 100% | Alpha of the whole shell over a transparent window, 60–100% in 5% steps. | Handy when pinned over textbook exercises. Needs a compositor on Linux; lower values can show artifacts without one. |
| **Use native system titlebar** | off | Hands the frame back to the OS (`decorations: true`). The slim 28 px shell header stays so the scale readout and tools remain reachable. | For GNOME, KDE, Hyprland or Sway users who prefer WM borders and tiling. |
| **Remember size & position** | on | Restores window bounds per monitor layout via `tauri-plugin-window-state`. | Turn off for a fixed-size window. |
| **Close button** | Quit | Quit the app or hide it to the system tray. | Also applies to the OS close button and `Alt+F4`. |
| **Theme** | System | Light or dark chrome, following the OS by default. | Styles the shell only; Abicus itself stays light. |
| **Summon shortcut** | `Ctrl+Alt+A` | Global hotkey that shows or hides the window. Press **Set** or **Off** to change or disable it. | Wayland: only works if the compositor implements the XDG GlobalShortcuts portal. |
| **Safe rendering mode** | off | Writes a flag so the next start sets `WEBKIT_DISABLE_DMABUF_RENDERER=1`. | Linux only. Turn on for NVIDIA + Wayland flicker or crashes; takes effect after a restart. |

</details>

### Title bar controls

| Area | Control | Action |
| :--- | :--- | :--- |
| Title bar | Scale readout (`100%`) | Read-only: the current fit. Resize the window to change it. |
| Title bar | 📌 | Toggle always-on-top |
| Title bar | 📋 | Copy the last result (`Ctrl+Shift+C`) |
| Title bar | ⚙ | Open the settings popover |
| Title bar | Minimise | Minimise the window |
| Title bar | ✕ | Close according to the *Close button* setting |
| Title bar | Double-click (custom chrome) | Maximise / restore |

### Keyboard shortcuts

| Key | Action |
| :--- | :--- |
| `Ctrl+Shift+C` | Copy the last evaluated result |
| `Esc` | Close the settings popover |
| `Ctrl+Alt+A` | Show / hide the window (global, configurable) |
| `Ctrl` + wheel | Swallowed — the calculator has no zoom, and WebKitGTK pinch-zoom would fight the fixed-size box |

---

## 🚀 Quick Setup

### 📦 Pre-built Releases (Recommended)

Releases are cut from tags and published by `.github/workflows/release.yml`; every release attaches
these assets plus `SHA256SUMS.txt`:

| File | Platform | What it is |
| :--- | :--- | :--- |
| `Abicus_<version>_x64-setup.exe` | Windows | NSIS installer (per-user, no admin rights needed) |
| `Abicus_<version>_x64_en-US.msi` | Windows | MSI installer |
| `AbicusDesktop_<version>_windows-x64_portable.zip` | Windows | Portable folder: unzip anywhere and run `abicus-desktop.exe` |
| `*.AppImage` | Linux | AppImage — one executable file |
| `*.deb` | Linux | Debian / Ubuntu package |
| `*.rpm` | Linux | Fedora / RHEL package |
| `abicus-desktop_<version>_linux-x64_portable.tar.gz` | Linux | Portable folder: untar and run `abicus-desktop` |
| `SHA256SUMS.txt` | Both | Checksums for every asset above |

**Requirements:** Windows 10/11 x64 with the WebView2 runtime (preinstalled on Windows 11), or a
Linux x64 desktop with WebKitGTK 4.1, GTK 3 and a compositor for opacity. Native tray support on
Linux needs `libayatana-appindicator3`.

Your data lives in the app config directory (`fi.abicus.desktop`): `settings.json` holds the
settings, per-monitor window bounds are stored by `tauri-plugin-window-state`, and the Linux
safe-rendering flag is `safe-rendering.flag` next to them.

### 💻 Development Setup (From Source)

*Requires **Node.js 22 or newer**, **Rust 1.77+ (stable)** and npm.*

```bash
git clone <this repository>
cd abicus-desktop
git submodule update --init --recursive   # fetch upstream Abicus — required for any build
npm install
npm run desktop                           # tauri dev (native window, hot reload)
npm run dev:windows                       # same, but builds into %LOCALAPPDATA% (see Windows note below)
npm run dev                               # browser-only preview at 127.0.0.1:1420
```

#### Platform requirements

| Platform | Needs |
| :--- | :--- |
| Both | Node.js ≥ 22, Rust ≥ 1.77 (`rustup`, stable), npm, a C toolchain |
| Windows | MSVC build tools (VS 2022 C++ workload) and the WebView2 runtime (preinstalled on Windows 11) |
| Linux | `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`, `rpm`, and a C toolchain |

> **Windows note.** `npm run desktop` may fail with `Failed to setup app: Access is denied.
> (os error 5)` when the debug executable lives under a synced or ACL-restricted folder (a synced
> `Documents` directory, an agent sandbox). `npm run dev:windows` builds into
> `%LOCALAPPDATA%\abicus-desktop-target` instead. Installed builds are unaffected.

The calculator's fonts come from the submodule: its stylesheet references them by absolute URL
(`/src/assets/fonts/...`), and `vite/upstream-assets.ts` serves them in dev and emits them into
`dist` on build. Nothing is copied into this repository.

### 🔨 Building the Release

Installers are built by Tauri; everything lands under `src-tauri/target/release/bundle`:

```bash
npm run bundle                          # all native bundles for the current platform
npx tauri build --bundles msi,nsis      # Windows installers only
npx tauri build --bundles appimage,deb,rpm   # Linux bundles only
npm run portable -- 1.0.0               # Windows portable zip → dist/artifacts
npm run portable:linux -- 1.0.0         # Linux portable tarball → dist/artifacts
npm run verify:linux                    # build, launch under Xvfb, screenshot, assert it painted
```

Releases are tag-driven: pushing a `v1.0.0` tag publishes `1.0.0`, and the workflow can also be
started by hand with a version input (empty input = next patch after the newest tag). Ordinary
pushes to `main` only run CI. The workflow has three stages:

1. **version** — resolves the version from the pushed tag, the dispatch input, or the newest tag + 1
   (`1.0.0` when nothing is tagged yet), and refuses to reuse an existing tag.
2. **windows / linux** — build the installers and the portable package on each platform.
3. **release** — writes the `CHANGELOG.md` section from the commits since the previous tag
   (`scripts/changelog.mjs`), stamps the version into `package.json`, `tauri.conf.json`,
   `Cargo.toml`, `Cargo.lock` and `package-lock.json` (`scripts/set-version.mjs`), commits
   `chore(release): vX.Y.Z`, tags a manual release, and publishes every asset plus
   `SHA256SUMS.txt`.

Doing it by hand is the same scripts:

```bash
npm run set-version -- 1.1.0
npm run changelog -- --version 1.1.0 --previous v1.0.0
npm run portable -- 1.1.0          # Windows zip; npm run portable:linux -- 1.1.0 on Linux
```

`flatpak/fi.abicus.desktop.yml` is an optional from-source manifest for local builds; it runs
`npm ci` and `cargo build` inside the sandbox and is not Flathub-shaped.

---

## 🎯 Usage Examples

### GUI workflow

1. **Start the app** — it opens at 416 × 648, exactly 100% scale of the calculator's natural box.
2. **Resize from any edge or corner.** Drag an edge or corner and the calculator tracks the pointer in
   real time: the window keeps the calculator's shape while you drag, so the keys always reach the
   edges and nothing jumps when you let go. The scale readout in the title bar follows along.
3. **Pick a preset** in **⚙ Settings** — Mini, Standard or Large — when you want a known size
   instantly.
4. **Pin the window** with 📌 and lower *Window opacity* if you want it floating over a textbook or
   PDF.
5. **Compute as usual.** Abicus's own keyboard input, keypad and accessibility behaviour are
   untouched. Press 📋 or `Ctrl+Shift+C` to copy the last result without selecting text.
6. **Shape the window how you like it** — *Use native system titlebar* for WM borders, a *Theme* for
   the chrome, *Close button* to quit or hide to tray. The tray menu and the global summon shortcut
   (`Ctrl+Alt+A`) work even when the window is hidden.

The calculator never reflows, scrolls or zooms: it is a fixed `416 × 616` box with a CSS `transform`
scale, so every control stays sharp and proportional.

### Browser-only preview and upstream tooling

```bash
npm run dev                               # UI preview at http://127.0.0.1:1420 (IPC no-ops in a browser)
npm run typecheck                         # strict TypeScript gate
npm run build                             # typecheck + Vite bundle (Tailwind scan, upstream fonts)
npm run upstream:status                   # pinned commit, branch and clean/dirty state of the submodule
npm run upstream:update                   # fast-forward the submodule to upstream master
npm run icons                             # regenerate the icon set (needs Python + Pillow)
```

All Tauri IPC goes through `src/lib/bridge.ts` / `src/lib/window.ts`. They no-op when `isTauri` is
false, which is why the browser preview still works for UI work.

---

## ⚡ Performance & Tuning

Resizing is the hard part of a calculator shell — the window manager, the webview and the React tree
all want to react to the same pointer movement. Three decisions keep it smooth:

| Layer | What happens | Why it matters |
| :--- | :--- | :--- |
| **Native constraint** | On Windows, `aspect_win.rs` rewrites the proposed rectangle inside `WM_SIZING`; the frame deltas and the leading edge are decided once per gesture, and proposals already within 2 px of the ratio are ignored. Elsewhere, `aspect.rs` corrects each `Resized` event. | The window never lands on a wrong shape, so there is nothing to correct one frame later. The post-hoc correction stands down on Windows while a sizing loop is live — one resize per mouse move, not two. |
| **Scale in the same frame** | `useWindowScale` computes the fit and writes the stage size and CSS transform straight to the DOM inside the `ResizeObserver` callback. | Observations are delivered before paint, so the calculator and the window land in the same frame. React state only tracks the rounded percentage in the title bar. |
| **No per-frame re-render** | The upstream calculator subtree is memoised; `useWindowScale` writes inline styles, not React state. | A drag no longer re-renders the whole keypad at pointer rate — the stutter source. |

**Measured** on Windows 11 through the real window message path: 40 forced resize steps produced a
median frame time of **8.0 ms**, p95 **8.1 ms**, max **8.9 ms** — no dropped frames. A 60-step
off-ratio sweep left the drawn calculator equal to the stage area at every size, with nothing
clipped.

### The scaling model in one formula

The calculator's natural box is **416 × 616** logical pixels (5 columns × 8 rows of 48 px keys, 8 px
gaps, a 128 px screen and 16 px page padding). `computeLayout()` in `src/lib/layout.ts` turns that
reference plus the measured stage area into a scale:

```text
scale = floor_to_3dp( clamp( min(width / 416, height / 616), 0.4, 3 ) )
```

The window is kept on `416 : 616` (plus the 32 px header, or 28 px when the native titlebar is on),
so the limiting axis is normally the same on both dimensions and nothing is letterboxed.

### Resize observations and settings writes

Resize corrections are cheap by construction: the per-gesture frame measurement means no Win32 call
per mouse move, and ignoring sub-2 px proposals stops the window manager and the hook from trading
single-pixel changes every frame. Settings writes go through the store; the window's maximised state
is re-checked after a resize settles, not on every resize event.

### Tuning tips

- **Prefer the OS frame?** Turn on *Use native system titlebar* — the WM, a tiling compositor or a
  script then drives the size, and the lock still constrains the client area on every resize.
- **NVIDIA + Wayland flicker**: enable *Safe rendering mode* and restart. The app sets
  `WEBKIT_DISABLE_DMABUF_RENDERER=1` from a flag file on the next start.
- **Opacity artifacts on Linux**: window transparency needs a running compositor; keep opacity at
  100% on compositors that do not composite.
- **Minimum size**: the window never goes below 280 × 447 logical pixels (280 × 415 is the
  stage area at 67%); `tauri.conf.json` enforces `minWidth`/`minHeight` and the native hook keeps
  the ratio.

---

## 🌍 Platform Notes

| Concern | Windows (WebView2) | Linux (WebKitGTK, X11/Wayland) |
| :--- | :--- | :--- |
| Drag & resize | `data-tauri-drag-region` + `startResizeDragging`, and live `WM_SIZING` constraint | The DOM handles are *required* for undecorated windows; the same `Resized` constraint keeps the ratio |
| Always on top | Native (`setAlwaysOnTop`) | Works on X11; Wayland may ignore it — detected and surfaced in the UI |
| Opacity | Transparent window + composited WebView2 | Compositor dependent; artifacts are guarded by the safe-rendering flag |
| Tray | Notification area | `libayatana-appindicator` / StatusNotifierItem; a missing tray never blocks startup |
| Pinch zoom | Disabled by the shell | WebKitGTK zoom gestures are swallowed (`Ctrl`+wheel handler) |
| Global shortcut | Native registration | Works on X11; Wayland needs the XDG GlobalShortcuts portal |

Linux verification (`npm run verify:linux`, add `--release` for the production build) checks the
GTK/WebKitGTK toolchain, builds the frontend and the Rust binary, launches the app on a private Xvfb
display with software GL, waits for the window, screenshots it and fails unless the window is at
least 400 × 600 **and** actually painted:

```bash
npm run verify:linux
wsl -d Ubuntu -- bash -lc 'cd ~/abicus-desktop && bash scripts/verify-linux.sh'
```

Validated: Ubuntu 26.04 on WSL2, WebKitGTK 2.52.6, window 416 × 648, 1 473 unique colours in the
capture — the keypad, title bar and scale readout all render, and the calculator fills the window.

<p align="center">
  <img src="docs/screenshot-linux.png" alt="Abicus Desktop on Linux, rendered under Xvfb with software GL" width="416">
  <br />
  <em>Abicus Desktop on Linux under Xvfb with software GL</em>
</p>

---

## 🛠️ Troubleshooting

- **Blank window in `npm run desktop`**: the dev server must be reachable at `127.0.0.1:1420`; the
  Vite config uses `strictPort`, so a stale port-1420 process will break startup. If Vite reports
  `Found another Vite dev process for this project` but none is running, the command lock is stale
  — stop the old process or start Vite with `npx vite --bypass-lock`.
- **`Failed to setup app: Access is denied. (os error 5)` on Windows**: WebView2 cannot create the
  window when the debug executable lives under a synced or ACL-restricted folder (a synced
  `Documents` directory, an agent sandbox). Run `npm run dev:windows` instead: it builds into
  `%LOCALAPPDATA%\abicus-desktop-target` and works from any checkout. Installed builds are
  unaffected.
- **Missing font metrics**: Abicus references `/src/assets/fonts/*` by absolute URL;
  `vite/upstream-assets.ts` serves those in dev and emits them into `dist` on build. Re-run
  `git submodule update --init --recursive` if the fonts are missing.
- **Flicker while resizing on Linux + NVIDIA/Wayland**: enable *Safe rendering mode* and restart.
- **No tray icon on Linux**: install `libayatana-appindicator3-1` (or your distro's equivalent).
- **Tray "Always on Top" out of sync**: the tray menu writes the setting back through the same store
  the popover reads, so both stay consistent; if the OS refused the change the popover shows the
  permission note.
- **The window does not keep its shape after a restore**: the aspect constraint skips while
  maximised by design; restoring, preset resizes and OS side (snap/drag) resizes are corrected on
  the next `Resized` event.
- **`git` over HTTPS fails in a sandbox with `schannel: AcquireCredentialsHandle failed`**: use the
  OpenSSL backend for network commands: `git -c http.sslBackend=openssl ...`.

---

## 🔄 Syncing Upstream

```bash
npm run upstream:status                 # pinned commit, branch and clean/dirty state
git submodule update --remote upstream/abicus
git diff --submodule=log -- upstream/abicus   # review what changed in Abicus
npm run typecheck && npm run build && npm run desktop
git commit -m "chore(upstream): bump abicus to <sha>"
```

After an upstream bump, verify the integration points still hold: the imports in `src/main.tsx` and
`src/shell/DesktopShell.tsx` (`#/app`, `#/state`, `#/error-boundary`, `#/main.css`), the Tailwind
theme variables used by `src/styles/abicus.css`, and the `__GIT_REF__` define in `vite.config.ts`.
If upstream changes the keypad, recompute `BASE_SIZE = 416 × 616` in `src/lib/constants.ts` — every
fit calculation depends on it.

---

## 🙏 Credits

- **[Abicus](https://github.com/digabi/abicus)** by **Digabi** — the scientific calculator itself:
  math engine, keyboard handling, accessibility and UI. MIT licensed; consumed unmodified as a
  submodule.
- **[Tauri v2](https://tauri.app/)** — the native window, IPC, tray, global shortcut, store and
  window-state runtime.
- **[React](https://react.dev/)**, **[Vite](https://vite.dev/)** and
  **[Tailwind CSS](https://tailwindcss.com/)** — the shell UI and build pipeline.
- **IBM Plex Sans Condensed** and **Jost** — the calculator's fonts, under the SIL Open Font
  License 1.1.
- **WebView2** (Windows) and **WebKitGTK** (Linux) — the rendering engines the shell is built and
  verified against.

## 🪪 License

[![GitHub](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

MIT — see [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). Abicus itself is MIT-licensed and © Digabi;
IBM Plex Sans Condensed and Jost are under the SIL Open Font License. Abicus Desktop is an
independent shell and is not affiliated with Digabi.
