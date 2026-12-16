import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Core = require("../core.js");

test("normalizes valid colors and rejects unsafe/invalid values", () => {
  assert.equal(Core.normalizeColor(" #ff004d "), "#FF004D");
  for (const bad of ["red", "#fff", "#GGGGGG", "javascript:alert(1)", null, {}, []]) {
    assert.equal(Core.normalizeColor(bad), null);
  }
});

test("validates and repairs stored projects without losing valid artwork", () => {
  const pixels = new Array(16 * 16).fill(null);
  pixels[0] = "#ff004d"; pixels[1] = "bad"; pixels[2] = "#00E436";
  const project = Core.validateProject({ size: 16, pixels: pixels.slice(0, 20) });
  assert.equal(project.pixels.length, 256);
  assert.equal(project.pixels[0], "#FF004D");
  assert.equal(project.pixels[1], null);
  assert.equal(project.pixels[2], "#00E436");
  assert.equal(Core.validateProject({ size: 17, pixels: [] }), null);
  assert.equal(Core.validateProject({ size: 16, pixels: "x" }), null);
  assert.equal(Core.validateProject(null), null);
});

test("normalizes recents, deduplicates, and caps length", () => {
  assert.deepEqual(Core.normalizeRecents(["#ff004d", "bad", "#FF004D", "#00e436", 3]), ["#FF004D", "#00E436"]);
  assert.deepEqual(Core.normalizeRecents("bad"), []);
  assert.equal(Core.normalizeRecents(Array.from({length: 20}, (_, i) => `#0000${String(i).padStart(2, "0")}`)).length, 8);
});

test("resize preserves top-left artwork when growing and crops when shrinking", () => {
  const small = new Array(256).fill(null); small[0] = "#FF004D"; small[17] = "#00E436";
  const grown = Core.resizePixels(small, 16, 32);
  assert.equal(grown.length, 1024); assert.equal(grown[0], "#FF004D"); assert.equal(grown[33], "#00E436");
  const shrunk = Core.resizePixels(grown, 32, 16);
  assert.deepEqual(shrunk, small);
  assert.throws(() => Core.resizePixels([], 16, 17), TypeError);
});

test("pointer rules reject secondary pointers and wrong mouse buttons", () => {
  assert.equal(Core.shouldStartPointer({pointerId:1,isPrimary:true,pointerType:"touch",buttons:1}, null), true);
  assert.equal(Core.shouldStartPointer({pointerId:2,isPrimary:false,pointerType:"touch",buttons:1}, null), false);
  assert.equal(Core.shouldStartPointer({pointerId:2,isPrimary:true,pointerType:"touch",buttons:1}, 1), false);
  assert.equal(Core.shouldStartPointer({pointerId:1,isPrimary:true,pointerType:"mouse",button:2,buttons:2}, null), true, "right button erases");
  assert.equal(Core.shouldContinuePointer({pointerId:1,pointerType:"mouse",buttons:0}, 1), false);
  assert.equal(Core.shouldContinuePointer({pointerId:1,pointerType:"mouse",buttons:1}, 1), true);
  assert.equal(Core.shouldContinuePointer({pointerId:2,pointerType:"touch",buttons:1}, 1), false);
});

test("line drawing is gap-free horizontally, vertically, diagonally, and reversed", () => {
  for (const [a,b] of [[{x:0,y:0},{x:63,y:0}],[{x:0,y:0},{x:0,y:63}],[{x:0,y:0},{x:63,y:63}],[{x:63,y:63},{x:0,y:0}]]) {
    const cells = Core.lineCells(a,b);
    assert.deepEqual(cells[0], a); assert.deepEqual(cells.at(-1), b);
    for (let i=1;i<cells.length;i++) assert.ok(Math.abs(cells[i].x-cells[i-1].x)<=1 && Math.abs(cells[i].y-cells[i-1].y)<=1);
  }
});

test("safe storage writes never throw on quota/private-mode failures", () => {
  assert.equal(Core.safeSetItem({setItem(){ throw new Error("quota"); }}, "k", "v"), false);
  let saved; assert.equal(Core.safeSetItem({setItem(k,v){ saved=[k,v]; }}, "k", "v"), true);
  assert.deepEqual(saved, ["k","v"]);
});

test("64x64 resize and validation stay fast under repeated heavy use", () => {
  const pixels = Array.from({length:4096}, (_,i)=> i%3 ? "#FF004D" : null);
  const start = performance.now();
  for (let i=0;i<100;i++) {
    Core.validateProject({size:64,pixels});
    Core.resizePixels(pixels,64,32);
    Core.lineCells({x:0,y:0},{x:63,y:63});
  }
  assert.ok(performance.now()-start < 1500, "core operations should remain fluid");
});

test("rectangle and ellipse outlines are closed and symmetric", () => {
  const rect = Core.rectCells({ x: 2, y: 3 }, { x: 5, y: 6 });
  assert.equal(rect.length, 12);
  assert.ok(rect.some((c) => c.x === 2 && c.y === 3));
  assert.ok(!rect.some((c) => c.x === 3 && c.y === 4), "interior stays empty");
  assert.equal(Core.rectCells({ x: 5, y: 6 }, { x: 2, y: 3 }).length, 12, "reversed drag matches");
  const ellipse = Core.ellipseCells({ x: 0, y: 0 }, { x: 15, y: 15 });
  const keys = new Set(ellipse.map((c) => `${c.x},${c.y}`));
  for (const c of ellipse) {
    assert.ok(keys.has(`${15 - c.x},${c.y}`), "horizontal symmetry");
    assert.ok(keys.has(`${c.x},${15 - c.y}`), "vertical symmetry");
  }
  assert.ok(!keys.has("0,0"), "corners are outside the ellipse");
  assert.deepEqual(Core.shapeCells("line", { x: 0, y: 0 }, { x: 3, y: 0 }).length, 4);
});

test("mirror cells reflect on both axes without duplicates", () => {
  assert.deepEqual(
    Core.mirrorCells([{ x: 1, y: 2 }], 16, true, true).sort((a, b) => a.y - b.y || a.x - b.x),
    [{ x: 1, y: 2 }, { x: 14, y: 2 }, { x: 1, y: 13 }, { x: 14, y: 13 }]
  );
  assert.equal(Core.mirrorCells([{ x: 7, y: 7 }, { x: 8, y: 7 }], 16, true, false).length, 2);
  assert.equal(Core.mirrorCells([{ x: -1, y: 0 }], 16, true, true).length, 0);
});

test("flood fill respects boundaries and no-ops on the same color", () => {
  const pixels = new Array(256).fill(null);
  for (let y = 0; y < 16; y++) pixels[y * 16 + 8] = "#000000";
  assert.equal(Core.floodFillPixels(pixels, 16, 0, 0, "#FF004D"), 128);
  assert.equal(pixels[15], null, "other side of the wall is untouched");
  assert.equal(Core.floodFillPixels(pixels, 16, 0, 0, "#FF004D"), 0);
  assert.equal(Core.floodFillPixels(pixels, 16, -1, 0, "#FF004D"), 0);
  assert.equal(Core.floodFillPixels(pixels, 16, 0, 0, "bad"), 0);
});

test("transforms flip and rotate losslessly", () => {
  const pixels = new Array(256).fill(null);
  pixels[0] = "#FF004D"; pixels[1] = "#00E436";
  const flipped = Core.transformPixels(pixels, 16, "flip-horizontal");
  assert.equal(flipped[15], "#FF004D"); assert.equal(flipped[14], "#00E436");
  let rotated = pixels;
  for (let i = 0; i < 4; i++) rotated = Core.transformPixels(rotated, 16, "rotate-right");
  assert.deepEqual(rotated, pixels, "four rotations restore the artwork");
  assert.throws(() => Core.transformPixels(pixels, 16, "spin"), TypeError);
});

test("crop loss counts only painted pixels that would be removed", () => {
  const pixels = new Array(1024).fill(null);
  pixels[0] = "#FF004D"; pixels[31] = "#FF004D"; pixels[31 * 32 + 31] = "#00E436";
  assert.equal(Core.countCropLoss(pixels, 32, 16), 2);
  assert.equal(Core.countCropLoss(pixels, 16, 32), 0);
});

test("image sampling centers, thresholds alpha, and rejects hostile shapes", () => {
  // 4x2 RGBA: center square is columns 1..2.
  const data = new Uint8ClampedArray(4 * 2 * 4);
  const set = (x, y, r, g, b, a) => { const i = (y * 4 + x) * 4; data.set([r, g, b, a], i); };
  set(0, 0, 255, 255, 255, 255); set(1, 0, 255, 0, 77, 255); set(2, 0, 0, 228, 54, 255); set(3, 0, 255, 255, 255, 255);
  set(1, 1, 255, 0, 77, 40); set(2, 1, 0, 0, 0, 255);
  const pixels = Core.rgbaToPixels(data, 4, 2, 16);
  assert.equal(pixels[0], "#FF004D");
  assert.equal(pixels[15], "#00E436");
  assert.equal(pixels[15 * 16], null, "mostly transparent stays empty");
  assert.equal(pixels[15 * 16 + 15], "#000000");
  assert.equal(Core.rgbaToPixels(data, 4, 2, 17), null);
  assert.equal(Core.rgbaToPixels(new Uint8ClampedArray(4), 100, 100, 16), null);
  assert.equal(Core.rgbaToPixels(null, 4, 2, 16), null);
});

test("import file validation caps size and rejects empty files", () => {
  assert.equal(Core.validateImportFile({ size: 100 }), null);
  assert.match(Core.validateImportFile({ size: 0 }), /empty/);
  assert.match(Core.validateImportFile({ size: 11 * 1024 * 1024 }), /10 MB/);
  assert.match(Core.validateImportFile(null), /No file/);
});

test("right mouse button may start an erase stroke, middle button may not", () => {
  assert.equal(Core.shouldStartPointer({ pointerId: 1, isPrimary: true, pointerType: "mouse", button: 2, buttons: 2 }, null), true);
  assert.equal(Core.shouldStartPointer({ pointerId: 1, isPrimary: true, pointerType: "mouse", button: 1, buttons: 4 }, null), false);
  assert.equal(Core.shouldContinuePointer({ pointerId: 1, pointerType: "mouse", buttons: 2 }, 1), true);
});

test("import size message reflects the actual limit (project vs image)", () => {
  assert.match(Core.validateImportFile({ size: 3 * 1024 * 1024 }, 2 * 1024 * 1024), /2 MB/);
  assert.match(Core.validateImportFile({ size: 11 * 1024 * 1024 }), /10 MB/);
});

test("image type allowlist rejects SVG and unknown types", () => {
  for (const ok of ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp"]) {
    assert.equal(Core.isSupportedImageType(ok), true, ok);
  }
  for (const bad of ["image/svg+xml", "text/html", "", null, undefined]) {
    assert.equal(Core.isSupportedImageType(bad), false, String(bad));
  }
});

test("header sniffing reads PNG/GIF/BMP/WebP/JPEG dimensions without decoding", () => {
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  png.set([0x49, 0x48, 0x44, 0x52], 12); // IHDR
  new DataView(png.buffer).setUint32(16, 20000);
  new DataView(png.buffer).setUint32(20, 20000);
  assert.deepEqual(Core.parseImageDimensions(png), { width: 20000, height: 20000, format: "png" });

  const gif = new Uint8Array(10);
  gif.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x40, 0x01, 0xc8, 0x00]);
  assert.deepEqual(Core.parseImageDimensions(gif), { width: 320, height: 200, format: "gif" });

  const bmp = new Uint8Array(26);
  bmp.set([0x42, 0x4d]);
  const bv = new DataView(bmp.buffer);
  bv.setUint32(14, 40, true); bv.setInt32(18, 640, true); bv.setInt32(22, -480, true);
  assert.deepEqual(Core.parseImageDimensions(bmp), { width: 640, height: 480, format: "bmp" });

  const webp = new Uint8Array(30);
  webp.set([... "RIFF"].map((c) => c.charCodeAt(0)), 0);
  webp.set([... "WEBP"].map((c) => c.charCodeAt(0)), 8);
  webp.set([... "VP8X"].map((c) => c.charCodeAt(0)), 12);
  webp.set([0xff, 0x03, 0x00], 24); // 1024-1
  webp.set([0xff, 0x01, 0x00], 27); // 512-1
  assert.deepEqual(Core.parseImageDimensions(webp), { width: 1024, height: 512, format: "webp" });

  // JPEG: SOI, APP0 segment, then SOF0 with height 48 width 64.
  const jpeg = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x30, 0x00, 0x40, 0x01, 0x01, 0x11, 0x00,
  ]);
  assert.deepEqual(Core.parseImageDimensions(jpeg), { width: 64, height: 48, format: "jpeg" });

  for (const bad of [null, new Uint8Array(4), new Uint8Array(64).fill(7)]) {
    assert.equal(Core.parseImageDimensions(bad), null);
  }
});

test("pinch ratio maps to discrete zoom levels at geometric midpoints", () => {
  const levels = [1, 1.5, 2, 3];
  assert.equal(Core.pinchZoomIndex(0, 100, 100, levels), 0);
  assert.equal(Core.pinchZoomIndex(0, 100, 130, levels), 1);
  assert.equal(Core.pinchZoomIndex(0, 100, 200, levels), 2);
  assert.equal(Core.pinchZoomIndex(0, 100, 900, levels), 3, "clamps at max");
  assert.equal(Core.pinchZoomIndex(3, 300, 100, levels), 0, "pinch in from max");
  assert.equal(Core.pinchZoomIndex(2, 0, 100, levels), 2, "degenerate distance keeps level");
  assert.equal(Core.pinchZoomIndex(9, 100, 100, levels), 3, "start index clamped");
});

test("entitlements: free plan includes every current feature, Pro adds planned ones", () => {
  const free = Core.entitlementsFor("free");
  for (const feature of Core.FREE_FEATURES) assert.equal(Core.isFeatureEnabled(free, feature), true, feature);
  for (const feature of Core.PRO_FEATURES) assert.equal(Core.isFeatureEnabled(free, feature), false, feature);
  const pro = Core.entitlementsFor("pro");
  for (const feature of [...Core.FREE_FEATURES, ...Core.PRO_FEATURES]) {
    assert.equal(Core.isFeatureEnabled(pro, feature), true, feature);
  }
  assert.equal(Core.entitlementsFor("anything-else").plan, "free", "unknown plans fall back to free");
  assert.equal(Core.isFeatureEnabled(null, "layers"), false);
});

test("license key format validation accepts only PF-XXXX-XXXX-XXXX-XXXX", () => {
  assert.equal(Core.normalizeLicenseKey("pf-ab12-cd34-ef56-gh78"), "PF-AB12-CD34-EF56-GH78");
  for (const bad of ["", "PF-XXXX", "XX-AB12-CD34-EF56-GH78", "PF-AB12-CD34-EF56-GH7!",
    "PF-AB12CD34EF56GH78", null, 42]) {
    assert.equal(Core.normalizeLicenseKey(bad), null, String(bad));
  }
});

test("stored project classification separates empty, valid, and corrupt", () => {
  assert.equal(Core.parseStoredProject(null).status, "empty");
  assert.equal(Core.parseStoredProject("").status, "empty");
  const good = JSON.stringify({ size: 16, pixels: new Array(256).fill(null) });
  assert.equal(Core.parseStoredProject(good).status, "valid");
  assert.equal(Core.parseStoredProject(good).project.size, 16);
  for (const bad of ["{not json", "null", "42", '"text"', "[]", '{"size":17,"pixels":[]}',
    '{"size":16}', '{"size":16,"pixels":"x"}', "<script>alert(1)</script>", 42, {}]) {
    assert.equal(Core.parseStoredProject(bad).status, "corrupt", JSON.stringify(bad));
    assert.equal(Core.parseStoredProject(bad).project, null);
  }
});

test("stored recents classification separates empty, valid, and corrupt", () => {
  assert.deepEqual(Core.parseStoredRecents(null), { status: "empty", recents: [] });
  assert.deepEqual(Core.parseStoredRecents('["#ff004d","bad","#FF004D"]'),
    { status: "valid", recents: ["#FF004D"] });
  for (const bad of ["{oops", '{"a":1}', '"#FF004D"', "7", 7]) {
    assert.equal(Core.parseStoredRecents(bad).status, "corrupt", JSON.stringify(bad));
  }
});

test("safe storage helpers never throw on blocked or missing storage", () => {
  const throwing = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); },
    removeItem() { throw new Error("blocked"); },
  };
  assert.deepEqual(Core.safeGetItem(throwing, "k"), { ok: false, value: null });
  assert.deepEqual(Core.safeGetItem(null, "k"), { ok: false, value: null });
  assert.equal(Core.safeSetItem(null, "k", "v"), false);
  assert.equal(Core.safeRemoveItem(throwing, "k"), false);
  assert.equal(Core.safeRemoveItem(null, "k"), false);
  const map = new Map();
  const store = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
  assert.deepEqual(Core.safeGetItem(store, "missing"), { ok: true, value: null });
  assert.equal(Core.safeSetItem(store, "k", "v"), true);
  assert.deepEqual(Core.safeGetItem(store, "k"), { ok: true, value: "v" });
  assert.equal(Core.safeRemoveItem(store, "k"), true);
  assert.deepEqual(Core.safeGetItem(store, "k"), { ok: true, value: null });
});
