#!/usr/bin/env node
/**
 * esbuild-based plugin bundler for @gbook-launcher/api extensions.
 *
 * Compiles <extDir>/src/index.ts -> <extDir>/dist/index.js (ES2020 ESM, neutral platform)
 * and validates & copies <extDir>/manifest.json -> <extDir>/dist/manifest.json.
 *
 * Usage:
 *   node packages/api/bin/build-ext.mjs [extension-dir]
 */

import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";

const VALID_PERMISSIONS = new Set(["network", "clipboard", "storage", "system"]);

function validateManifest(manifest, manifestPath) {
  const required = ["id", "name", "keyword", "description"];
  for (const field of required) {
    if (typeof manifest[field] !== "string" || manifest[field].trim() === "") {
      throw new Error(
        `Invalid manifest at ${manifestPath}: missing or empty "${field}"`
      );
    }
  }
  if (manifest.permissions !== undefined) {
    if (!Array.isArray(manifest.permissions)) {
      throw new Error(
        `Invalid manifest at ${manifestPath}: "permissions" must be an array`
      );
    }
    for (const perm of manifest.permissions) {
      if (!VALID_PERMISSIONS.has(perm)) {
        throw new Error(
          `Invalid manifest at ${manifestPath}: unknown permission "${perm}"`
        );
      }
    }
  }
  if (manifest.preferences !== undefined) {
    if (!Array.isArray(manifest.preferences)) {
      throw new Error(
        `Invalid manifest at ${manifestPath}: "preferences" must be an array`
      );
    }
    for (const pref of manifest.preferences) {
      if (
        typeof pref.key !== "string" ||
        typeof pref.title !== "string" ||
        (pref.type !== "text" && pref.type !== "password")
      ) {
        throw new Error(
          `Invalid manifest at ${manifestPath}: malformed preference entry`
        );
      }
    }
  }
}

async function main() {
  const targetArg = process.argv[2] ?? process.cwd();
  const extDir = path.resolve(targetArg);
  const entryPoint = path.join(extDir, "src", "index.ts");
  const manifestSrc = path.join(extDir, "manifest.json");
  const distDir = path.join(extDir, "dist");
  const outFile = path.join(distDir, "index.js");
  const manifestDest = path.join(distDir, "manifest.json");

  if (!fs.existsSync(entryPoint)) {
    console.error(`Error: entry point not found: ${entryPoint}`);
    process.exit(1);
  }
  if (!fs.existsSync(manifestSrc)) {
    console.error(`Error: manifest.json not found: ${manifestSrc}`);
    process.exit(1);
  }

  const rawManifest = fs.readFileSync(manifestSrc, "utf8");
  const manifest = JSON.parse(rawManifest);
  validateManifest(manifest, manifestSrc);

  fs.mkdirSync(distDir, { recursive: true });

  const startMs = Date.now();
  await esbuild.build({
    entryPoints: [entryPoint],
    outfile: outFile,
    bundle: true,
    format: "esm",
    target: "es2020",
    platform: "neutral",
    minify: false,
    sourcemap: false,
    legalComments: "none",
    mainFields: ["module", "main"],
  });

  fs.copyFileSync(manifestSrc, manifestDest);

  const elapsed = Date.now() - startMs;
  const bundleSizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
  console.log(
    `[gbook-build-ext] Built "${manifest.name}" (${manifest.id}) -> ${path.relative(
      process.cwd(),
      distDir
    )} (${bundleSizeKb} KB) in ${elapsed}ms`
  );
}

main().catch((err) => {
  console.error("[gbook-build-ext] Build failed:", err);
  process.exit(1);
});
