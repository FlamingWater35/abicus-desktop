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
- [🛠️ Troubleshooting](#️-troubleshooting)
- [🙏 Credits](#-credits)
- [🪪 License](#-license)

---

## ✨ About & Key Features

> **Abicus is the calculator; this repository is the desktop.** The upstream calculator is pulled in
> as a git submodule and built unmodified; everything else is the native shell around it.

- **Resize the window, the calculator follows** — the window keeps the calculator's proportions as
  you drag, from any edge or corner, so the keys always fill the window with no empty strips.
- **One size control, no zoom** — resizing the window is the only way to change the calculator's
  size; it stays sharp at every scale.
- **Native chrome** — a slim 32 px title bar with scale readout, pin, copy-last-result, settings and
  window buttons, plus a system tray and a configurable global summon shortcut (`Ctrl+Alt+A`).
- **Window options** — always-on-top, adjustable opacity (60–100%), light/dark theme, native system
  titlebar for tiling-WM users, size presets and persisted size/position.
- **English and Finnish** — the desktop shell follows the system language automatically (Finnish
  and English are supported; any other system language falls back to English), and Appearance has
  a manual language choice.
- **Stays up to date** — checks GitHub Releases in the background; when a new version is found the
  settings gear gets a dot. Open Settings to download it with live progress, confirm the restart and
  let the app update and relaunch itself silently.
- **Windows and Linux** — MSI/NSIS installers and a portable zip on Windows; AppImage, `.deb`,
  `.rpm` and a portable tarball on Linux. Releases are built by CI from tags.

---

## ⚙️ Settings Reference

All settings live in the **⚙ Settings** popover and persist across restarts.

<details>
<summary><strong>📋 Click to expand the full settings table</strong></summary>

<br>

| Setting | Default | Description |
| :--- | :--- | :--- |
| **Window size presets** | — | **Mini** (320 wide), **Standard** (430), **Large** (720). Height follows the proportions. |
| **Always on top** | off | Keeps the window above other apps. Wayland compositors may ignore it; the UI says so. |
| **Window opacity** | 100% | Shell transparency, 60–100% in 5% steps. Needs a compositor on Linux. |
| **Use native system titlebar** | off | Lets the OS draw the frame. A slim header with the scale and tools stays. |
| **Remember size & position** | on | Restores the window's size and monitor position on restart. |
| **Close button** | Quit | Quit, or hide to the system tray. Also applies to the OS close button. |
| **Theme** | System | Light / dark shell chrome; Abicus itself stays light. |
| **Language** | System | Shell UI language. **System** follows the OS locale and shows what it resolved to; Finnish and English are supported, everything else falls back to English. |
| **Summon shortcut** | `Ctrl+Alt+A` | Global show/hide hotkey; **Set** / **Off** to change or disable. |
| **Safe rendering mode** | off | Linux only. Fixes NVIDIA + Wayland flicker; takes effect after a restart. |
| **Updates** | auto | Checks for a newer release shortly after launch and shows an update button, download progress and restart confirmation. |

</details>

### Title bar & shortcuts

| Control | Action |
| :--- | :--- |
| Scale readout | Current size; resize the window to change it |
| 📌 / 📋 / ⚙ | Always-on-top / copy last result / settings (a dot on ⚙ means an update is available) |
| Minimise, ✕ | Window buttons (hidden when the native titlebar is on) |
| Double-click title bar | Maximise / restore |
| `Ctrl+Shift+C` | Copy the last result |
| `Esc` | Close the settings popover |
| `Ctrl+Alt+A` | Show / hide the window (global, configurable) |

**Linux notes:** Wayland may block always-on-top and global shortcuts; opacity needs a running
compositor; a tray icon needs `libayatana-appindicator3`.

---

## 🚀 Quick Setup

### 📦 Pre-built Releases (Recommended)

Each release on the Tags/Releases page attaches these assets plus `SHA256SUMS.txt`:

| File | Platform | What it is |
| :--- | :--- | :--- |
| `Abicus_<version>_x64-setup.exe` | Windows | NSIS installer (per-user, no admin rights) |
| `Abicus_<version>_x64_en-US.msi` | Windows | MSI installer |
| `AbicusDesktop_<version>_windows-x64_portable.zip` | Windows | Portable folder: unzip and run |
| `Abicus_<version>_amd64.AppImage` | Linux | AppImage — one executable file |
| `Abicus_<version>_amd64.deb` | Linux | Debian / Ubuntu package |
| `Abicus-<version>-1.x86_64.rpm` | Linux | Fedora / RHEL package |
| `abicus-desktop_<version>_linux-x64_portable.tar.gz` | Linux | Portable folder: untar and run |

**Requirements:** Windows 10/11 x64 with the WebView2 runtime, or Linux x64 with WebKitGTK 4.1 and
GTK 3.

**Automatic updates:** the NSIS setup `.exe` and the Linux AppImage / `.deb` / `.rpm` packages update
themselves from **Settings → Updates**. The MSI and portable packages are not in the update manifest;
download their newest build from the Releases page instead. Self-updating a portable folder is not
implemented: a portable build is not a Tauri bundle (no installer to run in place), so it would need
a separate archive-replacement helper, which is outside the signed updater the app ships with.

### 💻 Development Setup (From Source)

*Requires Node.js ≥ 22, Rust ≥ 1.77 (stable) and npm.*

```bash
git clone <this repository>
cd abicus-desktop
git submodule update --init --recursive   # required: fetches upstream Abicus
npm install
npm run desktop                           # native app with hot reload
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
npm run verify:linux                         # Linux build + launch check under Xvfb
```

Pushing a `v1.0.0` tag publishes `1.0.0`; a manual dispatch takes an optional version input (empty =
next patch after the newest tag). By hand:

```bash
npm run set-version -- 1.1.0
npm run changelog -- --version 1.1.0 --previous v1.0.0
```

---

## 🎯 Usage Examples

1. **Start the app** — it opens at 416 × 648, exactly 100%.
2. **Resize from any edge or corner.** The calculator follows the pointer continuously and the
   window stays in proportion; nothing jumps when you let go.
3. **Pick a preset** (Mini / Standard / Large) for a known size, or pin the window with 📌 and lower
   opacity to float it over a textbook.
4. **Compute normally** — Abicus's own input and accessibility behaviour is untouched. 📋 or
   `Ctrl+Shift+C` copies the last result without selecting text.
5. **Customise** via ⚙: native titlebar, theme, close-to-tray, summon shortcut.

---

## 🛠️ Troubleshooting

- **Blank window / port 1420 in use** — the dev server needs port 1420 free. If Vite reports another
  dev process that isn't running, start Vite with `npx vite --bypass-lock`.
- **`Failed to setup app: Access is denied. (os error 5)` (Windows)** — run `npm run dev:windows`;
  the debug build must not live under a synced or ACL-restricted folder.
- **Missing fonts** — run `git submodule update --init --recursive`.
- **Flicker on Linux + NVIDIA/Wayland** — enable *Safe rendering mode* and restart.
- **No tray icon on Linux** — install `libayatana-appindicator3-1`.

---

## 🙏 Credits

- **[Abicus](https://github.com/digabi/abicus)** by **Digabi** — the calculator, MIT licensed.
- **[Tauri v2](https://tauri.app/)** — the native runtime and window integration.
- **IBM Plex Sans Condensed** and **Jost** — the calculator fonts, SIL Open Font License 1.1.

## 🪪 License

[![GitHub](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

MIT — see [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). Abicus itself is MIT-licensed and © Digabi;
the fonts are under the SIL Open Font License. Abicus Desktop is an independent shell and not
affiliated with Digabi.
