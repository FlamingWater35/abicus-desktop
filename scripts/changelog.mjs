#!/usr/bin/env node
/**
 * Turns the commits since the last release into a CHANGELOG entry and the
 * GitHub release notes.
 *
 *   node scripts/changelog.mjs --version 1.0.1 --previous v1.0.0
 *
 * Writes the entry into CHANGELOG.md (idempotent: an existing section for the
 * same version is reused, which is how the hand-written 1.0.0 entry survives the
 * first automated release) and the section body into release-notes.md.
 *
 * Commits are grouped by their Conventional Commit type:
 *   feat -> Added, fix -> Fixed, perf/refactor -> Changed,
 *   docs/build/ci/chore/test -> Maintenance.
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const argv = process.argv.slice(2);
const arg = (name, fallback = "") => {
  const index = argv.indexOf(`--${name}`);
  return index >= 0 && argv[index + 1] ? argv[index + 1] : fallback;
};

const version = arg("version");
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error("usage: node scripts/changelog.mjs --version <major.minor.patch> [--previous vX.Y.Z]");
  process.exit(1);
}

const root = resolve(import.meta.dirname, "..");
const changelogPath = resolve(root, "CHANGELOG.md");
const notesPath = resolve(root, arg("notes", "release-notes.md"));
const date = arg("date", new Date().toISOString().slice(0, 10));
// Escape hatch for tests and for environments where spawning git is blocked:
// a file of `subject|sha` lines takes precedence over reading the repository.
const commitsFile = arg("commits-file");

const SECTIONS = [
  { key: "Added", heading: "### Added", types: ["feat"] },
  { key: "Fixed", heading: "### Fixed", types: ["fix", "hotfix"] },
  { key: "Changed", heading: "### Changed", types: ["perf", "refactor", "style", "revert"] },
  { key: "Maintenance", heading: "### Maintenance", types: ["docs", "build", "ci", "chore", "test", "other"] },
];

function git(args, fallback = "") {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  } catch {
    return fallback;
  }
}

const previous = arg("previous", git(["describe", "--tags", "--abbrev=0", "HEAD"]));
const range = previous ? `${previous}..HEAD` : "HEAD";

// `%s` subject, `%h` short sha; no merge commits. An empty log is legitimate
// (a release made of merge commits only), but a failure to run git is not: that
// would publish an empty changelog for real changes.
let log;
if (commitsFile) {
  log = readFileSync(resolve(root, commitsFile), "utf8").trim();
} else {
  try {
    log = execFileSync("git", ["log", range, "--no-merges", "--pretty=format:%s|%h"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
  } catch (error) {
    console.error(`could not read git history (${error.message}); pass --commits-file for an offline build`);
    process.exit(1);
  }
}
const commits = log
  .split("\n")
  .map(line => line.trim())
  .filter(Boolean)
  .map(line => {
    const [subject, sha = ""] = line.split("|");
    const match = /^(\w+)(?:\(([^)]+)\))?!?:\s*(.+)$/.exec(subject);
    return match
      ? { type: match[1].toLowerCase(), scope: match[2] ?? "", text: match[3], sha }
      : { type: "other", scope: "", text: subject, sha };
  })
  // The release commit itself is noise in its own changelog.
  .filter(commit => !(commit.type === "chore" && commit.scope === "release"));

const grouped = new Map(SECTIONS.map(section => [section.key, []]));
for (const commit of commits) {
  const section = SECTIONS.find(candidate => candidate.types.includes(commit.type));
  const bucket = section ? grouped.get(section.key) : null;
  if (bucket) {
    const scope = commit.scope ? `**${commit.scope}:** ` : "";
    bucket.push(`- ${scope}${commit.text} (${commit.sha})`);
  }
}

const bullets = SECTIONS.map(section => ({ ...section, items: grouped.get(section.key) }));
const body = bullets
  .filter(section => section.items.length > 0)
  .map(section => `${section.heading}\n\n${section.items.join("\n")}`)
  .join("\n\n");

const emptyBody = previous ? "Maintenance or packaging changes only." : "Initial release.";
const entry = `## ${version} — ${date}\n\n${body || emptyBody}\n`;

let changelog = readFileSync(changelogPath, "utf8");
const heading = new RegExp(`^## ${version.replace(/\./g, "\\.")} — .+$`, "m");

if (heading.test(changelog)) {
  // Reuse the curated section (first release) and refresh its date line.
  const start = changelog.search(heading);
  const next = changelog.indexOf("\n## ", start + 1);
  const original = changelog.slice(start, next === -1 ? undefined : next);
  const section = original.trimEnd().replace(heading, `## ${version} — ${date}`);
  if (section !== original.trimEnd()) {
    changelog =
      changelog.slice(0, start) +
      section +
      (next === -1 ? "\n" : "\n\n" + changelog.slice(next + 1));
    writeFileSync(changelogPath, changelog);
  }
  console.log(`CHANGELOG.md: reusing the existing ${version} section`);
  writeFileSync(notesPath, `${section}\n`);
} else {
  const marker = changelog.indexOf("\n## ");
  const head = marker === -1 ? changelog.trimEnd() : changelog.slice(0, marker).trimEnd();
  const rest = marker === -1 ? "" : changelog.slice(marker + 1);
  changelog = `${head}\n\n${entry}\n${rest}`.replace(/\n{3,}/g, "\n\n");
  writeFileSync(changelogPath, changelog);
  writeFileSync(notesPath, entry);
  console.log(`CHANGELOG.md: added ${version} (${commits.length} commits since ${previous || "the start"})`);
}

writeFileSync(
  notesPath,
  `${readFileSync(notesPath, "utf8").trimEnd()}\n\n---\n\n` +
    "Installers are attached below. The portable package is a plain directory: unzip (or untar) and run.\n" +
    "Verify the downloads against `SHA256SUMS.txt`.\n",
);

console.log(`release notes -> ${notesPath}`);
