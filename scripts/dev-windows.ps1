# Runs `tauri dev` with the Rust build output outside the project directory.
#
# Why: on Windows the app window cannot be created — WebView2 fails with
# "Failed to setup app: Access is denied. (os error 5)" — when the debug
# executable lives under a synced or ACL-restricted project folder (a synced
# Documents folder, or a sandboxed agent workspace). Installed builds are
# unaffected. Building into %LOCALAPPDATA% sidesteps the ACL without moving the
# repository, so the window appears and `npm run desktop` stays usable
# everywhere else.
#
# Usage: npm run desktop:windows   (PowerShell script; Windows only)

[CmdletBinding()]
param(
  [string]$TargetDir = (Join-Path $env:LOCALAPPDATA "abicus-desktop-target")
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

New-Item -ItemType Directory -Force $TargetDir | Out-Null
$env:CARGO_TARGET_DIR = $TargetDir
Write-Host "Building into $TargetDir"

Push-Location $root
try {
  # tauri dev reads CARGO_TARGET_DIR from the environment it inherits.
  npx tauri dev
} finally {
  Pop-Location
}
