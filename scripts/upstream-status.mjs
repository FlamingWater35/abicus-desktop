#!/usr/bin/env node
/**
 * Prints the pinned upstream revision and whether the submodule is clean.
 * Used by `npm run upstream:status`, the README and CI logs.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const submodule = path.join(root, "upstream", "abicus");

function git(args, cwd) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

try {
  const sha = git(["rev-parse", "HEAD"], submodule);
  const short = sha.slice(0, 7);
  const subject = git(["log", "-1", "--pretty=%s"], submodule);
  const date = git(["log", "-1", "--pretty=%cs"], submodule);
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"], submodule);
  let dirty = "";
  try {
    dirty = git(["status", "--porcelain"], submodule);
  } catch {
    /* ignore */
  }

  const version = JSON.parse(readFileSync(path.join(submodule, "package.json"), "utf8")).version;

  console.log(`upstream/abicus  ${short}  (${branch}, ${date})`);
  console.log(`version          ${version}`);
  console.log(`commit           ${subject}`);
  console.log(`worktree         ${dirty ? "DIRTY — submodule has local changes" : "clean"}`);
  console.log(`\nPin: git submodule update --init upstream/abicus`);
  console.log(`Bump: git submodule update --remote upstream/abicus && git commit -m "chore(upstream): bump abicus"`);
} catch (error) {
  console.error("upstream submodule is not initialised. Run: git submodule update --init --recursive");
  console.error(String(error?.stderr ?? error));
  process.exitCode = 1;
}
