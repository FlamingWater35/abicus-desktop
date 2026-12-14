import { createReadStream, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/**
 * Abicus' stylesheet references its fonts with an absolute, non-bundled URL:
 *
 *     url("/src/assets/fonts/IBMPlexSansCondensed-Medium.ttf")
 *
 * The wrapper must not edit upstream files, so this plugin keeps that URL
 * working without copying binaries into the repository:
 *
 * - dev: serve `/src/assets/**` straight from the upstream checkout.
 * - build: emit the same files under `/src/assets/**` in the bundle, so the
 *   untouched CSS URL resolves inside the packaged app too.
 *
 * Assets referenced by the upstream bundle itself (SVG imports) are handled
 * by Vite normally and are not affected.
 */
const UPSTREAM_ASSETS = [
  "fonts/IBMPlexSansCondensed-Medium.ttf",
  "fonts/Jost-Regular.ttf",
] as const;

const MIME: Record<string, string> = {
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

export function upstreamAssets(): Plugin {
  const projectRoot = path.dirname(fileURLToPath(import.meta.url));
  const assetsRoot = path.join(projectRoot, "..", "upstream", "abicus", "src", "assets");

  return {
    name: "abicus:upstream-assets",

    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? "").split("?")[0] ?? "";
        if (!url.startsWith("/src/assets/")) return next();

        const relative = decodeURIComponent(url.slice("/src/assets/".length));
        const file = path.join(assetsRoot, relative);
        if (!file.startsWith(assetsRoot) || !existsSync(file)) return next();

        res.setHeader("Content-Type", MIME[path.extname(file)] ?? "application/octet-stream");
        res.setHeader("Cache-Control", "no-cache");
        createReadStream(file).pipe(res);
      });
    },

    generateBundle() {
      for (const relative of UPSTREAM_ASSETS) {
        const file = path.join(assetsRoot, relative);
        if (!existsSync(file)) {
          this.warn(`missing upstream asset: ${path.relative(projectRoot, file)}`);
          continue;
        }
        this.emitFile({
          type: "asset",
          fileName: `src/assets/${relative}`,
          source: readFileSync(file),
        });
      }
    },
  };
}
