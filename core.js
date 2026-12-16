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
    if (event.pointerType === "mouse" && event.button !== 0 && event.button !== 2) return false;
    if (typeof event.buttons === "number" && event.buttons !== 0 && (event.buttons & 3) === 0) return false;
    return true;
  }

  function shouldContinuePointer(event, activePointerId) {
    if (!event || event.pointerId !== activePointerId) return false;
    if (event.pointerType === "mouse" && typeof event.buttons === "number" && (event.buttons & 3) === 0) return false;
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

  function rectCells(from, to, filled = false) {
    const x0 = Math.min(from.x, to.x), x1 = Math.max(from.x, to.x);
    const y0 = Math.min(from.y, to.y), y1 = Math.max(from.y, to.y);
    const cells = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (filled || x === x0 || x === x1 || y === y0 || y === y1) cells.push({ x, y });
      }
    }
    return cells;
  }

  function ellipseCells(from, to, filled = false) {
    const x0 = Math.min(from.x, to.x), x1 = Math.max(from.x, to.x);
    const y0 = Math.min(from.y, to.y), y1 = Math.max(from.y, to.y);
    const rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const cells = [];
    const inside = (x, y) => {
      if (rx === 0 || ry === 0) return x >= x0 && x <= x1 && y >= y0 && y <= y1;
      const dx = (x - cx) / (rx + 0.5), dy = (y - cy) / (ry + 0.5);
      return dx * dx + dy * dy <= 1;
    };
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!inside(x, y)) continue;
        if (filled || !inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1)) {
          cells.push({ x, y });
        }
      }
    }
    return cells;
  }

  function shapeCells(tool, from, to) {
    if (tool === "line") return lineCells(from, to);
    if (tool === "rect") return rectCells(from, to);
    if (tool === "ellipse") return ellipseCells(from, to);
    return [{ x: to.x, y: to.y }];
  }

  function mirrorCells(cells, size, mirrorX, mirrorY) {
    const seen = new Set();
    const out = [];
    for (const cell of cells) {
      const variants = [cell];
      if (mirrorX) variants.push({ x: size - 1 - cell.x, y: cell.y });
      if (mirrorY) variants.push({ x: cell.x, y: size - 1 - cell.y });
      if (mirrorX && mirrorY) variants.push({ x: size - 1 - cell.x, y: size - 1 - cell.y });
      for (const v of variants) {
        const key = v.y * size + v.x;
        if (v.x < 0 || v.y < 0 || v.x >= size || v.y >= size || seen.has(key)) continue;
        seen.add(key);
        out.push(v);
      }
    }
    return out;
  }

  function floodFillPixels(pixels, size, startX, startY, fillColor) {
    const fill = normalizeColor(fillColor);
    if (!SIZES.includes(size) || !Array.isArray(pixels) || !fill) return 0;
    if (startX < 0 || startY < 0 || startX >= size || startY >= size) return 0;
    const target = normalizePixel(pixels[startY * size + startX]);
    if (target === fill) return 0;
    let changed = 0;
    const stack = [[startX, startY]];
    const seen = new Uint8Array(size * size);
    while (stack.length) {
      const [x, y] = stack.pop();
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const i = y * size + x;
      if (seen[i]) continue;
      seen[i] = 1;
      if (normalizePixel(pixels[i]) !== target) continue;
      pixels[i] = fill;
      changed++;
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    return changed;
  }

  function transformPixels(pixels, size, operation) {
    if (!SIZES.includes(size) || !Array.isArray(pixels)) throw new TypeError("Invalid transform");
    const out = new Array(size * size).fill(null);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let nx = x, ny = y;
        if (operation === "flip-horizontal") nx = size - 1 - x;
        else if (operation === "flip-vertical") ny = size - 1 - y;
        else if (operation === "rotate-right") { nx = size - 1 - y; ny = x; }
        else if (operation === "rotate-left") { nx = y; ny = size - 1 - x; }
        else throw new TypeError("Unknown transform");
        out[ny * size + nx] = normalizePixel(pixels[y * size + x]);
      }
    }
    return out;
  }

  function countCropLoss(pixels, oldSize, newSize) {
    if (!Array.isArray(pixels) || newSize >= oldSize) return 0;
    let lost = 0;
    for (let y = 0; y < oldSize; y++) {
      for (let x = 0; x < oldSize; x++) {
        if ((x >= newSize || y >= newSize) && normalizePixel(pixels[y * oldSize + x])) lost++;
      }
    }
    return lost;
  }

  // Sample decoded RGBA data (hostile input) onto a square canvas. Center
  // sampling keeps hard pixel edges; mostly transparent pixels stay empty.
  function rgbaToPixels(data, width, height, size) {
    if (!SIZES.includes(size) || !data || !(width > 0) || !(height > 0)) return null;
    if (data.length < width * height * 4) return null;
    const side = Math.min(width, height);
    const offsetX = Math.floor((width - side) / 2);
    const offsetY = Math.floor((height - side) / 2);
    const out = new Array(size * size).fill(null);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const sx = offsetX + Math.min(side - 1, Math.floor(((x + 0.5) / size) * side));
        const sy = offsetY + Math.min(side - 1, Math.floor(((y + 0.5) / size) * side));
        const i = (sy * width + sx) * 4;
        const alpha = data[i + 3];
        if (alpha < 128) continue;
        const hex = [data[i], data[i + 1], data[i + 2]]
          .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
          .join("");
        out[y * size + x] = `#${hex}`.toUpperCase();
      }
    }
    return out;
  }

  function validateImportFile(file, maxBytes = 10 * 1024 * 1024) {
    if (!file || typeof file.size !== "number") return "No file was selected.";
    if (file.size === 0) return "The selected file is empty.";
    if (file.size > maxBytes) return "The selected file is larger than 10 MB.";
    return null;
  }

  return { SIZES, normalizeColor, normalizePixel, validateProject, normalizeRecents, resizePixels, shouldStartPointer, shouldContinuePointer, lineCells, safeSetItem, rectCells, ellipseCells, shapeCells, mirrorCells, floodFillPixels, transformPixels, countCropLoss, rgbaToPixels, validateImportFile };
});
