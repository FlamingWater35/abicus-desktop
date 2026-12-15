# AGENTS.md

Working notes for AI agents (and humans) changing this repository. Product documentation lives in
[README.md](README.md); this file is about *how to work here without breaking it*.

## What this is

`abicus-desktop` is a Tauri v2 desktop shell around the upstream **Abicus** calculator. Abicus is a
React + TypeScript + Vite web app pulled in as a git submodule at `upstream/abicus` and mounted,
unmodified, inside a single webview. Everything in `src/` and `src-tauri/` is the shell: window chrome,
resize/scale behaviour, settings, tray, packaging.

**Non-goals:** reimplementing calculator logic, forking upstream, multiple webviews, mobile.

## Golden rules

1. **Never edit anything under `upstream/`.** It is a submodule pinned to a commit. Adapt through Vite
   aliases, React composition and CSS overrides (`src/styles/abicus.css`).
2. **One webview.** Do not add child webviews or a second window; the whole design depends on a single
   surface for crisp, synchronised resizing on WebView2 and WebKitGTK.
3. **Never zoom the webview, and never add a zoom control.** No `setZoom()`, no Tauri zoom APIs, no
   user-facing scale setting. The scale is a pure function of the window size in `src/lib/layout.ts`
   (`computeLayout`) and is applied as a CSS `transform` on `.stage__content`.
4. **The window follows the calculator, not the other way round.** `src-tauri/src/aspect.rs` corrects
   every resize to 416 : 616 (+ header), and on Windows `aspect_win.rs` does it inside `WM_SIZING`,
   i.e. *before* the window is resized. The calculator therefore always fills the stage; any layout
   that leaves empty space beside it is a bug, not a feature.
5. **All Tauri IPC goes through `src/lib/bridge.ts` / `src/lib/window.ts`.** They no-op when
   `isTauri` is false so `npm run dev` in a plain browser still works.
6. **Settings have two definitions.** `src/lib/settings.ts` (`Settings`, `normalizeSettings`) and
   `src-tauri/src/settings.rs` (`Settings`, `sanitized`). Change both, keep `serde(rename_all =
   "camelCase")`, and keep defaults identical to `DEFAULT_SETTINGS`.
7. **New JS → native window call = new capability entry** in `src-tauri/capabilities/default.json`.
   Missing permissions fail at runtime, not at build time.
8. **No opaque backgrounds** on `html`/`body`: the window is transparent so the opacity setting can
   reveal what is behind it.

## Commands

| Task | Command |
| --- | --- |
| Fetch upstream (first checkout) | `git submodule update --init --recursive` |
| Install JS deps | `npm install` |
| Typecheck / lint gate | `npm run typecheck` |
| Web bundle (Tailwind + fonts) | `npm run build` |
| Run the native app | `npm run desktop` (Tauri dev, port 1420 fixed) |
| Run it when the window refuses to open | `npm run dev:windows` (builds into `%LOCALAPPDATA%`) |
| Linux build + window check | `npm run verify:linux` (`--release` for the production build) |
| Portable package | `npm run portable -- <version>` / `npm run portable:linux -- <version>` |
| Bump the version / write a changelog entry | `npm run set-version -- <version>`, `npm run changelog -- --version <v> --previous <tag>` |
| Browser-only preview | `npm run dev` |
| Rust check | `cd src-tauri && cargo check` |
| Format / lint Rust | `cd src-tauri && cargo fmt --all && cargo clippy --all-targets` |
| Installers | `npm run bundle` |
| Regenerate icons | `npm run icons` (needs Python + Pillow) |
| Upstream revision / bump | `npm run upstream:status`, `npm run upstream:update` |

`npm run build` is not just a bundler run: it typechecks first and verifies that upstream fonts still
resolve through `vite/upstream-assets.ts`.

## Where to change what

| You want to… | Touch |
| --- | --- |
| Change the fit-to-window math | `src/lib/layout.ts`; `src/hooks/useWindowScale.ts` measures |
| Change how the window keeps the calculator's ratio | `src-tauri/src/aspect.rs` (all platforms, on every `Resized`) and `src-tauri/src/aspect_win.rs` (`WM_SIZING` interception) |
| Add a title bar control | `src/components/TitleBar.tsx` + `src/styles/shell.css`; wire the handler in `src/shell/DesktopShell.tsx` |
| Add a setting | the two `Settings` schemas, `src/components/SettingsPopover.tsx`, and *if native* a command in `src-tauri/src/commands.rs` |
| Change window behaviour (close, tray, decorations) | `src-tauri/src/lib.rs`, `commands.rs`, `tray.rs` |
| Adjust how the calculator sits in the stage | `src/styles/abicus.css` (selectors only, never upstream files) |
| Change chrome colours | `src/styles/theme.css` (`--shell-*` tokens) |
| Add a bundle target / metadata | `src-tauri/tauri.conf.json`, `packaging/`, `.github/workflows/release.yml` |

## Invariants worth knowing

- `BASE_SIZE = 416 × 616` in `src/lib/constants.ts` is derived from the upstream layout (5×8 key grid,
  48px keys, 8px gaps, 128px screen, 16px padding). If upstream changes the keypad, recompute it — every
  fit calculation depends on it.
- **z-index ladder:** resize handles `30` → popover backdrop `40` → popover `50` → toast `60`. The title
  bar sits below the handles so edge drags work over the chrome.
- **Drag regions:** `data-tauri-drag-region` belongs on the bar and its inert children only. Interactive
  children must not carry it, or clicks become drags.
- **There is no second resize behaviour.** The calculator only scales; the shell never changes the upstream
  flex layout. If you are tempted to add an "expand the display" mode, remember that the window aspect
  lock exists precisely so the calculator fills the window — a flexible display region would break it.
- **Font URLs** are absolute (`/src/assets/fonts/...`) in the upstream stylesheet. The Vite plugin serves
  them in dev and emits them into `dist`; do not copy fonts into the repository.
- **Window state** is handled by `tauri-plugin-window-state`; `rememberBounds` only changes the flags
  computed in `run()` before the builder starts, so it is read through `settings::load_early()`.
- **Close flow** is centralised: the shell's ✕ calls the `request_close` command, and the
  `CloseRequested` handler applies the same `closeBehavior`. Do not call `window.close()` directly.

## Verification (definition of done)

Run in this order; all must pass before claiming a change works:

```bash
npm run typecheck      # TS strict: noUncheckedIndexedAccess, noUnusedLocals
npm run build          # Vite: Tailwind scan, upstream fonts emitted under dist/src/assets
cd src-tauri && cargo fmt --all -- --check && cargo clippy --all-targets -- -D warnings
npm run desktop        # manual: resize all 8 edges, settings, tray, close
```

Manual checklist on a real desktop session:

1. Drag every edge and corner; no flicker, no gaps, scale follows the window.
2. Drag a corner: the window keeps the calculator's ratio *during* the drag — no strip appears on any
   side, and nothing moves when you let go.
3. Double-click the title bar to maximise, then restore: still no letterboxing.
4. Toggle *Native system titlebar*; window buttons hide and the WM frame returns.
5. Copy the last result (button + `Ctrl+Shift+C`), verify clipboard contents.
6. Quit with the ✕ and with the tray menu; confirm close behaviour setting is respected.
7. Linux/Wayland only: check the always-on-top note, tray presence and safe-rendering toggle.

Changes that touch Linux behaviour, bundling or the Rust side also need a real Linux run:

```bash
npm run verify:linux            # Xvfb + software GL: builds, launches, screenshots, asserts the window painted
wsl -d Ubuntu -- bash -lc 'cd ~/abicus-desktop && bash scripts/verify-linux.sh'
```

## Releases

- **Only a `v*` tag or a manual dispatch publishes.** `ci.yml` runs on pushes and pull requests and
  never releases; `release.yml` runs on tags and on `workflow_dispatch` with an optional version input.
- **Never bump versions by hand** in one file only: `npm run set-version -- X.Y.Z` writes
  `package.json`, `package-lock.json`, `tauri.conf.json`, `Cargo.toml` and `Cargo.lock` together.
- **`CHANGELOG.md` is generated** by `scripts/changelog.mjs` from the commits since the previous tag,
  grouped into Added/Fixed/Changed/Maintenance. The hand-written `1.0.0` entry is reused when it already
  exists, so the first release keeps its curated text.
- **Portable builds are part of every release**: `scripts/package-portable.ps1` (Windows zip) and
  `scripts/package-portable.sh` (Linux tarball). They are plain directories, no installer.
- `dist/artifacts/` and `release-notes.md` are build outputs of the release job — never commit them.

## Upstream sync

```bash
npm run upstream:status                 # record the pinned commit
git submodule update --remote upstream/abicus
git diff --submodule=log -- upstream/abicus   # review what changed in Abicus
npm run typecheck && npm run build && npm run desktop
git commit -m "chore(upstream): bump abicus to <sha>"
```

Then verify the three integration points still hold: the imports in `src/main.tsx` and
`src/shell/DesktopShell.tsx` (`#/app`, `#/state`, `#/error-boundary`, `#/main.css`), the Tailwind theme
variables used by `src/styles/abicus.css`, and the `__GIT_REF__` define in `vite.config.ts`.

## Environment quirks (Windows sandbox, DSH)

- **git over HTTPS** can fail with `schannel: AcquireCredentialsHandle failed: SEC_E_NO_CREDENTIALS`.
  Use the OpenSSL backend for network commands: `git -c http.sslBackend=openssl ...`, or point
  `GIT_CONFIG_GLOBAL` at a config file containing `[http]\nsslBackend = openssl`.
- **npm** may be blocked writing to the user cache; set `npm_config_cache` to a directory inside the
  workspace (`.npm-cache/`, already gitignored).
- **Cargo** downloads need network access to crates.io; if a sandbox blocks schannel, run the cargo
  command with full access. `cargo check` is the fastest signal (no linking).
- **The window may not open from this folder.** When the debug executable lives under a synced or
  ACL-restricted directory (a synced `Documents` folder, or an agent sandbox), `tauri dev` dies with
  `Failed to setup app: Access is denied. (os error 5)` while WebView2 creates the window. Build
  outside the repository instead: `npm run dev:windows` (`scripts/dev-windows.ps1` sets
  `CARGO_TARGET_DIR` to `%LOCALAPPDATA%\abicus-desktop-target`). Release builds are unaffected.
- Native builds need MSVC + WebView2 on Windows and `libwebkit2gtk-4.1-dev` on Linux.

## Style

- TypeScript: 2 spaces, strict mode, prefer pure helpers in `src/lib/*` over logic in components;
  comments explain *why*, not *what*.
- React: function components, hooks in `src/hooks/*`, no class components, no global mutable state
  except the explicit store in `src/lib/stores.ts`.
- Rust: `rustfmt` defaults (4 spaces), no `unwrap()` on user-facing paths — log and degrade.
- Commits: Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`); scope by area
  (`feat(shell):`, `fix(linux):`).
