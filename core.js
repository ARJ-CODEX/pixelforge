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
    // Fast path for already-canonical colors (the common case in flood fill
    // and project validation): avoids trim/uppercase allocations per pixel.
    if (typeof value === "string" && value.length === 7 && HEX_RE.test(value) && !/[a-f]/.test(value)) {
      return value;
    }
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

  // Classify a raw stored autosave without touching storage. Corrupt data
  // must be distinguishable from "nothing saved" so the app can preserve it
  // under a recovery key and ask the user instead of overwriting it.
  function parseStoredProject(raw) {
    if (raw === null || raw === undefined || raw === "") return { status: "empty", project: null };
    if (typeof raw !== "string") return { status: "corrupt", project: null };
    try {
      const project = validateProject(JSON.parse(raw));
      return project ? { status: "valid", project } : { status: "corrupt", project: null };
    } catch {
      return { status: "corrupt", project: null };
    }
  }

  function parseStoredRecents(raw) {
    if (raw === null || raw === undefined || raw === "") return { status: "empty", recents: [] };
    if (typeof raw !== "string") return { status: "corrupt", recents: [] };
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return { status: "corrupt", recents: [] };
      return { status: "valid", recents: normalizeRecents(parsed) };
    } catch {
      return { status: "corrupt", recents: [] };
    }
  }

  function normalizeRecents(value, limit = 8) {
    if (!Array.isArray(value)) return [];
    const out = [];
    if (!(limit > 0)) return [];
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
    if (event.pointerType === "pen" && ![0, 2, 5].includes(event.button)) return false;
    if (typeof event.buttons === "number" && event.buttons !== 0 && (event.buttons & 35) === 0) return false;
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

  // Storage access itself can throw (blocked cookies, sandboxed frames),
  // and a null storage means the getter already failed. Every helper here
  // is total: it reports failure instead of throwing into the editor.
  function safeSetItem(storage, key, value) {
    try { if (!storage) return false; storage.setItem(key, value); return true; } catch { return false; }
  }

  // Distinguishes "key absent" ({ ok: true, value: null }) from "storage
  // unreadable" ({ ok: false }), which callers must not treat as empty.
  function safeGetItem(storage, key) {
    try {
      if (!storage) return { ok: false, value: null };
      return { ok: true, value: storage.getItem(key) };
    } catch { return { ok: false, value: null }; }
  }

  function safeRemoveItem(storage, key) {
    try { if (!storage) return false; storage.removeItem(key); return true; } catch { return false; }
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
    // Precompute squared axis terms once per row/column: shape preview calls
    // this on every pointermove, and the boundary test probes 4 neighbours
    // per cell. Output is identical to evaluating the ellipse per probe.
    const xSq = new Map(), ySq = new Map();
    for (let x = x0 - 1; x <= x1 + 1; x++) { const d = (x - cx) / (rx + 0.5); xSq.set(x, d * d); }
    for (let y = y0 - 1; y <= y1 + 1; y++) { const d = (y - cy) / (ry + 0.5); ySq.set(y, d * d); }
    const inside = (x, y) => {
      if (rx === 0 || ry === 0) return x >= x0 && x <= x1 && y >= y0 && y <= y1;
      return xSq.get(x) + ySq.get(y) <= 1;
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
    // Fast path: with no mirroring the input is already the answer. This
    // runs per painted cell, so skipping Set/variant allocation matters.
    if (!mirrorX && !mirrorY) {
      return cells.every((c) => c.x >= 0 && c.y >= 0 && c.x < size && c.y < size)
        ? cells
        : cells.filter((c) => c.x >= 0 && c.y >= 0 && c.x < size && c.y < size);
    }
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
    if (!Number.isInteger(startX) || !Number.isInteger(startY)) return 0;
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
    if (file.size > maxBytes) {
      const limit = maxBytes >= 1024 * 1024 ? `${Math.round(maxBytes / (1024 * 1024))} MB` : `${Math.round(maxBytes / 1024)} KB`;
      return `The selected file is larger than ${limit}.`;
    }
    return null;
  }

  const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp", "image/x-ms-bmp"];

  function isSupportedImageType(type) {
    return IMAGE_TYPES.includes(String(type || "").toLowerCase());
  }

  // Read pixel dimensions from the file header before decoding, so a small
  // hostile file cannot force a giant bitmap allocation (decompression bomb).
  // Returns { width, height, format } or null when the header is unknown.
  function parseImageDimensions(bytes) {
    if (!bytes || bytes.length < 10) return null;
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const be16 = (i) => (u8[i] << 8) | u8[i + 1];
    const be32 = (i) => ((u8[i] << 24) | (u8[i + 1] << 16) | (u8[i + 2] << 8) | u8[i + 3]) >>> 0;
    const le16 = (i) => u8[i] | (u8[i + 1] << 8);
    const le32 = (i) => (u8[i] | (u8[i + 1] << 8) | (u8[i + 2] << 16) | (u8[i + 3] << 24)) >>> 0;
    const ascii = (i, n) => String.fromCharCode(...u8.slice(i, i + n));
    /* A successfully parsed header always reports its real dimensions,
       even absurd ones (>65535): the caller rejects oversized images
       before decoding instead of treating them as unknown (B4). */
    const valid = (width, height, format) =>
      width > 0 && height > 0 ? { width, height, format } : null;

    // PNG: IHDR width/height are big-endian at bytes 16..24.
    if (u8.length >= 24 && u8[0] === 0x89 && ascii(1, 3) === "PNG" && ascii(12, 4) === "IHDR") {
      return valid(be32(16), be32(20), "png");
    }
    // GIF: logical screen size is little-endian at bytes 6..10.
    if (ascii(0, 4) === "GIF8") return valid(le16(6), le16(8), "gif");
    // BMP: DIB header size at 14; BITMAPINFOHEADER+ stores signed LE size.
    if (ascii(0, 2) === "BM" && u8.length >= 26) {
      if (le32(14) >= 40) return valid(Math.abs(le32(18) | 0), Math.abs(le32(22) | 0), "bmp");
      if (le32(14) === 12) return valid(le16(18), le16(20), "bmp"); // BITMAPCOREHEADER
      return null;
    }
    // WebP: VP8X canvas size (24-bit LE, stored minus one) or VP8/VP8L frames.
    if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP" && u8.length >= 30) {
      const kind = ascii(12, 4);
      if (kind === "VP8X") {
        const w = 1 + (u8[24] | (u8[25] << 8) | (u8[26] << 16));
        const h = 1 + (u8[27] | (u8[28] << 8) | (u8[29] << 16));
        return valid(w, h, "webp");
      }
      if (kind === "VP8 " && u8.length >= 30) {
        return valid(le16(26) & 0x3fff, le16(28) & 0x3fff, "webp");
      }
      if (kind === "VP8L" && u8.length >= 25) {
        const bits = le32(21);
        return valid(1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff), "webp");
      }
      return null;
    }
    // JPEG: walk segments to a Start-Of-Frame marker (C0-CF except C4/C8/CC).
    if (u8[0] === 0xff && u8[1] === 0xd8) {
      let i = 2;
      while (i + 9 < u8.length) {
        if (u8[i] !== 0xff) return null;
        let marker = u8[i + 1];
        while (marker === 0xff && i + 2 < u8.length) { i++; marker = u8[i + 1]; }
        if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { i += 2; continue; }
        const length = be16(i + 2);
        if (length < 2) return null;
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return valid(be16(i + 7), be16(i + 5), "jpeg");
        }
        i += 2 + length;
      }
      return null;
    }
    return null;
  }

  const MAX_IMAGE_DIMENSION = 8192;
  const MAX_IMAGE_PIXELS = 33554432;
  const FORMAT_BY_TYPE = { "image/png": "png", "image/jpeg": "jpeg", "image/webp": "webp",
    "image/gif": "gif", "image/bmp": "bmp", "image/x-ms-bmp": "bmp" };
  // Fail-closed decode gate (C01): unknown/mismatched headers must never
  // reach a full-size decode, where a small file can claim giant dimensions.
  function imageImportDecision(dims, type) {
    if (!dims) return { ok: false, reason: "unrecognized" };
    if (FORMAT_BY_TYPE[String(type || "").toLowerCase()] !== dims.format) return { ok: false, reason: "mismatch" };
    if (dims.width > MAX_IMAGE_DIMENSION || dims.height > MAX_IMAGE_DIMENSION ||
        dims.width * dims.height > MAX_IMAGE_PIXELS) return { ok: false, reason: "too-large" };
    const scale = Math.min(1, 256 / Math.max(dims.width, dims.height));
    return { ok: true, resizeWidth: Math.max(1, Math.round(dims.width * scale)),
      resizeHeight: Math.max(1, Math.round(dims.height * scale)) };
  }

  // Map a pinch distance ratio onto discrete zoom levels. Thresholds sit at
  // the geometric midpoint between levels so pinch in/out feel symmetric.
  function pinchZoomIndex(startIndex, startDistance, distance, levels) {
    if (!Array.isArray(levels) || !levels.length) return 0;
    const start = Math.max(0, Math.min(levels.length - 1, startIndex | 0));
    if (!(startDistance > 0) || !(distance > 0)) return start;
    const target = levels[start] * (distance / startDistance);
    let best = 0;
    for (let i = 1; i < levels.length; i++) {
      if (target >= Math.sqrt(levels[i - 1] * levels[i])) best = i;
    }
    return best;
  }

  // Paid/Pro architecture. The free version is complete and genuinely
  // useful: every feature that exists today is free. Pro flags describe
  // planned additions only, so gating a current feature is impossible here.
  const PRO_FEATURES = ["layers", "animation-frames", "multiple-save-slots", "cloud-sync"];
  const FREE_FEATURES = ["drawing-tools", "mirror-and-transform", "image-import",
    "project-import-export", "png-export", "offline-pwa", "autosave"];

  function entitlementsFor(plan) {
    const pro = plan === "pro";
    const features = {};
    for (const feature of FREE_FEATURES) features[feature] = true;
    for (const feature of PRO_FEATURES) features[feature] = pro;
    return { plan: pro ? "pro" : "free", features };
  }

  function isFeatureEnabled(entitlements, feature) {
    return !!(entitlements && entitlements.features && entitlements.features[feature]);
  }

  // License keys use the form PF-XXXX-XXXX-XXXX-XXXX (letters/digits).
  // This validates format only; redemption opens when Pro launches and no
  // key unlocks anything before then.
  const LICENSE_KEY_RE = /^PF-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

  function normalizeLicenseKey(value) {
    if (typeof value !== "string") return null;
    const key = value.trim().toUpperCase();
    return LICENSE_KEY_RE.test(key) ? key : null;
  }

  return { SIZES, normalizeColor, normalizePixel, validateProject, parseStoredProject, parseStoredRecents, normalizeRecents, resizePixels, shouldStartPointer, shouldContinuePointer, lineCells, safeSetItem, safeGetItem, safeRemoveItem, rectCells, ellipseCells, shapeCells, mirrorCells, floodFillPixels, transformPixels, countCropLoss, rgbaToPixels, validateImportFile, IMAGE_TYPES, isSupportedImageType, parseImageDimensions, imageImportDecision, MAX_IMAGE_DIMENSION, MAX_IMAGE_PIXELS, pinchZoomIndex, PRO_FEATURES, FREE_FEATURES, entitlementsFor, isFeatureEnabled, normalizeLicenseKey };
});
