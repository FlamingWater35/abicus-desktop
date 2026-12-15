#!/usr/bin/env node
/**
 * Writes a release version into every place that ships it.
 *
 *   node scripts/set-version.mjs 1.0.1
 *
 * package.json drives the npm metadata, src-tauri/tauri.conf.json names the
 * installers and the WebView2/appdata folders, Cargo.toml stamps the binary and
 * Cargo.lock keeps the lockfile consistent with it. The root version in
 * package-lock.json is patched too, so `npm ci` needs no follow-up.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const version = process.argv[2];

if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error("usage: node scripts/set-version.mjs <major.minor.patch>");
  process.exit(1);
}

const root = resolve(import.meta.dirname, "..");

function patch(file, replacer) {
  const path = resolve(root, file);
  if (!existsSync(path)) {
    console.log(`${file} -> skipped (absent)`);
    return;
  }
  const before = readFileSync(path, "utf8");
  const after = replacer(before);
  if (after === before) {
    // Re-running a release for the version the repository already carries must
    // succeed: the tag-driven workflow calls this with the tag's version, and
    // the bump commit is created only when something actually changed.
    console.log(`${file} -> already ${version}`);
    return;
  }
  writeFileSync(path, after);
  console.log(`${file} -> ${version}`);
}

const firstVersionField = text => {
  const pattern = /("version":\s*")[^"]+(")/;
  if (!pattern.test(text)) throw new Error("no version field");
  return text.replace(pattern, `$1${version}$2`);
};

patch("package.json", firstVersionField);
patch("src-tauri/tauri.conf.json", firstVersionField);
patch("package-lock.json", text =>
  // Root version appears twice: the document header and packages[""].
  text.replace(/("version":\s*")[^"]+(")/, `$1${version}$2`).replace(/(packages":\s*{\s*"":\s*{[^}]*?"version":\s*")[^"]+(")/s, `$1${version}$2`),
);
patch("src-tauri/Cargo.toml", text => {
  if (!/^version = "[^"]+"$/m.test(text)) throw new Error("no package version line");
  return text.replace(/^version = "[^"]+"$/m, `version = "${version}"`);
});
patch("src-tauri/Cargo.lock", text => {
  const pattern = /(name = "abicus-desktop"\nversion = ")[^"]+(")/;
  if (!pattern.test(text)) throw new Error('no `name = "abicus-desktop"` package entry');
  return text.replace(pattern, `$1${version}$2`);
});
