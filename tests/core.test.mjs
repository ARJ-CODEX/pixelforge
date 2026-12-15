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
  assert.equal(Core.shouldStartPointer({pointerId:1,isPrimary:true,pointerType:"mouse",button:2,buttons:2}, null), false);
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
