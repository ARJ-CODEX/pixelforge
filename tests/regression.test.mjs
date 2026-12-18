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

test("manifest icons truthfully declare existing files, sizes, and types", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  const bySrc = Object.fromEntries(manifest.icons.map((i) => [i.src, i]));
  assert.deepEqual(
    [bySrc["icon-192.png"].sizes, bySrc["icon-192.png"].type, bySrc["icon-192.png"].purpose],
    ["192x192", "image/png", "any"]
  );
  assert.deepEqual(
    [bySrc["icon-512.png"].sizes, bySrc["icon-512.png"].type, bySrc["icon-512.png"].purpose],
    ["512x512", "image/png", "any"]
  );
  assert.equal(bySrc["icon-maskable-512.png"].purpose, "maskable");
  assert.deepEqual([bySrc["icon.svg"].sizes, bySrc["icon.svg"].type], ["any", "image/svg+xml"]);
  // Binary PNG icons are uploaded separately from the text sources, so
  // the suite must stay green before that upload and verify the files
  // when they are present. The vector master is a text file and required.
  assert.ok(existsSync(join(root, "icon.svg")));
  for (const icon of manifest.icons) {
    if (!existsSync(join(root, icon.src))) continue;
    if (icon.type === "image/png") {
      const png = readFileSync(join(root, icon.src));
      assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), icon.sizes, icon.src);
    }
  }
  assert.doesNotMatch(html, /type="image\/png"[^>]+href="icon\.svg"/, "no PNG link to an SVG file");
  assert.match(html, /apple-touch-icon" sizes="180x180" href="apple-touch-icon\.png"/);
  assert.match(html, /rel="icon" href="favicon\.ico"/);
});

test("service worker precaches the complete shell including guide and icons", () => {
  const sw = read("sw.js");
  for (const asset of ["index.html", "style.css", "core.js", "app.js", "guide.js",
    "manifest.webmanifest", "icon.svg", "locale-en.js", "icon-192.png", "icon-512.png",
    "icon-maskable-512.png", "apple-touch-icon.png", "favicon.ico"]) {
    assert.ok(sw.includes(`"./${asset}"`), asset);
    // Binary icons may not be uploaded yet; tolerant precache covers
    // their absence and the text shell must always be complete.
    if (!/\.(png|ico)$/.test(asset)) assert.ok(existsSync(join(root, asset)), asset);
  }
  assert.match(sw, /request\.mode === "navigate"/, "offline navigation fallback");
  assert.match(sw, /response\.status === 200/, "only complete responses are cached");
});

test("icon is clean vector artwork with no white or embedded raster", () => {
  const svg = read("icon.svg");
  assert.doesNotMatch(svg, /data:image|#fff|#FFF|white/i);
  assert.match(svg, /#D4AF37/); assert.match(svg, /#E50914/); assert.match(svg, /#08080B/);
});

test("shape, mirror, transform, and import features are wired", () => {
  for (const token of ["data-tool=\"line\"", "data-tool=\"rect\"", "data-tool=\"ellipse\"",
    "mirror-x-btn", "mirror-y-btn", "flip-h-btn", "rotate-btn",
    "import-image", "import-project", "export-project-btn", "data-scale=\"1\""]) {
    assert.ok(html.includes(token), token);
  }
  for (const token of ["previewShape", "mirrorCells", "transformPixels", "rgbaToPixels",
    "validateImportFile", "countCropLoss", "beforeunload", "storageFailed", "trapTab"]) {
    assert.ok(app.includes(token), token);
  }
});

test("guide in app matches GUIDE.md and supports Back, Escape, and focus trap", () => {
  const guide = read("GUIDE.md");
  const guideJs = read("guide.js");
  for (const section of ["## Tools", "## Import", "## Export and backup", "## Troubleshooting", "## License"]) {
    assert.ok(guide.includes(section), section);
    assert.ok(guideJs.includes(section), `guide.js ${section}`);
  }
  for (const token of ["pushState", "popstate", "Escape", "aria-modal"]) {
    assert.ok(guideJs.includes(token), token);
  }
});

test("no HTML injection sinks for untrusted text", () => {
  assert.doesNotMatch(app + read("guide.js"), /innerHTML|outerHTML|document\.write|eval\(/);
});

test("canvas meta bar is outside the canvas frame, not overlaid on artwork", () => {
  const frameClose = html.indexOf("</div>\n        <div class=\"canvas-meta\">");
  assert.ok(frameClose > html.indexOf("grid-canvas"), "frame closes before the meta bar");
});

test("two-finger pinch/pan rolls back the partial stroke and suspends drawing", () => {
  for (const token of ["touchPointers", "beginGesture", "moveGesture", "cancelStrokeForGesture",
    "pinchZoomIndex", "endPointer"]) {
    assert.ok(app.includes(token), token);
  }
  assert.match(app, /touchPointers\.size === 2/, "second finger starts the gesture");
  assert.match(css, /\.pixel-canvas \{[^}]*touch-action: none/);
});

test("keyboard zoom, shift-jump, and repeat-safe apply are wired", () => {
  assert.match(app, /e\.shiftKey \? 8 : 1/);
  assert.match(app, /!e\.repeat/);
  assert.match(app, /k === "\+" \|\| k === "="/);
  assert.match(html, /Pinch with two fingers to zoom/);
});

test("hostile image import is allowlisted, sniffed, and decode-bounded", () => {
  for (const token of ["isSupportedImageType", "parseImageDimensions", "resizeWidth",
    "imageImportDecision", "bitmap.close"]) {
    assert.ok(app.includes(token), token);
  }
  assert.doesNotMatch(app, /file\.type\.startsWith\("image\/"\)/, "no blanket image/* acceptance");
});

test("autosave flushes on pagehide and every storage write reports failure", () => {
  assert.match(app, /addEventListener\("pagehide"/);
  assert.match(app, /visibilitychange/);
  assert.match(app, /noteStorageResult\(Core\.safeSetItem\(store, RECENTS_KEY, payload\), "recents"\)/);
  assert.match(app, /noteStorageResult\(Core\.safeSetItem\(/);
});

test("PNG export uses blob download with an error path, not only data URLs", () => {
  assert.match(app, /downloadCanvasPNG/);
  assert.match(app, /toBlob/);
  assert.match(app, /PNG export failed/);
});

test("first-run clarity: empty hint, tool label, primary export, labeled groups", () => {
  for (const token of ["empty-hint", "tool-label", "export-main-btn", "menu-guide",
    "Current color", "Export PNG (choose size)"]) {
    assert.ok(html.includes(token), token);
  }
  assert.match(html, />Size</); assert.match(html, />Zoom</);
  for (const token of ["updateEmptyHint", "TOOL_LABELS", "Colors you use will appear here",
    'exportPNG(16)']) {
    assert.ok(app.includes(token), token);
  }
});

test("only A.R.J is credited; GitHub addresses are present", () => {
  const guide = read("GUIDE.md");
  assert.match(readme, /github\.com\/ARJ-CODEX\/pixelforge/);
  assert.match(readme, /github\.com\/ARJ-CODEX\)/);
  assert.match(guide, /https:\/\/github\.com\/ARJ-CODEX\/pixelforge/);
  assert.match(html, /https:\/\/github\.com\/ARJ-CODEX"/);
  assert.match(html, /https:\/\/github\.com\/ARJ-CODEX\/pixelforge"/);
  assert.doesNotMatch(app + css + html, /PICO|inspired by|created by|author:/i);
});

test("Pro section is honest: free plan stated, placeholders disabled, no fake payment", () => {
  for (const token of ["pro-panel", "Free plan active", "license-key", "license-activate-btn",
    "Sponsor (coming soon)", "Crypto payment (coming soon)", "nothing is locked"]) {
    assert.ok(html.includes(token), token);
  }
  assert.match(html, /disabled title="Coming soon"/);
  assert.doesNotMatch(html + app, /bc1[a-z0-9]{20,}|0x[a-fA-F0-9]{40}|checkout|pay now/i,
    "no invented wallet addresses or checkout");
  assert.match(read("core.js"), /entitlementsFor/); // B11: no dead entitlements var in app.js
  assert.match(app, /Activation opens when Pro launches/);
  const guide = read("GUIDE.md");
  assert.match(guide, /## Pro and support/);
  assert.match(readme, /## Pro and Support/);
});

test("every shipped script parses (guide text quoting cannot break the app)", () => {
  for (const file of ["core.js", "app.js", "guide.js", "sw.js"]) {
    assert.doesNotThrow(() => new Function(read(file)), file);
  }
});

test("motion is smooth: no stepped timing, transition-all, or backdrop blur", () => {
  const guideJs = read("guide.js");
  assert.doesNotMatch(css + guideJs, /steps\(/, "stepped timing reads as jank");
  assert.doesNotMatch(css, /transition:\s*all/, "transition-all animates layout properties");
  assert.doesNotMatch(css, /backdrop-filter/, "panel blur repaints on scroll/animation");
  assert.match(css, /@media \(hover: none\)/, "no sticky hover transforms on touch");
});

test("reduced motion disables animation, transition, delay, and smooth scroll", () => {
  assert.match(css, /prefers-reduced-motion: reduce\) \{\s+\*, \*::before, \*::after \{\s+animation: none !important;\s+transition: none !important;\s+scroll-behavior: auto !important;/);
  assert.match(app, /prefersReducedMotion\(\) \? "auto" : "smooth"/, "menu-link scroll honors reduced motion");
  assert.match(app, /prefersReducedMotion\(\) \? 0 : 240/, "menu close is instant under reduced motion");
  assert.match(read("guide.js"), /prefers-reduced-motion: reduce/);
});

test("canvas hot paths avoid full redraws and layout reads per pointermove", () => {
  assert.match(app, /putImageData/, "full redraw is one ImageData blit");
  assert.match(app, /getCoalescedEvents/, "fast strokes replay coalesced samples");
  assert.doesNotMatch(app, /function previewShape[\s\S]{0,900}render\(\);/, "shape preview diffs cells, no full render");
  assert.match(app, /shapePreview/, "preview tracks entered/left cells");
  assert.doesNotMatch(app, /JSON\.stringify\(\{ size: state\.size, pixels: \[\.\.\.state\.pixels\] \}\)/, "undo snapshots are array copies, not JSON");
  assert.match(app, /if \(next === state\.zoomIndex && !force\) return;/, "zoom at limit does not relayout");
  assert.match(app, /wheelZoomFrame/, "ctrl+wheel bursts coalesce per frame");
  assert.match(app, /canvasRect = null/, "cached canvas rect invalidates on scroll/resize/layout");
  assert.match(css, /#palette \.swatch \{ animation:/, "recents rebuild does not re-animate swatches");
});

test("corrupt autosave is preserved and never overwritten until the user chooses", () => {
  for (const token of ["pixelforge.project.recovery", "pixelforge.recents.recovery",
    "parseStoredProject", "parseStoredRecents", "preserveCorrupt", "saveBlocked",
    "storage-warning", "storage-download-btn", "storage-replace-btn", "storage-keep-btn",
    "showStorageWarning"]) {
    assert.ok((app + html).includes(token), token);
  }
  assert.match(app, /if \(saveBlocked\(\) && !force\) \{[\s\S]{0,200}return false;/,
    "blocked save writes nothing, pagehide flush included");
  assert.match(app, /addEventListener\("pagehide", \(\) => \{ flushCellRender\(\); save\(\); \}\)/);
});

test("stale-tab guard pauses on storage events and skips unchanged flushes", () => {
  for (const token of ['addEventListener("storage"', "staleTab", "stale-warning",
    "stale-reload-btn", "stale-keep-btn", "lastSavedProject", "dirtyWhileBlocked"]) {
    assert.ok((app + html).includes(token), token);
  }
  assert.match(app, /if \(payload === lastSavedProject && !force\) return true;/,
    "unchanged save writes nothing");
  assert.match(app, /e\.newValue === projectPayload\(\)/, "identical tabs are not a conflict");
});

test("service worker precache is tolerant and cache is bumped", () => {
  const sw = read("sw.js");
  assert.match(sw, /Promise\.allSettled\(APP_SHELL\.map\(\(asset\) => cache\.add\(asset\)\)\)/);
  assert.doesNotMatch(sw, /addAll/, "one failed asset must not abort install");
  assert.match(sw, /const CACHE = "pixelforge-v15"/);
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.id, "./");
  assert.equal(manifest.dir, "ltr");
});

test("guide renders as DOM text with focusable scroll region in the trap", () => {
  const guideJs = read("guide.js");
  assert.match(guideJs, /renderGuide/);
  assert.match(guideJs, /createElement\("h3"\)/);
  assert.match(guideJs, /body\.tabIndex=0/);
  assert.match(guideJs, /\[tabindex="0"\]/, "trap includes the scroll region");
  assert.doesNotMatch(guideJs, /innerHTML|white-space:pre-wrap/);
  const guide = read("GUIDE.md");
  assert.match(guide, /preserves the damaged data/);
  assert.ok(guideJs.includes("preserves the damaged data"), "guide text stays in sync");
  assert.match(guide, /another PixelForge tab saves newer artwork/i);
});

test("sidebar clamp, stacked license row, wrapping titles, toast geometry", () => {
  assert.match(css, /clamp\(248px, 26vw, 320px\)/);
  assert.match(html, /license-row/);
  assert.match(css, /\.license-row \{ flex-direction: column; align-items: stretch; \}/);
  assert.match(css, /\.panel-title, \.menu-head h2, \.brand-name[^}]*overflow-wrap: anywhere/);
  assert.match(css, /\.toast \{[^}]*width: min\(92vw, 520px\)/s);
  assert.match(css, /border-radius: 16px/);
  assert.match(css, /@media \(max-width: 760px\) \{\s+\/\* Toast sits above[\s\S]*?\.toast \{ bottom: calc\(max\(16px, env\(safe-area-inset-bottom\)\) \+ 60px\); \}/);
});

test("CI workflow runs the documented checks; README claims are accurate", () => {
  const workflow = read(".github/workflows/test.yml");
  assert.match(workflow, /actions\/checkout@v4/);
  assert.match(workflow, /actions\/setup-node@v4/);
  assert.match(workflow, /node --test tests\/\*\.test\.mjs/);
  for (const file of ["core.js", "app.js", "guide.js", "sw.js"]) {
    assert.ok(workflow.includes(`node --check ${file}`), file);
    assert.ok(readme.includes(`node --check ${file}`), `README ${file}`);
  }
  assert.doesNotMatch(readme, /`android`/, "no Android build exists to claim");
  assert.match(readme, /\*\*Topics:\*\* `pixel-art`/);
  assert.doesNotMatch(readme, /npx serve/, "zero-dependency run instructions");
  assert.equal((readme.match(/icon\.svg/g) || []).length >= 1, true);
  assert.doesNotMatch(readme, /!\[App icon\]/, "no duplicate icon header");
});

test("blocked storage warns instead of throwing or failing silently", () => {
  assert.match(app, /function storageOrNull\(\) \{\s+try \{ return window\.localStorage; \} catch \{ return null; \}/);
  assert.doesNotMatch(app, /safeSetItem\(localStorage/, "never evaluate the localStorage getter unguarded");
  assert.doesNotMatch(app, /localStorage\.getItem/, "all reads go through the guarded helper");
  for (const token of ["storage-unavailable", "markStorageUnavailable", "storageUnavailable"]) {
    assert.ok((app + html).includes(token), token);
  }
  assert.match(read("core.js"), /function safeGetItem/);
  assert.match(read("core.js"), /function safeRemoveItem/);
});

test("writes re-read storage so pagehide cannot overwrite newer or deleted data", () => {
  assert.match(app, /current\.value !== lastSavedProject/, "external change pauses the write");
  assert.match(app, /e\.key === null/, "delete-all (clear) is handled");
  assert.match(app, /recentsStale/, "deleted recents are not resurrected");
  assert.match(app, /save\(\{ force: true \}\)/, "only explicit choices force a write");
  assert.match(app, /normalizeRecents\(\[\.\.\.recents, \.\.\.parsed\.recents\]\)/, "recents merge across tabs");
});

test("recovery keys are cleaned after replace and Keep is reversible", () => {
  assert.match(app, /safeRemoveItem\(store, PROJECT_RECOVERY_KEY\)/);
  assert.match(app, /safeRemoveItem\(store, RECENTS_RECOVERY_KEY\)/);
  for (const token of ["storage-reopen-btn", "review options"]) assert.ok((app + html).includes(token), token);
  assert.match(app, /current\.value !== corruptProjectRaw/, "replace refuses to overwrite newer resolved data");
});

test("menu scrolls in short viewports and modal scroll is locked", () => {
  assert.match(css, /\.app-menu \{ overflow-y: auto; overscroll-behavior: contain;/);
  assert.match(css, /body\.menu-open, body\.arj-guide-open \{ overflow: hidden; \}/);
  assert.match(read("guide.js"), /arj-guide-open/);
  assert.match(app, /menu\.inert = true/, "closing menu leaves the tab order");
  assert.match(read("guide.js"), /node\.inert=true/, "closing guide leaves the tab order");
});

test("canvas frame does not trap page scrolling when the canvas fits", () => {
  assert.match(css, /\.canvas-frame \{ overscroll-behavior: auto; \}/);
  assert.doesNotMatch(css, /\.canvas-frame \{ overscroll-behavior: contain; \}/);
});

test("guide opens from the menu without a history race and stays below it", () => {
  assert.match(app, /closeMenu\(\{ keepHistoryEntry: true \}\)/);
  assert.match(read("guide.js"), /history\.replaceState\(\{pixelforgeGuide:true\}/);
  assert.match(css, /\.arj-guide-button\{[^}]*z-index:30/, "guide button sits below the modal menu backdrop");
});

test("service worker only touches its own caches and scope", () => {
  const sw = read("sw.js");
  assert.match(sw, /key\.startsWith\(CACHE_PREFIX\) && key !== CACHE/, "activate deletes only PixelForge caches");
  assert.doesNotMatch(sw, /caches\.match\(request/, "fetch never searches other apps' caches");
  assert.match(sw, /registration\.scope/, "fetch stays inside the app scope");
  assert.match(sw, /Promise\.allSettled/, "missing binary icons cannot abort install");
});

test("footer text, footer targets, and 200% glyph sizing are readable", () => {
  assert.match(css, /\.footer \{ font-size: 1rem;/);
  assert.match(css, /\.footer a \{[^}]*min-height: 44px/);
  assert.match(css, /\.icon-btn, \.tool-btn \{\s+width: max\(44px, 2\.75rem\); height: max\(44px, 2\.75rem\);/);
  assert.match(css, /\.panel-title, \.control-label \{ font-size: 0\.875rem; \}/);
});
