# Abicus Desktop

A lightweight, cross-platform desktop shell for [Abicus](https://github.com/digabi/abicus) — the
MIT-licensed scientific calculator by Digabi — built with **Tauri v2** for **Windows** and **Linux**.

The calculator is not reimplemented. It is pulled in unmodified as a git submodule and mounted inside
a single webview; this repository only adds the native window behaviour a web app cannot provide:
reliable edge/corner resizing, a window that stays on the calculator's aspect ratio, always-on-top,
adjustable opacity and a tray icon.

![Abicus Desktop, 100% scale, 416 × 648](docs/screenshot.png)

```
┌──────────────────────────────────────────────┐
│ ▣ Abicus      100%          📌 📋 ⚙   — ✕   │  32px shell chrome (native 1:1 DPI)
├──────────────────────────────────────────────┤
│ ┌──────────────────────────────────────────┐ │
│ │ 123,5                                    │ │  unscaled stage — the Abicus
│ │ 12 × 10,29                               │ │  tree is CSS-scaled as one box
│ ├────┬────┬────┬────┬──────────────────────┤ │
│ │ MI │ MR │ANS │ log│ ln                   │ │
│ │ …  │    │    │    │                      │ │
│ └────┴────┴────┴────┴──────────────────────┘ │
└──────────────────────────────────────────────┘
```

## Why this design

**One webview, not two.** On Linux, WebKitGTK child/multi-webview layouts are still prone to layout
desync while resizing. Hosting both the desktop chrome and the Abicus React root inside a single
webview keeps Windows (WebView2) and Linux (WebKitGTK) behaviour identical.

**A submodule, not a fork.** Abicus lives at `upstream/abicus`. Vite aliases `#/*` to
`upstream/abicus/src/*`, so the wrapper imports the real entry points (`App`, `CalculatorProvider`,
`ErrorBoundary`, `main.css`) and upstream updates arrive with one command. No upstream file is ever
edited.

**CSS transform scaling, not `webview.setZoom()`.** The calculator is a fixed-size content box with a
`transform: scale()`, leaving the title bar and menus crisp at native DPI. `setZoom()` shrinks the
chrome and triggers resize feedback loops on WebKitGTK; it is deliberately not used.

**One behaviour: it scales.** There is no zoom control and no reflow mode. The calculator is either
bigger or smaller, so the window is kept on its aspect ratio (416 : 616 plus the title bar) and the
keys always reach the edges — resizing the window is the only way to change the size.

## Quick start

```bash
git submodule update --init --recursive   # fetch upstream Abicus
npm install
npm run desktop                           # tauri dev (native window, hot reload)
npm run dev:windows                       # same, for a synced/ACL-restricted checkout (builds into %LOCALAPPDATA%)
npm run dev                               # browser-only preview at 127.0.0.1:1420
npm run bundle                            # native installers into src-tauri/target/release/bundle
npm run verify:linux                      # build + launch + screenshot check on Linux (see below)
```

### Requirements

| Platform | Needs |
| --- | --- |
| Both | Node.js ≥ 22, Rust ≥ 1.77 (`rustup`, stable), npm |
| Windows | MSVC build tools (VS 2022 C++ workload) and the WebView2 runtime (preinstalled on Windows 11) |
| Linux | `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`, `rpm`, and a C toolchain |

## How the wrapper fits together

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
│   │   ├── ScalePill.tsx
│   │   └── ResultBridge.tsx  # mirrors calculator answers into the shell store
│   ├── hooks/                # useSettings, useWindowScale, usePlatform, useShellShortcuts, …
│   ├── lib/                  # pure logic: layout math, settings schema, Tauri bridge, presets
│   └── styles/               # theme.css (tokens), shell.css (chrome), abicus.css (stage overrides)
├── vite/upstream-assets.ts   # serves/emits upstream fonts without copying them
├── src-tauri/
│   ├── src/lib.rs            # builder: plugins, tray, close handling, Linux startup guards
│   ├── src/commands.rs       # settings, platform info, shortcut, safe rendering, close request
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

## The resizing and scaling model

The calculator's natural box is **416 × 616** logical pixels (5 columns × 8 rows of 48px keys, 8px
gaps, a 128px screen and 16px page padding). `computeLayout()` in `src/lib/layout.ts` fits that box
into the measured stage area:

```text
scale = clamp(min(width / 416, height / 616), 0.4, 3)
```

That is the whole model. The calculator never reflows, never scrolls and never zooms: it only gets
bigger or smaller, and the window is kept on its shape so nothing ends up letterboxed.

- **The window follows the calculator, live.** The window is held to
  `client_width : client_height − header = 416 : 616`, corrected *while* you drag rather than after it
  settles, so the calculator scales in step with the pointer and the window never jumps afterwards.
  - On Windows, `src-tauri/src/aspect_win.rs` subclasses the window procedure and rewrites the
    rectangle in `WM_SIZING`, before Windows applies it: one size per mouse move, nothing to correct
    one frame later. The edge you drag leads; the other dimension is derived.
  - Everywhere (and on Windows as a fallback for restores and presets), `src-tauri/src/aspect.rs`
    corrects the size on each `Resized` event. The correction is skipped while maximised.
- **Edge/corner resizing.** Frameless GTK windows are not reliably hit-tested by the window manager,
  so `ResizeHandles.tsx` renders invisible 6px edge and 12px corner zones (plus a visible bottom-right
  grip) that call `startResizeDragging()`. That maps to `gtk_window_begin_resize_drag` on Linux and
  `WM_NCLBUTTONDOWN` on Windows — every edge works on both platforms.
- **The way out.** A user who prefers their window manager's borders can enable
  *Use native system titlebar*; the shell then hands decoration back to the OS.

Resize observations are coalesced through `requestAnimationFrame` and settings writes are debounced,
which keeps WebKitGTK from stuttering during a drag.

## Controls

| Area | Control | Action |
| --- | --- | --- |
| Title bar | Scale pill | Read-only: the current fit (resize the window to change it) |
| Title bar | 📌 | Always on top |
| Title bar | 📋 | Copy the last result (`Ctrl+Shift+C`) |
| Title bar | ⚙ | Settings popover |
| Title bar | Double-click (custom chrome) | Maximise / restore |
| Anywhere | `Ctrl+Shift+C` | Copy the last result |
| Anywhere | `Esc` | Close the settings popover |
| Global | `Ctrl+Alt+A` (configurable) | Summon / hide the window |

## Settings

| Setting | Default | Effect | Notes |
| --- | --- | --- | --- |
| Window size presets | — | Mini / Standard / Large (320 / 430 / 720 wide) | Height follows the aspect ratio |
| Always on top | off | `setAlwaysOnTop` | Wayland compositors may ignore it; the UI says so |
| Window opacity | 100% | Shell alpha over a transparent window, 60–100% | Needs a compositor on Linux |
| Native system titlebar | off | `decorations: true` | For tiling WMs / purists |
| Remember size & position | on | `tauri-plugin-window-state` | Stored per monitor layout |
| Close button | Quit | Quit vs. minimise to tray | Also applies to the OS close button |
| Theme | System | Light/dark shell chrome | Abicus itself stays light |
| Summon shortcut | `Ctrl+Alt+A` | Global hotkey | Wayland needs the XDG GlobalShortcuts portal |
| Safe rendering mode | off | `WEBKIT_DISABLE_DMABUF_RENDERER=1` at next start | NVIDIA + Wayland flicker/crashes |

## Platform notes

| Concern | Windows (WebView2) | Linux (WebKitGTK, X11/Wayland) |
| --- | --- | --- |
| Drag & resize | `data-tauri-drag-region` + `startResizeDragging` | Same, and the DOM handles are *required* for undecorated windows |
| Always on top | Native | Works on X11; Wayland may ignore it — detected and surfaced in the UI |
| Opacity | Transparent window + composited WebView2 | Compositor dependent; artifacts are guarded by the safe-rendering flag |
| Tray | Notification area | `libayatana-appindicator` / StatusNotifierItem; missing tray never blocks startup |
| Pinch zoom | Disabled by the shell | WebKitGTK zoom gestures are swallowed (`Ctrl`+wheel handler) |

## Releases and packaging

Releases are cut from tags — pushing `v1.0.0` publishes `1.0.0`, and the workflow can also be started
by hand with a version input (empty input = next patch after the newest tag). Ordinary pushes to `main`
never publish; they only run CI. `.github/workflows/release.yml` has three stages:

1. **version** — resolves the version from the pushed tag, the dispatch input, or the newest tag + 1
   (`1.0.0` when nothing is tagged yet), and refuses to reuse an existing tag.
2. **windows / linux** — build `msi` + `nsis` and `appimage` + `deb` + `rpm`, then package the
   no-installer build: a zipped folder on Windows (`scripts/package-portable.ps1`) and a tarball on
   Linux (`scripts/package-portable.sh`).
3. **release** — writes the new `CHANGELOG.md` section from the commits since the previous tag
   (`scripts/changelog.mjs`), stamps the version into `package.json`, `tauri.conf.json`, `Cargo.toml`,
   `Cargo.lock` and `package-lock.json` (`scripts/set-version.mjs`), commits `chore(release): vX.Y.Z`,
   tags it, pushes, and publishes the GitHub release with every asset plus `SHA256SUMS.txt`.

| Platform | Assets |
| --- | --- |
| Windows | `.msi`, NSIS `.exe`, `AbicusDesktop_<ver>_windows-x64_portable.zip` |
| Linux | `.AppImage`, `.deb`, `.rpm`, `abicus-desktop_<ver>_linux-x64_portable.tar.gz` |

Doing it by hand is the same three scripts:

```bash
npm run set-version -- 1.1.0
npm run changelog -- --version 1.1.0 --previous v1.0.0
npm run portable -- 1.1.0          # Windows zip; npm run portable:linux -- 1.1.0 on Linux
```

`flatpak/fi.abicus.desktop.yml` is an optional from-source manifest for local builds; it is
deliberately not Flathub-shaped because it runs `npm ci` and `cargo build` inside the sandbox.

## Verifying on Linux

`npm run verify:linux` (`scripts/verify-linux.sh`, add `--release` for the production build) checks the
GTK/WebKitGTK toolchain, builds the frontend and the Rust binary, launches the app on a private Xvfb
display with software GL, waits for the window, screenshots it and fails unless the window is at least
400 × 600 **and** actually painted.

On Windows the same check runs inside WSL:

```bash
wsl -d Ubuntu -- bash -lc 'cd ~/abicus-desktop && bash scripts/verify-linux.sh'
```

Validated: Ubuntu 26.04 on WSL2, WebKitGTK 2.52.6, window 416 × 648, 1 473 unique colours in the
capture — the keypad, title bar and scale readout all render, and the calculator fills the window.

![Abicus Desktop on Linux, rendered under Xvfb with software GL](docs/screenshot-linux.png)

## Syncing upstream

```bash
npm run upstream:status    # pinned commit, branch and clean/dirty state
npm run upstream:update    # fast-forward the submodule to upstream master
```

If upstream changes its entry points, update the imports in `src/main.tsx` / `src/shell/DesktopShell.tsx`
and the selectors in `src/styles/abicus.css` — never patch files under `upstream/`.

## Troubleshooting

- **Blank window in `npm run desktop`** — the dev server must be reachable at `127.0.0.1:1420`; the
  Vite config uses `strictPort`, so a stale port-1420 process will break startup.
- **`Failed to setup app: Access is denied. (os error 5)` on Windows** — WebView2 cannot create the
  window when the debug executable lives under a synced or ACL-restricted folder (a synced `Documents`
  directory, an agent sandbox). Run `npm run dev:windows` instead: it builds into
  `%LOCALAPPDATA%\abicus-desktop-target` and works from any checkout. Installed builds are unaffected.
- **Missing font metrics** — Abicus references `/src/assets/fonts/*` by absolute URL; `vite/upstream-assets.ts`
  serves those in dev and emits them into `dist` on build.
- **Flicker while resizing on Linux + NVIDIA/Wayland** — enable *Safe rendering mode* and restart.
- **No tray icon on Linux** — install `libayatana-appindicator3-1` (or your distro's equivalent).
- **Tray "Always on Top" out of sync** — the tray menu writes the setting back through the same store
  the popover reads, so both stay consistent; if the OS refused the change the popover shows the
  permission note.

## License

MIT — see [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). Abicus itself is MIT-licensed and © Digabi;
IBM Plex Sans Condensed and Jost are under the SIL Open Font License.
