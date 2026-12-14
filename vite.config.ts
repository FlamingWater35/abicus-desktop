import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Explicit extension: Vite 8's native config loader cannot resolve extensionless imports.
import { upstreamAssets } from "./vite/upstream-assets.ts";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const upstreamSrc = path.join(projectRoot, "upstream", "abicus", "src");
const shellSrc = path.join(projectRoot, "src");
const appVersion = (JSON.parse(readFileSync(path.join(projectRoot, "package.json"), "utf8")) as { version: string }).version;

/**
 * Version string shown by the calculator's keypad footer.
 * Abicus reads `__GIT_REF__`, so we provide our own value instead of
 * running its Vite config: the upstream commit when resolvable, else "dev".
 */
function upstreamRevision(): string {
  if (process.env.GIT_REF) return process.env.GIT_REF;
  try {
    return execFileSync("git", ["-C", path.join(projectRoot, "upstream", "abicus"), "rev-parse", "--short", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "dev";
  }
}

export default defineConfig({
  plugins: [react(), upstreamAssets()],

  resolve: {
    // Longest-prefix style aliases are declared as regexes so that
    // `#/state` never accidentally matches `@/...` and vice versa.
    alias: [
      { find: /^#\/(.*)$/, replacement: path.join(upstreamSrc, "$1") },
      { find: /^@\/(.*)$/, replacement: path.join(shellSrc, "$1") },
    ],
  },

  define: {
    __GIT_REF__: JSON.stringify(upstreamRevision()),
    __APP_VERSION__: JSON.stringify(appVersion),
  },

  // Tauri opens the window before the dev server is guaranteed to be up.
  clearScreen: false,
  server: {
    host: "127.0.0.1",
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ["**/src-tauri/**", "**/upstream/abicus/playwright/**"],
    },
  },
  envPrefix: ["VITE_", "TAURI_ENV_", "TAURI_"],

  build: {
    // WebView2 (Chromium 105+) and WebKitGTK 4.1 both handle this fine.
    target: "es2021",
    sourcemap: Boolean(process.env.TAURI_ENV_DEBUG),
    emptyOutDir: true,
  },
});
