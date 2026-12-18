import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = read("app.js"), main = read("main.js"), guide = read("guide.js");
const sw = read("sw.js"), css = read("style.css"), pkg = JSON.parse(read("package.json"));

test("B1 renderer crash during exit prompt asks natively, never silent quit", () => {
  assert.match(main, /showNativeExitPrompt/);
  assert.match(main, /render-process-gone', onRendererGone/);
  assert.doesNotMatch(main, /catch\(\(\) => \{ clearTimeout\(timer\); confirmedExit = true/);
});
test("B2 force save cannot overwrite preserved corrupt data", () => {
  assert.match(app, /if \(corruptProjectRaw !== null\) \{ dirtyWhileBlocked = true; return false; \}/);
  assert.match(app, /if \(corruptRecentsRaw !== null\) \{ dirtyWhileBlocked = true; return false; \}/);
  assert.match(app, /hadCorruptProject \? save\(\{ force: true \}\) : save\(\)/);
  assert.match(app, /wasStale \? save\(\{ force: true \}\) : save\(\)/);
});
test("B3 exit guard re-arms when no native shell exits", () => {
  assert.match(app, /setTimeout\(function \(\) \{ window\.__arjExiting = false; \}, 1500\)/);
  assert.match(app, /ArjNative\.exitApp/);
});
test("B4 guide focus trap includes links", () => {
  assert.match(guide, /button:not\(\[disabled\]\), a\[href\], \[tabindex="0"\]/);
});
test("B5 icon tests skip without binaries", () => {
  const perm = read("tests/permanent-tests.test.mjs");
  assert.match(perm, /t\.skip\("binary icons not present"\)/);
});
test("B6 Electron is current", () => {
  assert.match(pkg.devDependencies.electron, /^\^4[0-9]\./);
});
test("B7 desktop package includes manifest, SW and all icons", () => {
  for (const f of ["manifest.webmanifest", "sw.js", "apple-touch-icon.png", "icon-maskable-512.png", "locale-en.js"])
    assert.ok(pkg.build.files.includes(f), f);
});
test("B8 single-instance lock guards window creation", () => {
  assert.match(main, /gotSingleInstanceLock/);
  assert.match(main, /if \(!gotSingleInstanceLock\) return;/);
});
test("B9 version and date consistent at 1.0.7", () => {
  assert.equal(pkg.version, "1.0.7");
  for (const f of ["README.md", "GUIDE.md", "guide.js"])
    assert.ok(read(f).includes("1.0.7 (2026-12-19)"), f);
});
test("B10 SW shell has no dead icon.png, precaches locale", () => {
  assert.ok(!sw.includes('"./icon.png"'));
  assert.ok(sw.includes('"./locale-en.js"'));
  assert.ok(sw.includes("pixelforge-v15"));
});
test("B11 no dead showDiscard/entitlements; confirm dialog is wired", () => {
  assert.ok(!app.includes("showDiscard"));
  assert.ok(!app.includes("const entitlements"));
  assert.match(app, /window\.__arjConfirm/);
  assert.match(app, /confirmAction\("Clear canvas\?"/);
});
test("B12 Escape priority exit > guide > menu", () => {
  const iExit = app.indexOf('querySelector(".arj-exit-backdrop")) return; // B12');
  const iMenu = app.indexOf('e.key === "Escape" && menuOpen');
  assert.ok(iExit > -1 && iExit < iMenu);
  assert.match(guide, /arj-exit-backdrop'\)\)return/);
});
test("B13 zoom/gesture anchors include fit-centering offset", () => {
  assert.match(app, /oldOffX/);
  assert.match(app, /frameClientWidth - \(stagePx \|\| 1\)/);
});
test("B14 third finger cannot hijack pinch", () => {
  assert.match(app, /gestureBlocked/);
  assert.match(app, /touchPointers\.get\(gesture\.ids\[0\]\)/);
});
test("B15 toast above modal backdrops", () => {
  assert.match(css, /\.toast \{\n  position: fixed; z-index: 10001;/);
});
