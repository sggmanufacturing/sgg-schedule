/**
 * patch-no-codesign.js
 *
 * Patches electron-builder to skip the winCodeSign download entirely.
 * Run this once after `npm install` and before `npm run build:win`.
 *
 * Why needed: electron-builder always downloads the winCodeSign toolchain
 * (a 5.6MB bundle containing macOS .dylib symlinks) even when no code-signing
 * certificate is configured. On Windows without Developer Mode enabled,
 * 7-Zip cannot create symlinks and the extraction fails, blocking the build.
 *
 * This patch makes `doSign` a no-op when there is no certificate, which is
 * the correct behaviour for unsigned builds.
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(
  __dirname,
  'node_modules', 'app-builder-lib', 'out', 'codeSign', 'windowsCodeSign.js'
);

if (!fs.existsSync(filePath)) {
  console.error('ERROR: Cannot find windowsCodeSign.js — run npm install first.');
  process.exit(1);
}

let src = fs.readFileSync(filePath, 'utf8');

// Guard: don't double-patch
if (src.includes('// [patched: no-codesign]')) {
  console.log('patch-no-codesign: already applied, skipping.');
  process.exit(0);
}

// Patch 1: make getSignVendorPath() return a dummy path instead of downloading
const oldGetSignVendorPath = `function getSignVendorPath() {
    return (0, binDownload_1.getBin)("winCodeSign");
}`;
const newGetSignVendorPath = `function getSignVendorPath() {
    // [patched: no-codesign] skip download — we have no signing certificate
    return Promise.resolve('');
}`;

if (!src.includes(oldGetSignVendorPath)) {
  console.error('patch-no-codesign: getSignVendorPath pattern not found — electron-builder may have changed. Build continuing without patch.');
  process.exit(0); // non-fatal: let the build try anyway
}
src = src.replace(oldGetSignVendorPath, newGetSignVendorPath);

// Patch 2: make doSign bail early when cscInfo is missing (no cert scenario)
const oldDoSign = `async function doSign(configuration, packager) {`;
const newDoSign = `async function doSign(configuration, packager) {
    // [patched: no-codesign] skip signing when no certificate is present
    if (!configuration.cscInfo) { return; }`;

if (!src.includes(oldDoSign)) {
  console.error('patch-no-codesign: doSign pattern not found — patch partially applied.');
} else {
  src = src.replace(oldDoSign, newDoSign);
}

fs.writeFileSync(filePath, src, 'utf8');
console.log('patch-no-codesign: applied successfully.');
