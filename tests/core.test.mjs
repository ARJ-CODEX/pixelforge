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
  for (let i=0;i<250;i++) {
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
