# Builds the no-installer, single-directory Windows package.
#
#   powershell -File scripts/package-portable.ps1 -Version 1.0.0
#
# Prerequisite: the Tauri build produced src-tauri/target/release/abicus-desktop.exe.
# Output: dist/artifacts/AbicusDesktop_<version>_windows-x64_portable.zip

[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Version,
  [string]$ExePath = "",
  [string]$OutputDir = ""
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
if (-not $ExePath) { $ExePath = Join-Path $root "src-tauri\target\release\abicus-desktop.exe" }
if (-not $OutputDir) { $OutputDir = Join-Path $root "dist\artifacts" }

$exe = Get-Item $ExePath -ErrorAction SilentlyContinue
if (-not $exe) {
  throw "Release executable not found at $ExePath. Run 'npx tauri build' first."
}

$name = "AbicusDesktop_${Version}_windows-x64_portable"
$stage = Join-Path $env:TEMP $name
$zip = Join-Path $OutputDir "$name.zip"

New-Item -ItemType Directory -Force $OutputDir | Out-Null
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force $stage | Out-Null

Copy-Item $exe.FullName (Join-Path $stage "abicus-desktop.exe") -Force
foreach ($extra in @("LICENSE", "NOTICE.md")) {
  $source = Join-Path $root $extra
  if (Test-Path $source) { Copy-Item $source (Join-Path $stage $extra) -Force }
}

$readme = @"
Abicus Desktop $Version — Windows x64 (portable)

1. Keep this whole folder together and run abicus-desktop.exe.
2. Windows 10/11 ships the Microsoft Edge WebView2 Runtime the app needs.
   If the window stays empty, install it from
   https://developer.microsoft.com/microsoft-edge/webview2/
3. Nothing is installed: no registry entries, no admin rights, no uninstaller.
   Deleting the folder removes the app.

Settings and window state live in %APPDATA%\fi.abicus.desktop and can be reset
from Settings -> General inside the app.

The MSI/NSIS installers on the release page do the same thing with Start-menu
entries and an uninstaller.
"@
Set-Content -Path (Join-Path $stage "README.txt") -Value $readme -Encoding UTF8

if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zip -CompressionLevel Optimal
Remove-Item $stage -Recurse -Force

Write-Host "Portable package: $zip"
Write-Host ("Size: {0:N1} MB" -f ((Get-Item $zip).Length / 1MB))
