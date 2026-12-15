#!/usr/bin/env node
/**
 * Builds the static `latest.json` consumed by tauri-plugin-updater from the
 * signed release artifacts.
 *
 *   node scripts/updater-manifest.mjs --version 1.1.0 --notes-file release-notes.md --dir dist/artifacts
 *
 * Only bundle types that can actually install themselves in place are listed:
 * NSIS (per-user, silent) on Windows and AppImage/deb/rpm on Linux. MSI and
 * portable builds have no entry, so the updater reports them as unsupported
 * instead of downloading an artifact that would not install cleanly. The keys
 * include the bundle type because the plugin prefers `{os}-{arch}-{installer}`
 * and otherwise falls back to `{os}-{arch}`.
 */

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const argv = process.argv.slice(2);
const arg = (name, fallback = "") => {
  const index = argv.indexOf(`--${name}`);
  return index >= 0 && argv[index + 1] ? argv[index + 1] : fallback;
};

const version = arg("version");
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error("usage: node scripts/updater-manifest.mjs --version <major.minor.patch> [--notes-file <file>] [--dir <dir>]");
  process.exit(1);
}

const root = resolve(import.meta.dirname, "..");
const dir = resolve(root, arg("dir", "dist/artifacts"));
const notesFile = arg("notes-file");
const repo = process.env.GITHUB_REPOSITORY || "FlamingWater35/abicus-desktop";
const baseUrl = `https://github.com/${repo}/releases/download/v${version}`;
const notes = notesFile ? readFileSync(resolve(root, notesFile), "utf8").trim() : "";

const artifacts = readdirSync(dir);
const targets = [
  { key: "windows-x86_64-nsis", pattern: /^Abicus_.*_x64-setup\.exe$/, required: true },
  { key: "linux-x86_64-appimage", pattern: /^Abicus_.*_amd64\.AppImage$/, required: true },
  { key: "linux-x86_64-deb", pattern: /^Abicus_.*_amd64\.deb$/, required: false },
  { key: "linux-x86_64-rpm", pattern: /^Abicus-.*x86_64\.rpm$/, required: false },
];

const platforms = {};
for (const target of targets) {
  const file = artifacts.find(name => target.pattern.test(name));
  const signature = file && existsSync(resolve(dir, `${file}.sig`)) ? readFileSync(resolve(dir, `${file}.sig`), "utf8").trim() : "";

  if (!file || !signature) {
    if (target.required) {
      console.error(`updater-manifest: missing signed artifact for ${target.key} (${target.pattern}) in ${dir}`);
      process.exit(1);
    }
    console.warn(`updater-manifest: skipping ${target.key} (no signed artifact)`);
    continue;
  }

  platforms[target.key] = {
    signature,
    url: `${baseUrl}/${encodeURIComponent(file)}`,
  };
  console.log(`updater-manifest: ${target.key} -> ${file}`);
}

const manifest = {
  version,
  notes,
  pub_date: new Date().toISOString(),
  platforms,
};

const manifestPath = resolve(dir, "latest.json");
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`updater-manifest: wrote ${manifestPath}`);
