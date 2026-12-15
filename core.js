/* PixelForge core helpers: pure validation and geometry, shared by app and tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PixelForgeCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const SIZES = [16, 32, 64];
  const HEX_RE = /^#[0-9a-fA-F]{6}$/;

  function normalizeColor(value) {
    return typeof value === "string" && HEX_RE.test(value.trim())
      ? value.trim().toUpperCase()
      : null;
  }

  function normalizePixel(value) {
    if (value === null || value === undefined || value === "") return null;
    return normalizeColor(value);
  }

  function validateProject(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    if (!SIZES.includes(value.size) || !Array.isArray(value.pixels)) return null;
    const expected = value.size * value.size;
    // Compatibility: older saves may be short/long; pad/truncate safely.
    const pixels = Array.from({ length: expected }, (_, i) => normalizePixel(value.pixels[i]));
    return { size: value.size, pixels };
  }

  function normalizeRecents(value, limit = 8) {
    if (!Array.isArray(value)) return [];
    const out = [];
    for (const item of value) {
      const color = normalizeColor(item);
      if (color && !out.includes(color)) out.push(color);
      if (out.length >= limit) break;
    }
    return out;
  }

  function resizePixels(pixels, oldSize, newSize) {
    if (!SIZES.includes(oldSize) || !SIZES.includes(newSize) || !Array.isArray(pixels)) {
      throw new TypeError("Invalid canvas resize");
    }
    const out = new Array(newSize * newSize).fill(null);
    const copy = Math.min(oldSize, newSize);
    for (let y = 0; y < copy; y++) {
      for (let x = 0; x < copy; x++) {
        out[y * newSize + x] = normalizePixel(pixels[y * oldSize + x]);
      }
    }
    return out;
  }

  function shouldStartPointer(event, activePointerId) {
    if (!event || activePointerId !== null && activePointerId !== undefined) return false;
    if (event.isPrimary === false) return false;
    if (event.pointerType === "mouse" && event.button !== 0) return false;
    if (typeof event.buttons === "number" && event.buttons !== 0 && (event.buttons & 1) === 0) return false;
    return true;
  }

  function shouldContinuePointer(event, activePointerId) {
    if (!event || event.pointerId !== activePointerId) return false;
    if (event.pointerType === "mouse" && typeof event.buttons === "number" && (event.buttons & 1) === 0) return false;
    return true;
  }

  function lineCells(from, to) {
    const cells = [];
    let { x: x0, y: y0 } = from;
    const { x: x1, y: y1 } = to;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      cells.push({ x: x0, y: y0 });
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
    return cells;
  }

  function safeSetItem(storage, key, value) {
    try { storage.setItem(key, value); return true; } catch { return false; }
  }

  return { SIZES, normalizeColor, normalizePixel, validateProject, normalizeRecents, resizePixels, shouldStartPointer, shouldContinuePointer, lineCells, safeSetItem };
});
