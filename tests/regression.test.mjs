import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => readFileSync(join(root, name), "utf8");
const html = read("index.html"), app = read("app.js"), css = read("style.css"), readme = read("README.md"), license = read("LICENSE");

test("recent colors render during boot", () => {
  assert.match(app, /recents = loadJSONRecents\(\);\s+syncSizeButtons\(\);\s+renderRecents\(\);/);
});

test("pointercancel, capture loss, active pointer, and button checks are handled", () => {
  for (const token of ["pointercancel", "lostpointercapture", "activePointerId", "shouldStartPointer", "shouldContinuePointer"]) assert.ok(app.includes(token), token);
});

test("resize preserves artwork and is undoable", () => {
  assert.match(app, /function changeSize[\s\S]*pushUndo\(\);[\s\S]*Core\.resizePixels/);
  assert.doesNotMatch(app, /current drawing will be cleared/);
});

test("rendering is incremental and animation-frame batched", () => {
  assert.match(app, /requestAnimationFrame/);
  assert.match(app, /dirtyCells/);
  assert.match(app, /scheduleCellRender/);
  assert.doesNotMatch(app, /applyTool[\s\S]{0,500}render\(\);\s*} else if \(state\.tool === "eraser"\)/);
});

test("navigation menu has Back, Close, Escape, backdrop, and browser Back support", () => {
  for (const token of ["menu-btn", "menu-back", "menu-close", "menu-backdrop", "aria-expanded"]) assert.ok(html.includes(token), token);
  for (const token of ["Escape", "popstate", "pushState", "closeMenu"]) assert.ok(app.includes(token), token);
});

test("accessibility hooks: pressed states, keyboard canvas, focus, 44px targets", () => {
  assert.match(html, /tabindex="0"[^>]+aria-label="Pixel canvas/);
  assert.ok((html.match(/aria-pressed=/g) || []).length >= 9);
  assert.match(css, /:focus-visible/);
  assert.match(css, /min-width: 44px; min-height: 44px/);
  assert.match(app, /ArrowLeft/); assert.match(app, /positionKeyboardCursor/);
});

test("FORGE identity is glossy black, gold, and red with no stale violet", () => {
  assert.match(css, /--gold: #D4AF37/);
  assert.match(css, /--accent: #E50914/);
  assert.doesNotMatch(css + app + html, /violet/i);
  assert.doesNotMatch(html + readme, /ARJO/);
});

test("license and README use proprietary A.R.J terms", () => {
  assert.match(license, /^A\.R\.J Proprietary License/);
  assert.match(license, /All rights reserved/);
  assert.match(license, /No license or other\s+right is granted/);
  assert.doesNotMatch(license, /BRAND PROTECTION LICENSE|Template|FBL|â€”/);
  assert.match(readme, /Proprietary A\.R\.J License/);
  assert.doesNotMatch(readme, /PRs welcome|free to use|Brand License/);
});

test("PWA manifest, icon, service worker, and shell assets are consistent", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.short_name, "PixelForge");
  assert.equal(manifest.display, "standalone");
  assert.ok(existsSync(join(root, "icon.svg")));
  const sw = read("sw.js");
  for (const asset of ["index.html", "style.css", "core.js", "app.js", "manifest.webmanifest", "icon.svg"]) {
    assert.ok(sw.includes(asset), asset);
    assert.ok(existsSync(join(root, asset)), asset);
  }
  assert.match(app, /serviceWorker\.register\("sw\.js"\)/);
});

test("animations are native, smooth, and reduced-motion aware", () => {
  assert.match(css, /transition: transform/);
  assert.match(css, /@keyframes panel-in/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(html, /https?:\/\/[^"']+\.(?:css|js)/, "no CDN runtime dependencies");
});

test("all user-facing repository text remains English", () => {
  for (const text of [html, app, css, readme, license]) assert.doesNotMatch(text, /[\u0600-\u06FF]/);
});
