/* ============================================================
   PixelForge — Pixel art editor logic
   Vanilla JavaScript. No dependencies. Autosaves to localStorage.
   ============================================================ */

"use strict";

/* ---------- Palette (16 colors) ---------- */
const PALETTE = [
  "#000000", "#1D2B53", "#7E2553", "#008751",
  "#AB5236", "#5F574F", "#C2C3C7", "#FFF1E8",
  "#FF004D", "#FFA300", "#FFEC27", "#00E436",
  "#29ADFF", "#83769C", "#FF77A8", "#FFCCAA",
];

const Core = window.PixelForgeCore;
const MAX_UNDO = 60;
const SIZES = Core.SIZES;
const ZOOM_LEVELS = [1, 1.5, 2, 3];

/* ---------- State ---------- */
const state = {
  size: 16,
  pixels: [],        // Array(size*size) of hex color or null (transparent)
  tool: "pencil",
  color: "#FF004D",
  showGrid: true,
  zoomIndex: 0,
  cursor: { x: 0, y: 0 },
  mirrorX: false,
  mirrorY: false,
};

const SHAPE_TOOLS = ["line", "rect", "ellipse"];

let undoStack = [];
let redoStack = [];
let recents = [];
let drawing = false;
let activePointerId = null;
let lastCell = null;
let dirtyCells = new Set();
let renderFrame = 0;
let lastLayoutKey = "";
let preStroke = null; // pixels before a stroke, to roll back on pinch
let preStrokeRedo = null; // redo stack before stroke; restored on no-op
let strokeChanged = false; // did the active stroke change any pixel?
let shapePreview = new Set(); // cell indices painted by the live shape preview
let paintedCount = 0;
let cellPx = 16; // cached CSS size of one cell (set by layoutCanvases)
let stagePx = 0; // cached CSS size of the whole stage
let canvasRect = null; // cached canvas bounding rect; invalidated on scroll/resize/layout
let swatchEls = []; // cached palette + recent swatches
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const prefersReducedMotion = () => reducedMotionQuery.matches;
let strokeTool = null; // effective tool for the active stroke (right-click erase, Alt pick)
let shapeStart = null;
let shapeBase = null; // pixels before shape preview, restored on each move
let keyboardAnchor = null;
let storageFailed = false;
/* Storage-safety state. Corrupt stored data is preserved under recovery
   keys and never overwritten until the user chooses; a save from another
   tab pauses this tab the same way. lastSaved* hold the exact strings this
   tab believes are stored, so unchanged flushes (pagehide) write nothing
   and cannot clobber a newer save from another tab. */
const PROJECT_KEY = "pixelforge.project";
const RECENTS_KEY = "pixelforge.recents";
const PROJECT_RECOVERY_KEY = "pixelforge.project.recovery";
const RECENTS_RECOVERY_KEY = "pixelforge.recents.recovery";
let corruptProjectRaw = null;
let corruptRecentsRaw = null;
let staleTab = false;
let recentsStale = false;
let storageUnavailable = false;
let recoveryCopyFailed = false;
let dirtyWhileBlocked = false;
let lastSavedProject = null;
let lastSavedRecents = null;
const saveBlocked = () => corruptProjectRaw !== null || staleTab;
const recentsBlocked = () => corruptRecentsRaw !== null || recentsStale;
const touchPointers = new Map(); // pointerId -> {x, y} for two-finger gestures
let gesture = null; // active pinch/pan gesture; drawing is suspended while set
let gestureBlocked = false; // B14: after a gesture ends with fingers still down, wait for all to lift
let storageWarned = false;

/* ---------- DOM handles ---------- */
const $ = (id) => document.getElementById(id);

const canvas = $("pixel-canvas");
const gridCanvas = $("grid-canvas");
const frame = $("canvas-frame");
const stage = $("canvas-stage");
const keyboardCursor = $("keyboard-cursor");
const posLabel = $("pos-label");
const toolLabel = $("tool-label");
const emptyHint = $("empty-hint");

const currentSwatch = $("current-swatch");
const currentHex = $("current-hex");
const customColor = $("custom-color");
const paletteEl = $("palette");
const recentsEl = $("recents");

const undoBtn = $("undo-btn");
const toastEl = $("toast");
// Cache 2D contexts once: getContext() per cell/per frame is needless work
// on the drawing hot path.
const ctx = canvas.getContext("2d");
const gridCtx = gridCanvas.getContext("2d");
let toastTimer = 0;
let toastHideTimer = 0;
function showToast(message, type = "success") {
  toastEl.textContent = message;
  toastEl.dataset.type = type;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  clearTimeout(toastHideTimer);
  // Force one style flush so the transition starts from the hidden state
  // on the very next paint (double-rAF added two frames of dead time).
  void toastEl.offsetWidth;
  toastEl.classList.add("show");
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
    toastHideTimer = setTimeout(
      () => { toastEl.hidden = true; },
      prefersReducedMotion() ? 0 : 220
    );
  }, 2600);
}
function setPosLabel(text) {
  if (posLabel.textContent !== text) posLabel.textContent = text;
}
const redoBtn = $("redo-btn");

/* ---------- Grid helpers ---------- */
function initGrid(size) {
  state.size = size;
  state.pixels = new Array(size * size).fill(null);
}

const idx = (x, y) => y * state.size + x;

function getPixel(x, y) {
  return state.pixels[idx(x, y)];
}

function setPixel(x, y, color) {
  state.pixels[idx(x, y)] = color;
}

/* ---------- Rendering (incremental for fluid strokes) ---------- */
function updateEmptyHint() {
  if (emptyHint && emptyHint.hidden !== (paintedCount > 0)) {
    emptyHint.hidden = paintedCount > 0;
    canvasRect = null; // hint toggle shifts the canvas
  }
}

const rgbCache = new Map();
function rgbOf(hex) {
  let rgb = rgbCache.get(hex);
  if (!rgb) {
    rgb = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    if (rgbCache.size > 512) rgbCache.clear();
    rgbCache.set(hex, rgb);
  }
  return rgb;
}

let imageData = null;
// Full redraw through one ImageData blit. Per-pixel fillRect with a fillStyle
// change per cell was the main cost of fills, transforms, undo, and shape
// previews on a dense 64x64 canvas.
function renderPixels() {
  if (canvas.width !== state.size || canvas.height !== state.size) {
    canvas.width = state.size;
    canvas.height = state.size;
    imageData = null;
  }
  if (!imageData) imageData = ctx.createImageData(state.size, state.size);
  const data = imageData.data;
  let painted = 0;
  for (let i = 0; i < state.pixels.length; i++) {
    const c = state.pixels[i];
    const o = i * 4;
    if (!c) { data[o + 3] = 0; continue; }
    const [r, g, b] = rgbOf(c);
    data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255;
    painted++;
  }
  paintedCount = painted;
  ctx.putImageData(imageData, 0, 0);
}

function render() {
  dirtyCells.clear();
  renderPixels();
  updateEmptyHint();
  layoutCanvases();
}

function renderCell(i) {
  const x = i % state.size;
  const y = Math.floor(i / state.size);
  ctx.clearRect(x, y, 1, 1);
  const c = state.pixels[i];
  if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }
}

function scheduleCellRender(x, y) {
  dirtyCells.add(idx(x, y));
  if (renderFrame) return;
  renderFrame = requestAnimationFrame(flushCellRender);
}

function flushCellRender() {
  if (renderFrame) cancelAnimationFrame(renderFrame);
  renderFrame = 0;
  if (!dirtyCells.size) return;
  // A large dirty set (big shape preview, mirror stroke) is cheaper as one
  // ImageData blit than hundreds of clearRect/fillRect pairs.
  if (dirtyCells.size > 256) { dirtyCells.clear(); renderPixels(); return; }
  for (const i of dirtyCells) renderCell(i);
  dirtyCells.clear();
}

/* Fit by default; zoom enlarges the stage inside a scrollable frame.
   Layout reads (clientWidth) and grid redraws happen only when the layout
   key actually changes, never per pointermove. */
function layoutCanvases() {
  const available = Math.max(160, frame.clientWidth - 16);
  const fitCell = Math.max(2, Math.floor(available / state.size));
  const cell = Math.max(2, Math.round(fitCell * ZOOM_LEVELS[state.zoomIndex]));
  const cssSize = cell * state.size;
  // Grid backing store follows devicePixelRatio (capped at 2) so lines stay
  // crisp on retina screens; the pixel canvas stays 1 cell = 1 backing pixel
  // and scales with image-rendering: pixelated.
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const key = [cssSize, state.size, state.showGrid, dpr].join(":");
  cellPx = cell;
  stagePx = cssSize;
  if (key === lastLayoutKey) { positionKeyboardCursor(); return; }
  lastLayoutKey = key;
  canvasRect = null;
  stage.style.width = `${cssSize}px`;
  stage.style.height = `${cssSize}px`;
  for (const el of [canvas, gridCanvas]) {
    el.style.width = `${cssSize}px`;
    el.style.height = `${cssSize}px`;
  }
  const backing = Math.round(cssSize * dpr);
  if (gridCanvas.width !== backing || gridCanvas.height !== backing) {
    gridCanvas.width = backing;
    gridCanvas.height = backing;
  }
  const g = gridCtx;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, cssSize, cssSize);
  if (state.showGrid) {
    // Batch lines into one path per style group instead of 2*(size-1)
    // separate stroke calls.
    const groups = [
      { style: cell < 8 ? "rgba(255,255,255,0.055)" : "rgba(255,255,255,0.11)", major: false },
      { style: "rgba(212,175,55,0.34)", major: true },
    ];
    g.lineWidth = 1;
    for (const group of groups) {
      g.strokeStyle = group.style;
      g.beginPath();
      for (let i = 1; i < state.size; i++) {
        if ((i % 8 === 0) !== group.major) continue;
        const p = i * cell + 0.5;
        g.moveTo(p, 0); g.lineTo(p, cssSize);
        g.moveTo(0, p); g.lineTo(cssSize, p);
      }
      g.stroke();
    }
  }
  positionKeyboardCursor();
}

let lastCursorTransform = "";
let lastCursorCell = 0;
function positionKeyboardCursor() {
  if (cellPx !== lastCursorCell) {
    lastCursorCell = cellPx;
    keyboardCursor.style.width = `${cellPx}px`;
    keyboardCursor.style.height = `${cellPx}px`;
  }
  const transform = `translate(${state.cursor.x * cellPx}px, ${state.cursor.y * cellPx}px)`;
  if (transform !== lastCursorTransform) {
    lastCursorTransform = transform;
    keyboardCursor.style.transform = transform;
  }
}

/* ---------- Pointer → cell mapping ---------- */
function cellFromEvent(e) {
  // The rect only changes on scroll/resize/layout (all invalidate the cache),
  // so pointermove does not force a layout read on every event.
  if (!canvasRect) canvasRect = canvas.getBoundingClientRect();
  const rect = canvasRect;
  const x = Math.floor(((e.clientX - rect.left) / rect.width) * state.size);
  const y = Math.floor(((e.clientY - rect.top) / rect.height) * state.size);
  if (x < 0 || y < 0 || x >= state.size || y >= state.size) return null;
  return { x, y };
}

/* ---------- History ---------- */
function snapshot() {
  // Plain array copy: JSON.stringify of a dense 64x64 canvas on every
  // pointerdown (and again on pointerup to detect no-ops) was a visible
  // hitch before the first pixel of a stroke could paint.
  return { size: state.size, pixels: [...state.pixels] };
}

function pushUndo() {
  undoStack.push(snapshot());
  // Bound memory on large canvases: a 64x64 snapshot is far bigger than 16x16.
  const cap = state.size >= 64 ? 30 : MAX_UNDO;
  while (undoStack.length > cap) undoStack.shift();
  redoStack = [];
  updateHistoryButtons();
}

function applySnapshot(snap) {
  keyboardAnchor = null;
  flushCellRender();
  const s = Core.validateProject(snap);
  if (!s) return;
  state.size = s.size;
  state.pixels = s.pixels;
  state.cursor.x = Math.min(state.cursor.x, state.size - 1);
  state.cursor.y = Math.min(state.cursor.y, state.size - 1);
  syncSizeButtons();
  render();
  save();
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(snapshot());
  applySnapshot(undoStack.pop());
  updateHistoryButtons();
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(snapshot());
  applySnapshot(redoStack.pop());
  updateHistoryButtons();
}

function updateHistoryButtons() {
  undoBtn.disabled = undoStack.length === 0;
  redoBtn.disabled = redoStack.length === 0;
}

/* ---------- Tools ---------- */
function paintCells(cells, color) {
  let changed = false;
  for (const cell of Core.mirrorCells(cells, state.size, state.mirrorX, state.mirrorY)) {
    const before = getPixel(cell.x, cell.y);
    if (before === color) continue;
    setPixel(cell.x, cell.y, color);
    if (!before && color) paintedCount++;
    else if (before && !color) paintedCount--;
    scheduleCellRender(cell.x, cell.y);
    changed = true;
  }
  return changed;
}

function applyTool(cell, tool = state.tool) {
  const { x, y } = cell;
  if (state.cursor.x !== x || state.cursor.y !== y) {
    state.cursor = { x, y };
    positionKeyboardCursor();
  }
  if (tool === "pencil" || tool === "eraser") {
    return paintCells([cell], tool === "pencil" ? state.color : null);
  }
  if (tool === "picker") {
    const c = getPixel(x, y);
    if (c) setColor(c);
    else showToast("That cell is transparent.", "error");
    return false;
  }
  if (tool === "fill") {
    let total = 0;
    for (const seed of Core.mirrorCells([{ x, y }], state.size, state.mirrorX, state.mirrorY))
      total += Core.floodFillPixels(state.pixels, state.size, seed.x, seed.y, state.color);
    if (total > 0) render();
    return total > 0;
  }
  return false;
}

function strokeTo(cell) {
  const cells = lastCell ? Core.lineCells(lastCell, cell) : [cell];
  for (const c of cells) {
    if (applyTool(c, strokeTool || state.tool)) strokeChanged = true;
  }
}

let lastPreviewCell = null;
function previewShape(cell) {
  if (!shapeStart || !shapeBase) return;
  // Pointermove fires far more often than the cell changes (a 64x64 cell is
  // ~7 CSS px at fit zoom); identical previews are pure waste.
  if (lastPreviewCell && lastPreviewCell.x === cell.x && lastPreviewCell.y === cell.y) return;
  lastPreviewCell = { x: cell.x, y: cell.y };
  // Diff against the previous preview and repaint only cells that entered
  // or left the shape. The old path restored the whole pixel array and did
  // a full render + forced grid relayout on every pointermove.
  const cells = Core.mirrorCells(
    Core.shapeCells(strokeTool, shapeStart, cell), state.size, state.mirrorX, state.mirrorY
  );
  const next = new Set(cells.map((c) => idx(c.x, c.y)));
  for (const i of shapePreview) {
    if (next.has(i)) continue;
    state.pixels[i] = shapeBase[i];
    scheduleCellRender(i % state.size, Math.floor(i / state.size));
  }
  for (const i of next) {
    if (state.pixels[i] === state.color) continue;
    state.pixels[i] = state.color;
    scheduleCellRender(i % state.size, Math.floor(i / state.size));
  }
  shapePreview = next;
  state.cursor = { x: cell.x, y: cell.y };
  positionKeyboardCursor();
}

/* ---------- Pointer events ---------- */
function finishStroke(event) {
  if (!drawing || (event && event.pointerId !== activePointerId)) return;
  drawing = false;
  activePointerId = null;
  lastCell = null;
  // A shape preview counts as a change only if it painted over something
  // different from the pre-stroke artwork.
  if (shapeBase && shapePreview.size) {
    for (const i of shapePreview) {
      if (shapeBase[i] !== state.color) { strokeChanged = true; break; }
    }
    paintedCount = state.pixels.reduce((n, p) => n + (p ? 1 : 0), 0);
  }
  strokeTool = null;
  shapeStart = null;
  shapeBase = null;
  shapePreview = new Set();
  lastPreviewCell = null;
  flushCellRender();
  if (!strokeChanged) {
    // No-op stroke (picker tap, erasing empty cells): drop its undo entry
    // and restore the redo stack pushUndo cleared.
    undoStack.pop();
    if (preStrokeRedo) redoStack = preStrokeRedo;
    updateHistoryButtons();
  }
  preStrokeRedo = null;
  strokeChanged = false;
  preStroke = null;
  updateEmptyHint();
  save();
}

function cancelStrokeForGesture() {
  // A second finger means the user wants to pan/zoom, not draw: roll the
  // partial stroke back so pinch never leaves stray pixels behind.
  if (drawing && preStroke !== null) {
    const restored = Core.validateProject(preStroke);
    if (restored) { state.size = restored.size; state.pixels = restored.pixels; }
    undoStack.pop();
    if (preStrokeRedo) redoStack = preStrokeRedo;
    updateHistoryButtons();
    render();
  }
  preStrokeRedo = null;
  drawing = false;
  activePointerId = null;
  lastCell = null;
  strokeTool = null;
  shapeStart = null;
  shapeBase = null;
  shapePreview = new Set();
  lastPreviewCell = null;
  strokeChanged = false;
  preStroke = null;
}

function gestureMetrics() {
  const a = touchPointers.get(gesture.ids[0]);
  const b = touchPointers.get(gesture.ids[1]);
  if (!a || !b) return null;
  return {
    distance: Math.hypot(a.x - b.x, a.y - b.y),
    midX: (a.x + b.x) / 2,
    midY: (a.y + b.y) / 2,
  };
}

function beginGesture() {
  cancelStrokeForGesture();
  gesture = { ids: [...touchPointers.keys()].slice(0, 2) };
  const m = gestureMetrics();
  const rect = frame.getBoundingClientRect();
  gesture = {
    ids: gesture.ids,
    frameClientWidth: frame.clientWidth,
    frameClientHeight: frame.clientHeight,
    startDistance: Math.max(1, m.distance),
    startZoomIndex: state.zoomIndex,
    // Content point under the fingers, in stage coordinates, so zoom keeps
    // the artwork anchored under the pinch midpoint while panning. The
    // frame rect is cached for the gesture: reading it (and offsetWidth)
    // on every move after writing scroll positions forces layout thrash.
    frameLeft: rect.left,
    frameTop: rect.top,
    anchorX: frame.scrollLeft + (m.midX - rect.left) - Math.max(0, (frame.clientWidth - (stagePx || 1)) / 2),
    anchorY: frame.scrollTop + (m.midY - rect.top) - Math.max(0, (frame.clientHeight - (stagePx || 1)) / 2),
    startStageSize: stagePx || 1,
  };
  setPosLabel("Pinch to zoom · drag to pan");
}

function moveGesture() {
  if (!gesture || touchPointers.size < 2) return;
  const m = gestureMetrics();
  if (!m) return;
  const nextZoom = Core.pinchZoomIndex(gesture.startZoomIndex, gesture.startDistance, m.distance, ZOOM_LEVELS);
  if (nextZoom !== state.zoomIndex) setZoom(nextZoom, { keepScroll: true });
  const scale = (stagePx || 1) / gesture.startStageSize;
  const offX = Math.max(0, (gesture.frameClientWidth - (stagePx || 1)) / 2);
  const offY = Math.max(0, (gesture.frameClientHeight - (stagePx || 1)) / 2);
  frame.scrollLeft = gesture.anchorX * scale + offX - (m.midX - gesture.frameLeft);
  frame.scrollTop = gesture.anchorY * scale + offY - (m.midY - gesture.frameTop);
}

canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch") {
    touchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* best-effort */ }
    if (gestureBlocked) { e.preventDefault(); return; }
    if (touchPointers.size === 2) { e.preventDefault(); beginGesture(); return; }
    if (touchPointers.size > 2 || gesture) { e.preventDefault(); return; }
  }
  if (gesture) return;
  if (!Core.shouldStartPointer(e, activePointerId)) return;
  canvasRect = canvas.getBoundingClientRect();
  const cell = cellFromEvent(e);
  if (!cell) return;
  e.preventDefault();
  canvas.focus({ preventScroll: true });
  // Right mouse button erases; Alt-click picks, whatever tool is selected.
  strokeTool = e.altKey ? "picker"
    : ((e.pointerType === "mouse" || e.pointerType === "pen") && (e.button === 2 || e.button === 5) ? "eraser" : state.tool);
  preStroke = snapshot();
  preStrokeRedo = redoStack;
  pushUndo();
  strokeChanged = false;
  shapePreview = new Set();
  lastPreviewCell = null;
  drawing = true;
  activePointerId = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* capture is best-effort */ }
  if (SHAPE_TOOLS.includes(strokeTool)) {
    shapeStart = cell;
    shapeBase = [...state.pixels];
    previewShape(cell);
  } else if (applyTool(cell, strokeTool)) {
    strokeChanged = true;
  }
  lastCell = cell;
  setPosLabel(`x: ${cell.x} · y: ${cell.y}`);
});

canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch" && touchPointers.has(e.pointerId)) {
    touchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture) { e.preventDefault(); moveGesture(); return; }
  }
  if (gesture) return;
  const cell = cellFromEvent(e);
  if (!drawing) {
    setPosLabel(cell ? `x: ${cell.x} · y: ${cell.y}` : `${state.size} × ${state.size} canvas`);
    return;
  }
  if (!Core.shouldContinuePointer(e, activePointerId)) { finishStroke(e); return; }
  if (!cell) {
    // Pointer capture keeps events flowing outside the canvas; clamp shape
    // previews to the edge instead of freezing them.
    if (SHAPE_TOOLS.includes(strokeTool)) {
      const rect = canvasRect || canvas.getBoundingClientRect();
      const clamped = {
        x: Math.max(0, Math.min(state.size - 1, Math.floor(((e.clientX - rect.left) / rect.width) * state.size))),
        y: Math.max(0, Math.min(state.size - 1, Math.floor(((e.clientY - rect.top) / rect.height) * state.size))),
      };
      previewShape(clamped);
      lastCell = clamped;
    } else {
      lastCell = null; // re-entry must not paint a chord across the canvas
    }
    return;
  }
  if (strokeTool === "fill" || strokeTool === "picker") return;
  e.preventDefault();
  if (SHAPE_TOOLS.includes(strokeTool)) {
    previewShape(cell);
  } else {
    // Replay coalesced samples so fast strokes stay smooth and gap-free
    // even when the browser batches pointermove delivery to frame rate.
    const samples = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
    if (samples.length > 1) {
      for (const sample of samples) {
        const sampleCell = cellFromEvent(sample);
        if (!sampleCell) continue;
        strokeTo(sampleCell);
        lastCell = sampleCell;
      }
    } else {
      strokeTo(cell);
    }
  }
  lastCell = cell;
  setPosLabel(`x: ${cell.x} · y: ${cell.y}`);
});

function endPointer(e) {
  if (e.pointerType === "touch") touchPointers.delete(e.pointerId);
  if (gesture) {
    // B14: the gesture ends when one of its own two fingers lifts; a third
    // finger must not take over the metrics and jump the zoom/pan. Block
    // new gestures/drawing until every finger has lifted.
    if (!touchPointers.has(gesture.ids[0]) || !touchPointers.has(gesture.ids[1])) {
      gesture = null;
      gestureBlocked = touchPointers.size > 0;
    }
    return;
  }
  if (gestureBlocked && touchPointers.size === 0) gestureBlocked = false;
  finishStroke(e);
}
canvas.addEventListener("pointerup", endPointer);
function cancelPointer(e) {
  if (e.pointerType === "touch") touchPointers.delete(e.pointerId);
  if (gesture) { endPointer(e); return; }
  if (drawing && e.pointerId === activePointerId) cancelStrokeForGesture();
  if (gestureBlocked && touchPointers.size === 0) gestureBlocked = false;
}
canvas.addEventListener("pointercancel", cancelPointer);
canvas.addEventListener("lostpointercapture", (e) => { if (drawing) cancelPointer(e); });
// Trackpad pinch arrives as Ctrl+wheel; zoom around the pointer instead of
// letting the browser zoom the whole page. Plain wheel scrolls the frame.
let wheelZoomFrame = 0;
let wheelZoomDirection = 0;
frame.addEventListener("wheel", (e) => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  // Trackpads emit a burst of ctrl+wheel events per pinch; coalesce them
  // into one zoom step per animation frame instead of relayout per event.
  wheelZoomDirection = e.deltaY < 0 ? 1 : -1;
  if (wheelZoomFrame) return;
  wheelZoomFrame = requestAnimationFrame(() => {
    wheelZoomFrame = 0;
    setZoom(state.zoomIndex + wheelZoomDirection);
  });
}, { passive: false });
frame.addEventListener("scroll", () => { canvasRect = null; }, { passive: true });
window.addEventListener("scroll", () => { canvasRect = null; }, { passive: true });
canvas.addEventListener("pointerleave", () => { if (!drawing) setPosLabel(`${state.size} × ${state.size} canvas`); });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("focus", () => { keyboardCursor.hidden = false; positionKeyboardCursor(); });
canvas.addEventListener("blur", () => { keyboardCursor.hidden = true; });

/* ---------- Colors & palette ---------- */
function setColor(input, { remember = true } = {}) {
  const color = Core.normalizeColor(input);
  if (!color) return;
  state.color = color;
  currentSwatch.style.background = color;
  if (document.activeElement !== currentHex) currentHex.value = color.toUpperCase();
  currentHex.removeAttribute("aria-invalid");
  customColor.value = color;

  if (remember) {
    recents = [color, ...recents.filter((c) => c !== color)].slice(0, 8);
    renderRecents();
    saveRecents();
  }
  syncActiveSwatches(color);
}

// The custom-color input fires continuously while picking; walk the cached
// swatch list and touch the DOM only where the active state actually flips.
function syncActiveSwatches(color) {
  for (const s of swatchEls) {
    const active = s.dataset.color?.toLowerCase() === color.toLowerCase();
    if (s.classList.contains("active") === active) continue;
    s.classList.toggle("active", active);
    s.setAttribute("aria-pressed", String(active));
  }
}

function buildPalette() {
  for (const color of PALETTE) {
    paletteEl.appendChild(makeSwatch(color));
  }
  swatchEls = [...paletteEl.children];
}

function makeSwatch(color) {
  const s = document.createElement("button");
  s.type = "button";
  s.className = "swatch";
  s.setAttribute("aria-pressed", String(color.toUpperCase() === state.color.toUpperCase()));
  s.style.background = color;
  s.dataset.color = color;
  s.title = color.toUpperCase();
  s.setAttribute("aria-label", `Color ${color}`);
  s.addEventListener("click", () => setColor(color));
  return s;
}

function renderRecents() {
  // Rebuilding the list must not drop keyboard focus to <body>.
  const focusedColor = recentsEl.contains(document.activeElement)
    ? document.activeElement.dataset.color
    : null;
  recentsEl.replaceChildren();
  if (!recents.length) {
    const note = document.createElement("span");
    note.className = "recent-empty";
    note.textContent = "Colors you use will appear here.";
    recentsEl.appendChild(note);
  }
  for (const color of recents) recentsEl.appendChild(makeSwatch(color));
  swatchEls = [...paletteEl.children, ...recentsEl.querySelectorAll(".swatch")];
  if (focusedColor) {
    const target = recentsEl.querySelector(`[data-color="${focusedColor}"]`)
      || recentsEl.querySelector(".swatch");
    if (target) target.focus({ preventScroll: true });
  }
}

/* ---------- Persistence ---------- */
// Reading window.localStorage itself throws when storage is blocked
// (cookies off, sandboxed frame). Resolve it through this guard every
// time so a blocked browser warns instead of crashing the editor.
function storageOrNull() {
  try { return window.localStorage; } catch { return null; }
}
function readStored(key) {
  const result = Core.safeGetItem(storageOrNull(), key);
  if (!result.ok) markStorageUnavailable();
  return result;
}
function markStorageUnavailable() {
  if (storageUnavailable) return;
  storageUnavailable = true;
  storageFailed = true;
  const banner = $("storage-unavailable");
  if (banner) banner.hidden = false;
}
let recentsStorageFailed = false;
let recentsStorageWarned = false;
function noteStorageResult(ok, kind = "project") {
  if (kind === "recents") {
    recentsStorageFailed = !ok;
    if (!ok && !recentsStorageWarned) {
      recentsStorageWarned = true;
      showToast("Recent colors could not be saved: browser storage is full or unavailable.", "error");
    }
    if (ok) recentsStorageWarned = false;
    return ok;
  }
  storageFailed = !ok;
  if (!ok && !storageWarned) {
    storageWarned = true;
    showToast("Autosave failed: browser storage is full or unavailable. Export your artwork now.", "error");
  }
  if (ok) {
    storageWarned = false;
    if (storageUnavailable) {
      storageUnavailable = false;
      const banner = $("storage-unavailable");
      if (banner) banner.hidden = true;
    }
  }
  return ok;
}

function projectPayload() {
  return JSON.stringify({ size: state.size, pixels: state.pixels });
}

function showStaleWarning(message) {
  $("stale-warning").hidden = false;
  canvasRect = null;
  showToast(message, "error");
}

// force is reserved for explicit user choices (Keep this tab, Replace
// preserved data). Every other write first re-reads storage: if another
// tab (or a delete-all) changed the stored value since this tab last
// saw it, this tab pauses instead of overwriting newer work. This also
// covers pagehide/visibilitychange flushes and missed storage events.
function save({ force = false } = {}) {
  const payload = projectPayload();
  if (payload === lastSavedProject && !force) return true; // unchanged: write nothing
  // B2: force (Keep this tab) must never overwrite preserved corrupt data;
  // only the explicit Replace choice clears corruptProjectRaw first.
  if (corruptProjectRaw !== null) { dirtyWhileBlocked = true; return false; }
  if (saveBlocked() && !force) {
    dirtyWhileBlocked = true;
    return false;
  }
  const store = storageOrNull();
  if (!store) { markStorageUnavailable(); return noteStorageResult(false); }
  if (!force) {
    const current = Core.safeGetItem(store, PROJECT_KEY);
    if (!current.ok) { markStorageUnavailable(); return noteStorageResult(false); }
    if (current.value === payload) { lastSavedProject = payload; dirtyWhileBlocked = false; return true; }
    if (current.value !== lastSavedProject) {
      staleTab = true;
      dirtyWhileBlocked = true;
      showStaleWarning("Artwork changed or was deleted in another tab. This tab is paused so it cannot overwrite it.");
      return false;
    }
  }
  const ok = noteStorageResult(Core.safeSetItem(store, PROJECT_KEY, payload));
  if (ok) { lastSavedProject = payload; dirtyWhileBlocked = false; }
  return ok;
}

function saveRecents({ force = false } = {}) {
  let payload = JSON.stringify(recents);
  if (payload === lastSavedRecents && !force) return true;
  if (corruptRecentsRaw !== null) { dirtyWhileBlocked = true; return false; } // B2
  if (recentsBlocked() && !force) { dirtyWhileBlocked = true; return false; }
  const store = storageOrNull();
  if (!store) { markStorageUnavailable(); return noteStorageResult(false, "recents"); }
  if (!force) {
    const current = Core.safeGetItem(store, RECENTS_KEY);
    if (!current.ok) { markStorageUnavailable(); return noteStorageResult(false, "recents"); }
    if (current.value === payload) { lastSavedRecents = payload; return true; }
    if (current.value !== lastSavedRecents) {
      const parsed = Core.parseStoredRecents(current.value);
      if (parsed.status === "valid") {
        // Another tab picked colors too: merge instead of overwriting.
        recents = Core.normalizeRecents([...recents, ...parsed.recents]);
        renderRecents();
        payload = JSON.stringify(recents);
        if (payload === current.value) { lastSavedRecents = payload; return true; }
      } else if (parsed.status === "corrupt") {
        corruptRecentsRaw = current.value;
        preserveCorrupt(RECENTS_RECOVERY_KEY, current.value);
        dirtyWhileBlocked = true;
        showStorageWarning();
        return false;
      } else {
        // Deleted or cleared in another tab: do not resurrect old colors.
        recentsStale = true;
        dirtyWhileBlocked = true;
        showStaleWarning("Saved data was deleted in another tab. This tab is paused so it cannot restore it silently.");
        return false;
      }
    }
  }
  const ok = noteStorageResult(Core.safeSetItem(store, RECENTS_KEY, payload), "recents");
  if (ok) lastSavedRecents = payload;
  return ok;
}

// Flush the latest pixels when the page is hidden or closed, including a
// stroke still in progress, so a killed tab does not lose the last edit.
// Unchanged, blocked, or externally superseded saves write nothing.
window.addEventListener("pagehide", () => { flushCellRender(); save(); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { flushCellRender(); save(); }
});

// A dropped file must never navigate the editor away (B2).
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());

window.addEventListener("beforeunload", (e) => {
  if (window.__arjExiting) return; // user already confirmed Exit (B1)
  const payload = projectPayload();
  const unsavedWork = payload !== lastSavedProject && (paintedCount > 0 || lastSavedProject !== null);
  if (!unsavedWork || (!storageFailed && !dirtyWhileBlocked)) return;
  e.preventDefault();
  e.returnValue = "";
});

// Preserve corrupt bytes under a recovery key. An earlier, different
// recovery copy is kept: the corrupt original also stays in place until
// the user chooses, so nothing is lost either way. Returns whether a
// recovery copy exists afterwards.
function preserveCorrupt(recoveryKey, raw) {
  const store = storageOrNull();
  const existing = Core.safeGetItem(store, recoveryKey);
  if (existing.ok && existing.value === raw) return true;
  if (existing.ok && existing.value !== null) {
    // An older, different recovery copy exists: keep it and store the
    // current bytes alongside, so the claim "preserved" stays true.
    const second = Core.safeGetItem(store, recoveryKey + ".2");
    if (second.ok && second.value === raw) return true;
    const ok = Core.safeSetItem(store, recoveryKey + ".2", raw);
    if (!ok) recoveryCopyFailed = true;
    return ok;
  }
  const ok = Core.safeSetItem(store, recoveryKey, raw);
  if (!ok) recoveryCopyFailed = true;
  return ok;
}

function showStorageWarning() {
  const parts = [];
  if (corruptProjectRaw !== null) parts.push("artwork autosave");
  if (corruptRecentsRaw !== null) parts.push("recent colors");
  if (!parts.length) return;
  $("storage-reopen-btn").hidden = true;
  $("storage-warning-text").textContent =
    `Your saved ${parts.join(" and ")} could not be read. ` +
    (recoveryCopyFailed
      ? "PixelForge could not copy it, but the original is untouched and will not be overwritten until you choose what to do. "
      : "PixelForge preserved a copy and will not overwrite it until you choose what to do. ") +
    "Edits you make now are not saved yet.";
  $("storage-warning").hidden = false;
  canvasRect = null;
  showToast("Saved data could not be read and was preserved. Choose what to do in the warning above the canvas.", "error");
}

function loadSaved() {
  const { ok, value: raw } = readStored(PROJECT_KEY);
  if (!ok) return false;
  const parsed = Core.parseStoredProject(raw);
  if (parsed.status === "valid") {
    state.size = parsed.project.size;
    state.pixels = parsed.project.pixels;
    lastSavedProject = raw;
    return true;
  }
  if (parsed.status === "corrupt") {
    corruptProjectRaw = raw;
    preserveCorrupt(PROJECT_RECOVERY_KEY, raw);
  }
  return false;
}

function loadJSONRecents() {
  const { ok, value: raw } = readStored(RECENTS_KEY);
  if (!ok) return [];
  const parsed = Core.parseStoredRecents(raw);
  if (parsed.status === "valid") { lastSavedRecents = raw; return parsed.recents; }
  if (parsed.status === "corrupt") {
    corruptRecentsRaw = raw;
    preserveCorrupt(RECENTS_RECOVERY_KEY, raw);
  }
  return [];
}

/* Corrupt-data choices: download the preserved bytes, replace them with
   the current canvas, or keep them and stay unsaved for this session.
   Keep is reversible: a persistent button reopens these options. */
$("storage-download-btn").addEventListener("click", () => {
  const sections = [];
  if (corruptProjectRaw !== null) sections.push(`PixelForge corrupt artwork autosave:\n${corruptProjectRaw}`);
  if (corruptRecentsRaw !== null) sections.push(`PixelForge corrupt recent colors:\n${corruptRecentsRaw}`);
  if (!sections.length) return;
  downloadBlob(new Blob([sections.join("\n\n")], { type: "text/plain" }), "pixelforge-preserved-data.txt",
    "Preserved data downloaded. It is still in browser storage until you replace it.");
});
$("storage-replace-btn").addEventListener("click", () => {
  // If another tab already resolved or replaced the damaged data, do not
  // overwrite that newer work with this tab's canvas.
  if (corruptProjectRaw !== null) {
    const current = readStored(PROJECT_KEY);
    if (current.ok && current.value !== null && current.value !== corruptProjectRaw) {
      corruptProjectRaw = null;
      corruptRecentsRaw = null;
      $("storage-warning").hidden = true;
      $("storage-reopen-btn").hidden = true;
      staleTab = true;
      dirtyWhileBlocked = true;
      showStaleWarning("Saved data changed in another tab. Reload to use the newer artwork, or keep this tab to overwrite it.");
      return;
    }
  }
  if (corruptRecentsRaw !== null) {
    const current = readStored(RECENTS_KEY);
    if (current.ok && current.value !== null && current.value !== corruptRecentsRaw) {
      const parsed = Core.parseStoredRecents(current.value);
      if (parsed.status === "valid") {
        recents = parsed.recents;
        lastSavedRecents = current.value;
        renderRecents();
      }
    }
  }
  const hadCorruptProject = corruptProjectRaw !== null;
  const hadCorruptRecents = corruptRecentsRaw !== null;
  corruptProjectRaw = null;
  corruptRecentsRaw = null;
  recoveryCopyFailed = false;
  $("storage-warning").hidden = true;
  $("storage-reopen-btn").hidden = true;
  // The recovery copies have served their purpose; remove them so a
  // future corruption is preserved fresh instead of keeping stale bytes.
  const store = storageOrNull();
  Core.safeRemoveItem(store, PROJECT_RECOVERY_KEY);
  Core.safeRemoveItem(store, PROJECT_RECOVERY_KEY + ".2");
  Core.safeRemoveItem(store, RECENTS_RECOVERY_KEY);
  Core.safeRemoveItem(store, RECENTS_RECOVERY_KEY + ".2");
  lastSavedProject = null;
  if (lastSavedRecents === null || recentsStale) lastSavedRecents = null;
  recentsStale = false;
  const projectOk = hadCorruptProject ? save({ force: true }) : save();
  const recentsOk = hadCorruptRecents ? saveRecents({ force: true }) : saveRecents();
  if (projectOk && recentsOk) showToast("Damaged save replaced. Autosave is on again.");
});
$("storage-keep-btn").addEventListener("click", () => {
  $("storage-warning").hidden = true;
  $("storage-reopen-btn").hidden = false;
  showToast("Preserved data kept. This session will not autosave; export your artwork to keep it. Use the button above the canvas to change your choice.", "error");
  $("storage-reopen-btn").focus({ preventScroll: true });
});
$("storage-reopen-btn").addEventListener("click", () => {
  showStorageWarning();
  $("storage-warning-title").focus({ preventScroll: true });
});

/* Stale-tab guard: another tab saved, deleted, or cleared the artwork.
   Pause this tab's autosave and let the user reload the newer work or
   keep this tab. Recent colors sync from the other tab when valid. */
window.addEventListener("storage", (e) => {
  if (e.key === null) {
    // localStorage.clear() in another tab: never resurrect deleted data.
    if (corruptProjectRaw !== null || corruptRecentsRaw !== null) { showStorageWarning(); return; }
    if (lastSavedProject === null && lastSavedRecents === null) return;
    staleTab = true;
    recentsStale = true;
    dirtyWhileBlocked = true;
    showStaleWarning("Saved data was deleted in another tab. This tab is paused so it cannot restore it silently.");
    return;
  }
  if (e.key === RECENTS_KEY) {
    if (corruptRecentsRaw !== null || e.newValue === lastSavedRecents) return;
    if (e.newValue === null) {
      recentsStale = true;
      dirtyWhileBlocked = true;
      showStaleWarning("Saved data was deleted in another tab. This tab is paused so it cannot restore it silently.");
      return;
    }
    const parsed = Core.parseStoredRecents(e.newValue);
    if (parsed.status === "valid") {
      recents = Core.normalizeRecents([...recents, ...parsed.recents]);
      lastSavedRecents = e.newValue;
      recentsStale = false;
      if (!staleTab) $("stale-warning").hidden = true;
      renderRecents();
    } else if (parsed.status === "corrupt") {
      corruptRecentsRaw = e.newValue;
      preserveCorrupt(RECENTS_RECOVERY_KEY, e.newValue);
      showStorageWarning();
    }
    return;
  }
  if (e.key !== PROJECT_KEY) return;
  if (corruptProjectRaw !== null) {
    if (e.newValue !== corruptProjectRaw) {
      showToast("Preserved saved data changed in another tab. Review the options above the canvas before replacing it.", "error");
      if ($("storage-warning").hidden) $("storage-reopen-btn").hidden = false;
    }
    return;
  }
  if (e.newValue === lastSavedProject) return;
  if (e.newValue !== null && e.newValue === projectPayload()) {
    lastSavedProject = e.newValue; // both tabs hold identical artwork
    return;
  }
  staleTab = true;
  dirtyWhileBlocked = true;
  showStaleWarning("Artwork changed or was deleted in another tab. This tab is paused so it cannot overwrite it.");
});
$("stale-reload-btn").addEventListener("click", () => {
  // staleTab stays set, so the pagehide flush during reload writes nothing.
  dirtyWhileBlocked = false;
  location.reload();
});
$("stale-keep-btn").addEventListener("click", () => {
  const wasStale = staleTab, wasRecentsStale = recentsStale;
  staleTab = false;
  recentsStale = false;
  $("stale-warning").hidden = true;
  if (wasStale) lastSavedProject = null;
  if (wasRecentsStale) lastSavedRecents = null;
  const projectOk = wasStale ? save({ force: true }) : save();
  const recentsOk = wasRecentsStale ? saveRecents({ force: true }) : saveRecents();
  if (projectOk && recentsOk) showToast("This tab kept. Its artwork is now the saved version.");
  else if (corruptProjectRaw !== null || corruptRecentsRaw !== null) showStorageWarning();
});

/* ---------- Export ---------- */
function exportPNG(scale) {
  flushCellRender();
  const size = state.size;
  const out = document.createElement("canvas");
  out.width = size * scale;
  out.height = size * scale;
  const outCtx = out.getContext("2d");
  // The backing canvas already holds exact pixels; one scaled drawImage
  // with smoothing off replaces up to 4096 fillRect calls.
  outCtx.imageSmoothingEnabled = false;
  outCtx.drawImage(canvas, 0, 0, out.width, out.height);

  downloadCanvasPNG(out, `pixelforge-${size}x${size}@${scale}x.png`,
    `Exported ${size}×${size} PNG at ×${scale}`);
}

function downloadCanvasPNG(canvasEl, filename, successMessage) {
  if (canvasEl.toBlob) {
    canvasEl.toBlob((blob) => {
      if (!blob) { showToast("PNG export failed. Please try again.", "error"); return; }
      downloadBlob(blob, filename, successMessage);
    }, "image/png");
    return;
  }
  const a = document.createElement("a");
  a.download = filename;
  a.href = canvasEl.toDataURL("image/png");
  a.click();
  showToast(successMessage);
}

/* On the Linux desktop shell, exports go through a real native save dialog
   (ArjNative.saveFile) and success is only reported after the file is
   written; cancelling the dialog says so. In a browser/Android shell the
   classic download anchor is used. */
function downloadBlob(blob, filename, successMessage) {
  if (window.ArjNative && typeof window.ArjNative.saveFile === "function") {
    blob.arrayBuffer()
      .then((buf) => window.ArjNative.saveFile(filename, new Uint8Array(buf)))
      .then((result) => {
        if (result && result.ok) showToast(successMessage || "Saved.");
        else if (result && result.canceled) showToast("Save canceled. Nothing was written.");
        else showToast("Save failed. Please try again.", "error");
      })
      .catch(() => showToast("Save failed. Please try again.", "error"));
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  if (successMessage) showToast(successMessage);
}

function exportProject() {
  const payload = JSON.stringify({ app: "PixelForge", version: 1, size: state.size, pixels: state.pixels }, null, 2);
  downloadBlob(new Blob([payload], { type: "application/json" }), `pixelforge-${state.size}x${state.size}.json`,
    "Project JSON exported.");
}

function applyImportedProject(project, message) {
  keyboardAnchor = null;
  pushUndo();
  state.size = project.size;
  state.pixels = project.pixels;
  state.cursor.x = Math.min(state.cursor.x, state.size - 1);
  state.cursor.y = Math.min(state.cursor.y, state.size - 1);
  lastLayoutKey = "";
  syncSizeButtons();
  render();
  save();
  updateHistoryButtons();
  showToast(message);
}

let importToken = 0;
async function importProjectFile(file) {
  const token = ++importToken;
  const problem = Core.validateImportFile(file, 2 * 1024 * 1024);
  if (problem) { showToast(problem, "error"); return; }
  try {
    const parsed = JSON.parse(await file.text());
    if (token !== importToken) return; // a newer import superseded this one
    const project = Core.validateProject(parsed);
    if (!project) { showToast("That file is not a valid PixelForge project.", "error"); return; }
    applyImportedProject(project, "Project imported. Undo is available.");
  } catch {
    showToast("Could not read that project file.", "error");
  }
}

async function importImageFile(file) {
  const token = ++importToken;
  const problem = Core.validateImportFile(file);
  if (problem) { showToast(problem, "error"); return; }
  if (!Core.isSupportedImageType(file.type)) {
    showToast("Please choose a PNG, JPEG, WebP, GIF, or BMP image.", "error");
    return;
  }
  let bitmap = null;
  try {
    // Parse dimensions from the whole (<=10 MB) file before decoding and
    // fail closed: an unrecognized or type-mismatched header never reaches
    // a full-size decode (decompression-bomb guard, C01).
    let dims = null;
    try { dims = Core.parseImageDimensions(new Uint8Array(await file.arrayBuffer())); }
    catch { dims = null; }
    const decision = Core.imageImportDecision(dims, file.type);
    if (!decision.ok) {
      showToast(decision.reason === "too-large"
        ? "That image is too large to import safely."
        : "Could not decode that image.", "error");
      return;
    }
    // Scaled decode is mandatory; on failure we reject rather than fall
    // back to decoding at full size.
    bitmap = await createImageBitmap(file, {
      resizeWidth: decision.resizeWidth, resizeHeight: decision.resizeHeight,
      resizeQuality: "high", imageOrientation: "from-image"
    });
    if (bitmap.width > 512 || bitmap.height > 512) {
      showToast("That image is too large to import safely.", "error");
      return;
    }
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const ctx = off.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height).data;
    if (token !== importToken) return;
    const pixels = Core.rgbaToPixels(data, width, height, state.size);
    if (!pixels) { showToast("Could not decode that image.", "error"); return; }
    applyImportedProject(
      { size: state.size, pixels },
      `Image imported onto the ${state.size}×${state.size} canvas. Undo is available.`
    );
  } catch {
    showToast("Could not decode that image.", "error");
  } finally {
    if (bitmap && bitmap.close) bitmap.close();
  }
}

/* ---------- Canvas actions ---------- */
function confirmAction(title, body, confirmLabel) {
  if (typeof window.__arjConfirm === "function") return window.__arjConfirm(title, body, confirmLabel);
  return Promise.resolve(confirm(body));
}

async function changeSize(size) {
  keyboardAnchor = null;
  if (!SIZES.includes(size) || size === state.size) return;
  flushCellRender();
  const lost = Core.countCropLoss(state.pixels, state.size, size);
  if (lost > 0 && !(await confirmAction("Resize canvas?", `Resizing to ${size}×${size} will crop ${lost} painted pixel${lost === 1 ? "" : "s"}. Continue? Undo can restore them.`, "Resize"))) {
    syncSizeButtons();
    return;
  }
  pushUndo();
  state.pixels = Core.resizePixels(state.pixels, state.size, size);
  state.size = size;
  state.cursor.x = Math.min(state.cursor.x, size - 1);
  state.cursor.y = Math.min(state.cursor.y, size - 1);
  lastLayoutKey = "";
  syncSizeButtons();
  render();
  save();
  updateHistoryButtons();
  showToast(`Canvas resized to ${size}×${size}; artwork preserved. Undo is available.`);
}

function syncSizeButtons() {
  document.querySelectorAll(".size-btn[data-size]").forEach((b) => {
    const active = Number(b.dataset.size) === state.size;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
}

async function clearCanvas() {
  keyboardAnchor = null;
  if (!paintedCount) return;
  if (!(await confirmAction("Clear canvas?", "Clear the whole canvas? Undo can restore it.", "Clear"))) return;
  pushUndo();
  state.pixels = state.pixels.map(() => null);
  render();
  save();
  showToast("Canvas cleared. Undo is available.");
}

/* ---------- Share card (branded, viral loop) ---------- */
function shareArtwork() {
  flushCellRender();
  const w = 900;
  const h = 520;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d");
  x.imageSmoothingEnabled = false;

  // Abyss background + red vignette
  x.fillStyle = "#0A0A0C";
  x.fillRect(0, 0, w, h);
  const vignette = x.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, 520);
  vignette.addColorStop(0, "rgba(229, 9, 20, 0.10)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0)");
  x.fillStyle = vignette;
  x.fillRect(0, 0, w, h);

  // Metallic gold frame
  const frame = x.createLinearGradient(0, 0, w, h);
  frame.addColorStop(0, "#FFD75E");
  frame.addColorStop(1, "#C9962C");
  x.strokeStyle = frame;
  x.lineWidth = 4;
  x.strokeRect(24, 24, w - 48, h - 48);

  // Brand header
  x.textAlign = "left";
  x.font = "700 40px 'Segoe UI', system-ui, sans-serif";
  x.fillStyle = "#F5F5F7";
  x.fillText("Pixel", 56, 96);
  x.fillStyle = "#E50914";
  x.fillText("Forge", 56 + x.measureText("Pixel").width, 96);

  // Artwork centered with a gold hairline frame
  const scale = Math.max(2, Math.floor(320 / state.size));
  const px = state.size * scale;
  const ox = (w - px) / 2;
  const oy = 140 + (330 - px) / 2;
  x.fillStyle = "#141418";
  x.fillRect(ox - 12, oy - 12, px + 24, px + 24);
  for (let yy = 0; yy < state.size; yy++) {
    for (let xx = 0; xx < state.size; xx++) {
      if ((xx + yy) % 2 === 0) {
        x.fillStyle = "rgba(255, 255, 255, 0.05)";
        x.fillRect(ox + xx * scale, oy + yy * scale, scale, scale);
      }
    }
  }
  x.drawImage(canvas, ox, oy, px, px);
  x.strokeStyle = "rgba(201, 150, 44, 0.5)";
  x.lineWidth = 2;
  x.strokeRect(ox - 6, oy - 6, px + 12, px + 12);

  // Footer
  x.fillStyle = "#9A9AA8";
  x.font = "600 16px 'Segoe UI', system-ui, sans-serif";
  x.fillText("arj-codex.github.io/pixelforge", 56, h - 56);
  const ember = x.createLinearGradient(0, h - 46, 360, h - 46);
  ember.addColorStop(0, "#FF1E3C");
  ember.addColorStop(1, "#FFC93C");
  x.fillStyle = ember;
  x.font = "700 16px 'Segoe UI', system-ui, sans-serif";
  x.fillText("FORGE · A.R.J", 56, h - 28);

  downloadCanvasPNG(c, "pixelforge-artwork.png", "Branded artwork card exported.");
}

/* ---------- Events ---------- */
document.querySelectorAll(".tool-btn[data-tool]").forEach((btn) => {
  btn.addEventListener("click", () => setTool(btn.dataset.tool));
});

const TOOL_LABELS = {
  pencil: "Pencil — draw pixels",
  eraser: "Eraser — clear pixels",
  fill: "Fill — fill an area",
  picker: "Color picker — tap a pixel to copy its color",
  line: "Line — drag to draw",
  rect: "Rectangle — drag to draw",
  ellipse: "Ellipse — drag to draw",
};

function setTool(tool) {
  state.tool = tool;
  if (toolLabel) toolLabel.textContent = TOOL_LABELS[tool] || tool;
  keyboardAnchor = null;
  document.querySelectorAll(".tool-btn[data-tool]").forEach((b) => {
    const active = b.dataset.tool === tool;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
}

$("grid-btn").addEventListener("click", () => {
  state.showGrid = !state.showGrid;
  $("grid-btn").classList.toggle("active", state.showGrid);
  $("grid-btn").setAttribute("aria-pressed", String(state.showGrid));
  lastLayoutKey = "";
  layoutCanvases();
});

$("clear-btn").addEventListener("click", clearCanvas);
undoBtn.addEventListener("click", undo);
redoBtn.addEventListener("click", redo);
$("share-btn").addEventListener("click", shareArtwork);

document.querySelectorAll(".size-btn[data-size]").forEach((btn) => {
  btn.addEventListener("click", () => changeSize(Number(btn.dataset.size)));
});

function applyTransform(operation, label) {
  keyboardAnchor = null;
  if (!paintedCount) { showToast("The canvas is empty.", "error"); return; }
  flushCellRender();
  pushUndo();
  state.pixels = Core.transformPixels(state.pixels, state.size, operation);
  render();
  save();
  updateHistoryButtons();
  showToast(`${label}. Undo is available.`);
}
$("flip-h-btn").addEventListener("click", () => applyTransform("flip-horizontal", "Flipped left-right"));
$("flip-v-btn").addEventListener("click", () => applyTransform("flip-vertical", "Flipped top-bottom"));
$("rotate-btn").addEventListener("click", () => applyTransform("rotate-right", "Rotated 90 degrees"));

function setMirror(axis, value) {
  if (axis === "x") state.mirrorX = value; else state.mirrorY = value;
  const btn = $(axis === "x" ? "mirror-x-btn" : "mirror-y-btn");
  btn.classList.toggle("active", value);
  btn.setAttribute("aria-pressed", String(value));
  showToast(`Mirror ${axis === "x" ? "left-right" : "top-bottom"} ${value ? "on" : "off"}.`);
}
$("mirror-x-btn").addEventListener("click", () => setMirror("x", !state.mirrorX));
$("mirror-y-btn").addEventListener("click", () => setMirror("y", !state.mirrorY));

$("export-project-btn").addEventListener("click", exportProject);
$("export-main-btn").addEventListener("click", () => exportPNG(16));

/* ---------- Pro / support (architecture only; nothing is locked) ---------- */
$("license-activate-btn").addEventListener("click", () => {
  const status = $("license-status");
  const key = Core.normalizeLicenseKey($("license-key").value);
  if (!key) {
    $("license-key").setAttribute("aria-invalid", "true");
    status.textContent = "That key format is not valid. Keys look like PF-XXXX-XXXX-XXXX-XXXX.";
    return;
  }
  $("license-key").removeAttribute("aria-invalid");
  // Honest state: format is valid, but redemption is not open yet and the
  // free plan already includes every current feature.
  status.textContent = "Key format accepted. Activation opens when Pro launches; your free plan already includes every current feature.";
});
$("import-image-btn").addEventListener("click", () => $("import-image").click());
$("import-project-btn").addEventListener("click", () => $("import-project").click());
$("import-image").addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (file) importImageFile(file);
});
$("import-project").addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if (file) importProjectFile(file);
});

currentHex.addEventListener("change", () => {
  const value = currentHex.value.trim();
  const color = Core.normalizeColor(value.startsWith("#") ? value : `#${value}`);
  if (!color) {
    currentHex.setAttribute("aria-invalid", "true");
    showToast("Enter a hex color such as #FF004D.", "error");
    currentHex.value = state.color;
    return;
  }
  currentHex.value = color;
  setColor(color);
});

document.querySelectorAll("[data-scale]").forEach((btn) => {
  btn.addEventListener("click", () => exportPNG(Number(btn.dataset.scale)));
});

customColor.addEventListener("input", (e) =>
  setColor(e.target.value, { remember: false }) // live preview without polluting recents
);
customColor.addEventListener("change", (e) => setColor(e.target.value));

document.addEventListener("keydown", (e) => {
  if (drawing || gesture) return; // no undo/tool/apply interleaving mid-stroke
  if (document.querySelector(".arj-exit-backdrop")) return; // B12: exit dialog owns keys first
  if (document.querySelector(".arj-guide-backdrop")) return; // guide owns keys
  if (e.key === "Escape" && menuOpen) { e.preventDefault(); closeMenu(); return; }
  if (menuOpen) {
    if (e.key === "Tab") trapTab(e, menu);
    return; // tool shortcuts must not fire behind the modal menu
  }
  if (e.target === canvas && ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"," ","Enter","Escape"].includes(e.key)) {
    e.preventDefault();
    if (e.key === "Escape") { keyboardAnchor = null; showToast("Shape cancelled."); return; }
    const step = e.shiftKey ? 8 : 1;
    if (e.key === "ArrowLeft") state.cursor.x = Math.max(0, state.cursor.x - step);
    if (e.key === "ArrowRight") state.cursor.x = Math.min(state.size - 1, state.cursor.x + step);
    if (e.key === "ArrowUp") state.cursor.y = Math.max(0, state.cursor.y - step);
    if (e.key === "ArrowDown") state.cursor.y = Math.min(state.size - 1, state.cursor.y + step);
    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
      if (SHAPE_TOOLS.includes(state.tool) && !keyboardAnchor) {
        keyboardAnchor = { ...state.cursor };
        showToast("Shape start set. Move the cursor and press Space again to finish.");
      } else {
        const redoBefore = redoStack;
        pushUndo();
        let changed;
        if (SHAPE_TOOLS.includes(state.tool) && keyboardAnchor) {
          changed = paintCells(Core.shapeCells(state.tool, keyboardAnchor, { ...state.cursor }), state.color);
          keyboardAnchor = null;
        } else {
          changed = applyTool({ ...state.cursor });
        }
        flushCellRender();
        if (!changed) { undoStack.pop(); redoStack = redoBefore; updateHistoryButtons(); }
        updateEmptyHint();
        save();
      }
    }
    setPosLabel(`x: ${state.cursor.x} · y: ${state.cursor.y}`);
    positionKeyboardCursor();
    return;
  }
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable) return;
  if (e.altKey) return;
  const k = e.key.toLowerCase();

  if (e.ctrlKey || e.metaKey) {
    if (k === "z") {
      e.preventDefault();
      e.shiftKey ? redo() : undo();
    } else if (k === "y") {
      e.preventDefault();
      redo();
    }
    return; // leave every other browser shortcut (Ctrl+F, Ctrl+S…) untouched
  }

  if (k === "b") setTool("pencil");
  else if (k === "e") setTool("eraser");
  else if (k === "f") setTool("fill");
  else if (k === "i") setTool("picker");
  else if (k === "l") setTool("line");
  else if (k === "r") setTool("rect");
  else if (k === "o") setTool("ellipse");
  else if (k === "m") e.shiftKey ? setMirror("y", !state.mirrorY) : setMirror("x", !state.mirrorX);
  else if (k === "g") $("grid-btn").click();
  else if (k === "+" || k === "=") setZoom(state.zoomIndex + 1);
  else if (k === "-" || k === "_") setZoom(state.zoomIndex - 1);
  else if (k === "0") setZoom(0);
});

function trapTab(e, container) {
  const focusable = [...container.querySelectorAll("a[href], button:not([disabled])")]
    .filter((el) => el.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

/* ---------- Zoom ---------- */
function setZoom(index, { keepScroll = false, force = false } = {}) {
  const next = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, index));
  // Repeated zoom-in at maximum (wheel bursts, held keys) must not relayout.
  if (next === state.zoomIndex && !force) return;
  const oldStage = stagePx || 1;
  const oldOffX = Math.max(0, (frame.clientWidth - oldStage) / 2);
  const oldOffY = Math.max(0, (frame.clientHeight - oldStage) / 2);
  const centerX = frame.scrollLeft + frame.clientWidth / 2 - oldOffX;
  const centerY = frame.scrollTop + frame.clientHeight / 2 - oldOffY;
  state.zoomIndex = next;
  $("zoom-fit").setAttribute("aria-pressed", String(state.zoomIndex === 0));
  $("zoom-fit").classList.toggle("active", state.zoomIndex === 0);
  $("zoom-out").disabled = state.zoomIndex === 0;
  $("zoom-in").disabled = state.zoomIndex === ZOOM_LEVELS.length - 1;
  lastLayoutKey = "";
  layoutCanvases();
  if (!keepScroll && stagePx) {
    const scale = stagePx / oldStage;
    const offX = Math.max(0, (frame.clientWidth - stagePx) / 2);
    const offY = Math.max(0, (frame.clientHeight - stagePx) / 2);
    frame.scrollLeft = centerX * scale + offX - frame.clientWidth / 2;
    frame.scrollTop = centerY * scale + offY - frame.clientHeight / 2;
  }
}
$("zoom-in").addEventListener("click", () => setZoom(state.zoomIndex + 1));
$("zoom-out").addEventListener("click", () => setZoom(state.zoomIndex - 1));
$("zoom-fit").addEventListener("click", () => setZoom(0));

/* ---------- Navigation menu / Back ---------- */
const menu = $("app-menu");
const menuBackdrop = $("menu-backdrop");
const menuBtn = $("menu-btn");
let menuReturnFocus = null;
let menuPushedState = false;
let menuOpen = false;
let menuCloseTimer = 0;

function openMenu({ fromHistory = false } = {}) {
  if (menuOpen) return;
  menuOpen = true;
  clearTimeout(menuCloseTimer);
  menuReturnFocus = document.activeElement;
  menu.inert = false;
  menu.hidden = false;
  menuBackdrop.hidden = false;
  void menu.offsetWidth; // flush styles so the slide starts next paint
  document.body.classList.add("menu-open");
  menuBtn.setAttribute("aria-expanded", "true");
  if (fromHistory) menuPushedState = true;
  else try { history.pushState({ pixelforgeMenu: true }, "", "#menu"); menuPushedState = true; } catch { menuPushedState = false; }
  $("menu-back").focus();
}

function closeMenu({ fromHistory = false, keepHistoryEntry = false } = {}) {
  if (!menuOpen) return;
  menuOpen = false;
  document.body.classList.remove("menu-open");
  menuBtn.setAttribute("aria-expanded", "false");
  // The closing menu stays visible briefly for its animation; inert keeps
  // keyboard and assistive-tech focus out of it during that window.
  menu.inert = true;
  if (menuPushedState && !fromHistory && !keepHistoryEntry) history.back();
  menuPushedState = false;
  if (menuReturnFocus?.focus) menuReturnFocus.focus({ preventScroll: true });
  // Let the slide-out finish before hiding; hiding immediately (the old
  // behavior) meant the close transition never played. Focus and ARIA state
  // settle instantly, and CSS makes the closing menu non-interactive.
  clearTimeout(menuCloseTimer);
  menuCloseTimer = setTimeout(() => {
    menu.hidden = true;
    menuBackdrop.hidden = true;
  }, prefersReducedMotion() ? 0 : 240);
}

menu.inert = true;
menuBtn.addEventListener("click", () => openMenu());
$("menu-guide").addEventListener("click", () => {
  // Hand the menu's history entry to the guide (it replaces #menu with
  // #guide). Calling history.back() here raced the guide's pushState and
  // the resulting popstate closed the guide immediately.
  closeMenu({ keepHistoryEntry: true });
  const guideButton = document.querySelector(".arj-guide-button");
  if (guideButton) guideButton.click();
});
$("menu-back").addEventListener("click", () => closeMenu());
$("menu-close").addEventListener("click", () => closeMenu());
menuBackdrop.addEventListener("click", () => closeMenu());
menu.querySelectorAll("[data-menu-link]").forEach((link) => link.addEventListener("click", (e) => {
  // Closing calls history.back(); letting the anchor also navigate races it
  // and can send Back past the app. Scroll manually instead.
  e.preventDefault();
  const target = document.querySelector(link.getAttribute("href"));
  closeMenu();
  if (target) {
    target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    const focusable = target.querySelector("button, input, [tabindex]");
    if (focusable) focusable.focus({ preventScroll: true });
  }
}));
window.addEventListener("popstate", () => {
  // Sync from history state: Forward to #menu reopens; a stale popstate
  // after rapid close/reopen sees the new #menu entry and does nothing.
  if (history.state && history.state.pixelforgeMenu) { if (!menuOpen) openMenu({ fromHistory: true }); }
  else if (menuOpen) closeMenu({ fromHistory: true });
});

let resizeFrame = 0;
window.addEventListener("resize", () => {
  canvasRect = null;
  if (resizeFrame) return;
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0;
    layoutCanvases();
  });
});

/* ---------- Boot ---------- */
function init() {
  buildPalette();
  if (!loadSaved()) initGrid(16);
  recents = loadJSONRecents();
  syncSizeButtons();
  renderRecents();
  setColor(state.color, { remember: false });
  setTool(state.tool);
  setZoom(0, { force: true });
  render();
  updateHistoryButtons();
  showStorageWarning();
  if (storageUnavailable) {
    showToast("Browser storage is unavailable, so autosave is off. Export your artwork to keep it.", "error");
  }
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

init();

/* ---- Back law (2026-12-17) by A.R.J ----
   Internal Back is immediate unless unsaved data or a running operation
   would be lost. Back on the root screen (Android) and closing the desktop
   window ask Stay/Exit first. The Android shell calls __arjBack(); the
   desktop shell calls __arjRequestExit() and closes only if it resolves
   true. */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  var NAME = "PixelForge", RED_DOMINANT = false;
  var open = false, settle = null, backdropEl = null, lastFocus = null;

  function warning() { try { return ((storageFailed || dirtyWhileBlocked) && projectPayload() !== lastSavedProject ? "Your latest artwork could not be autosaved because storage is blocked or full, so exiting may lose it." : null) || null; } catch (e) { return null; } }
  function flush() { try { save(); } catch (e) { /* best effort before exit */ } }
  function closeDialog(result) {
    if (!open) return;
    open = false;
    document.body.classList.remove("arj-exit-open");
    if (backdropEl) { backdropEl.remove(); backdropEl = null; }
    if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    var s = settle; settle = null;
    if (s) s(result);
  }
  function exitNow() {
    window.__arjExiting = true; /* beforeunload must not veto this exit (B1) */
    flush();
    closeDialog(true);
    try {
      if (window.ArjNative && window.ArjNative.exitApp) { window.ArjNative.exitApp(); return; }
      var cap = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
      if (cap && cap.exitApp) { cap.exitApp(); return; }
    } catch (e) { /* desktop shell closes via the resolved promise */ }
    /* B3: if no native shell actually exits (plain web, or the desktop
       close did not happen), re-arm the beforeunload guard instead of
       leaving it disabled for the rest of the session. */
    setTimeout(function () { window.__arjExiting = false; }, 1500);
  }
  function showDialog(title, body, stayLabel, exitLabel, onExit) {
    if (open) return Promise.resolve(false);
    open = true;
    lastFocus = document.activeElement;
    return new Promise(function (resolve) {
      settle = resolve;
      var gold = "#f5c542", red = "#e8102e";
      backdropEl = document.createElement("div");
      backdropEl.className = "arj-exit-backdrop";
      backdropEl.setAttribute("role", "alertdialog");
      backdropEl.setAttribute("aria-modal", "true");
      backdropEl.setAttribute("aria-label", title);
      backdropEl.setAttribute("aria-describedby", "arj-exit-body");
      backdropEl.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:flex;" +
        "align-items:center;justify-content:center;padding:20px;box-sizing:border-box;" +
        "background:rgba(0,0,0,.66)";
      var panel = document.createElement("div");
      panel.className = "arj-exit-panel";
      panel.style.cssText = "max-width:420px;width:100%;box-sizing:border-box;border-radius:18px;" +
        "padding:24px;color:#fff;font:inherit;border:1px solid " + gold + ";" +
        "box-shadow:0 24px 60px rgba(0,0,0,.65),inset 0 1px 0 rgba(255,255,255,.25);" +
        "background:" + (RED_DOMINANT
          ? "linear-gradient(150deg,#5c0a12 0%,#a30d20 34%,#160507 72%,#0b0b0f 100%)"
          : "linear-gradient(150deg,#26262e 0%,#0b0b0f 55%,#1a0508 100%)");
      var h = document.createElement("h2");
      h.textContent = title;
      h.style.cssText = "margin:0 0 10px;font-size:1.35rem;line-height:1.25;color:" + gold;
      var p = document.createElement("p");
      p.id = "arj-exit-body";
      p.textContent = body;
      p.style.cssText = "margin:0 0 20px;line-height:1.55;font-size:1rem";
      var row = document.createElement("div");
      row.style.cssText = "display:flex;gap:12px;flex-wrap:wrap;justify-content:flex-end";
      function button(label, primary) {
        var b = document.createElement("button");
        b.type = "button"; b.textContent = label;
        b.style.cssText = "min-height:48px;padding:12px 26px;border-radius:999px;cursor:pointer;" +
          "font:inherit;font-weight:700;font-size:1rem;" +
          (primary
            ? "border:1px solid " + gold + ";color:#fff;background:linear-gradient(180deg,#ff3350," + red + " 55%,#8f0a1d);box-shadow:0 8px 22px rgba(232,16,46,.45),inset 0 1px 0 rgba(255,255,255,.5)"
            : "border:1px solid " + gold + ";color:" + gold + ";background:linear-gradient(180deg,#2c2c34,#0b0b0f);box-shadow:inset 0 1px 0 rgba(255,255,255,.25)");
        return b;
      }
      var stay = button(stayLabel, false), exit = button(exitLabel, true);
      stay.addEventListener("click", function () { closeDialog(false); });
      exit.addEventListener("click", function () { onExit(); });
      backdropEl.addEventListener("mousedown", function (e) { if (e.target === backdropEl) closeDialog(false); });
      document.addEventListener("keydown", function trapKeys(e) {
        if (!open) { document.removeEventListener("keydown", trapKeys, true); return; }
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeDialog(false); }
        if (e.key === "Tab") {
          e.preventDefault();
          (document.activeElement === stay ? exit : stay).focus();
        }
      }, true);
      row.appendChild(stay); row.appendChild(exit);
      panel.appendChild(h); panel.appendChild(p); panel.appendChild(row);
      backdropEl.appendChild(panel);
      document.body.appendChild(backdropEl);
      document.body.classList.add("arj-exit-open"); /* scroll-lock (B6) */
      stay.focus();
    });
  }
  function showExit() {
    var w = warning();
    return showDialog("Exit " + NAME + "?",
      w ? w + " Exit anyway, or stay?" : "You are on the main screen. Exit " + NAME + ", or stay?",
      "Stay", "Exit", exitNow);
  }
  window.__arjConfirm = function (title, body, confirmLabel) {
    return showDialog(title, body, "Cancel", confirmLabel || "Confirm",
      function () { closeDialog(true); });
  };
  window.__arjRequestExit = function () {
    return showExit().then(function (result) {
      if (!result && window.ArjNative && window.ArjNative.stayApp) window.ArjNative.stayApp();
      return result;
    });
  };
  window.__arjBack = function () {
    if (open) { closeDialog(false); return true; }
    if (document.querySelector(".arj-guide-backdrop")) { try { history.back(); } catch (e) {} return true; }
    if (menuOpen) { closeMenu(); return true; }
    showExit();
    return true;
  };
})();

