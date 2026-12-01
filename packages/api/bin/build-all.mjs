#!/usr/bin/env node
/**
 * Builds every extension under `extensions/*` into its `dist/` directory using esbuild
 * and syncs all compiled bundles into `android-app/app/src/main/assets/extensions/`.
 */

import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VALID_PERMISSIONS = new Set(["network", "clipboard", "storage", "system"]);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..", "..");
const extensionsRoot = path.join(repoRoot, "extensions");
const androidAssetsRoot = path.join(
  repoRoot,
  "android-app",
  "app",
  "src",
  "main",
  "assets",
  "extensions"
);

function validateManifest(manifest, manifestPath) {
  for (const field of ["id", "name", "keyword", "description"]) {
    if (typeof manifest[field] !== "string" || manifest[field].trim() === "") {
      throw new Error(`Invalid manifest at ${manifestPath}: missing "${field}"`);
    }
  }
  if (manifest.permissions !== undefined) {
    if (!Array.isArray(manifest.permissions)) {
      throw new Error(`Invalid manifest at ${manifestPath}: permissions must be array`);
    }
    for (const p of manifest.permissions) {
      if (!VALID_PERMISSIONS.has(p)) {
        throw new Error(`Invalid manifest at ${manifestPath}: unknown permission "${p}"`);
      }
    }
  }
}

async function buildOne(folderName) {
  const extDir = path.join(extensionsRoot, folderName);
  const entryPoint = path.join(extDir, "src", "index.ts");
  const manifestSrc = path.join(extDir, "manifest.json");
  if (!fs.existsSync(entryPoint) || !fs.existsSync(manifestSrc)) {
    return null;
  }

  const manifest = JSON.parse(fs.readFileSync(manifestSrc, "utf8"));
  validateManifest(manifest, manifestSrc);

  const distDir = path.join(extDir, "dist");
  fs.mkdirSync(distDir, { recursive: true });
  const outFile = path.join(distDir, "index.js");
  const manifestDest = path.join(distDir, "manifest.json");

  await esbuild.build({
    entryPoints: [entryPoint],
    outfile: outFile,
    bundle: true,
    format: "esm",
    target: "es2020",
    platform: "neutral",
    minify: true,
    sourcemap: false,
    legalComments: "none",
    mainFields: ["module", "main"],
  });

  fs.copyFileSync(manifestSrc, manifestDest);

  // Sync to Android assets
  const assetDir = path.join(androidAssetsRoot, manifest.id);
  fs.mkdirSync(assetDir, { recursive: true });
  fs.copyFileSync(outFile, path.join(assetDir, "index.js"));
  fs.copyFileSync(manifestDest, path.join(assetDir, "manifest.json"));

  return { id: manifest.id, keyword: manifest.keyword, sizeBytes: fs.statSync(outFile).size };
}

async function main() {
  const start = Date.now();
  fs.mkdirSync(androidAssetsRoot, { recursive: true });

  const dirs = fs
    .readdirSync(extensionsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const results = [];
  const keywords = new Map();
  for (const dir of dirs) {
    const res = await buildOne(dir);
    if (!res) continue;
    const kw = res.keyword.toLowerCase();
    if (keywords.has(kw)) {
      throw new Error(
        `Duplicate plugin keyword "${kw}" between "${keywords.get(kw)}" and "${res.id}"`
      );
    }
    keywords.set(kw, res.id);
    results.push(res);
  }

  const totalKb = (results.reduce((acc, r) => acc + r.sizeBytes, 0) / 1024).toFixed(1);
  console.log(
    `[build-all] Built & synced ${results.length} extensions (${totalKb} KB total) in ${
      Date.now() - start
    }ms`
  );
}

main().catch((err) => {
  console.error("[build-all] Failed:", err);
  process.exit(1);
});
