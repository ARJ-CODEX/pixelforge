/* ============================================================
   PixelForge — Pixel art editor logic
   Vanilla JavaScript. No dependencies. Autosaves to localStorage.
   ============================================================ */

"use strict";

/* ---------- Palette (PICO-8 inspired, 16 colors) ---------- */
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
};

let undoStack = [];
let redoStack = [];
let recents = [];
let drawing = false;
let activePointerId = null;
let lastCell = null;
let dirtyCells = new Set();
let renderFrame = 0;
let lastLayoutKey = "";
let preStroke = null; // snapshot before a stroke, to drop no-op undo entries

/* ---------- DOM handles ---------- */
const $ = (id) => document.getElementById(id);

const canvas = $("pixel-canvas");
const gridCanvas = $("grid-canvas");
const frame = $("canvas-frame");
const stage = $("canvas-stage");
const keyboardCursor = $("keyboard-cursor");
const posLabel = $("pos-label");

const currentSwatch = $("current-swatch");
const currentHex = $("current-hex");
const customColor = $("custom-color");
const paletteEl = $("palette");
const recentsEl = $("recents");

const undoBtn = $("undo-btn");
const toastEl = $("toast");
let toastTimer = 0;
function showToast(message, type = "success") {
  toastEl.textContent = message;
  toastEl.dataset.type = type;
  toastEl.hidden = false;
  requestAnimationFrame(() => toastEl.classList.add("show"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.classList.remove("show"); setTimeout(() => { toastEl.hidden = true; }, 220); }, 2600);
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
function render() {
  if (canvas.width !== state.size || canvas.height !== state.size) {
    canvas.width = state.size;
    canvas.height = state.size;
  }
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, state.size, state.size);
  for (let i = 0; i < state.pixels.length; i++) {
    const c = state.pixels[i];
    if (!c) continue;
    ctx.fillStyle = c;
    ctx.fillRect(i % state.size, Math.floor(i / state.size), 1, 1);
  }
  layoutCanvases(true);
}

function renderCell(x, y) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(x, y, 1, 1);
  const c = getPixel(x, y);
  if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }
}

function scheduleCellRender(x, y) {
  dirtyCells.add(idx(x, y));
  if (renderFrame) return;
  renderFrame = requestAnimationFrame(() => {
    renderFrame = 0;
    for (const i of dirtyCells) renderCell(i % state.size, Math.floor(i / state.size));
    dirtyCells.clear();
  });
}

function flushCellRender() {
  if (renderFrame) cancelAnimationFrame(renderFrame);
  renderFrame = 0;
  for (const i of dirtyCells) renderCell(i % state.size, Math.floor(i / state.size));
  dirtyCells.clear();
}

/* Fit by default; zoom enlarges the stage inside a scrollable frame. */
function layoutCanvases(force = false) {
  const available = Math.max(160, frame.clientWidth - 16);
  const fitCell = Math.max(2, Math.floor(available / state.size));
  const cell = Math.max(2, Math.round(fitCell * ZOOM_LEVELS[state.zoomIndex]));
  const cssSize = cell * state.size;
  const key = [cssSize, state.size, state.showGrid].join(":");
  if (!force && key === lastLayoutKey) { positionKeyboardCursor(cell); return; }
  lastLayoutKey = key;
  stage.style.width = `${cssSize}px`;
  stage.style.height = `${cssSize}px`;
  for (const el of [canvas, gridCanvas]) {
    el.style.width = `${cssSize}px`;
    el.style.height = `${cssSize}px`;
  }
  if (gridCanvas.width !== cssSize || gridCanvas.height !== cssSize) {
    gridCanvas.width = cssSize;
    gridCanvas.height = cssSize;
  }
  const g = gridCanvas.getContext("2d");
  g.clearRect(0, 0, cssSize, cssSize);
  if (state.showGrid) {
    for (let i = 1; i < state.size; i++) {
      const major = i % 8 === 0;
      const p = i * cell + 0.5;
      g.strokeStyle = major ? "rgba(212,175,55,0.34)" : (cell < 8 ? "rgba(255,255,255,0.055)" : "rgba(255,255,255,0.11)");
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, cssSize); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(cssSize, p); g.stroke();
    }
  }
  positionKeyboardCursor(cell);
}

function currentCellSize() {
  const available = Math.max(160, frame.clientWidth - 16);
  return Math.max(2, Math.round(Math.max(2, Math.floor(available / state.size)) * ZOOM_LEVELS[state.zoomIndex]));
}

function positionKeyboardCursor(cell = currentCellSize()) {
  keyboardCursor.style.width = `${cell}px`;
  keyboardCursor.style.height = `${cell}px`;
  keyboardCursor.style.transform = `translate(${state.cursor.x * cell}px, ${state.cursor.y * cell}px)`;
}

/* ---------- Pointer → cell mapping ---------- */
function cellFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - rect.left) / rect.width) * state.size);
  const y = Math.floor(((e.clientY - rect.top) / rect.height) * state.size);
  if (x < 0 || y < 0 || x >= state.size || y >= state.size) return null;
  return { x, y };
}

/* ---------- History ---------- */
function snapshot() {
  return JSON.stringify({ size: state.size, pixels: [...state.pixels] });
}

function pushUndo() {
  undoStack.push(snapshot());
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  redoStack = [];
  updateHistoryButtons();
}

function applySnapshot(json) {
  const s = Core.validateProject(JSON.parse(json));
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
function applyTool(cell) {
  const { x, y } = cell;
  state.cursor = { x, y };
  positionKeyboardCursor();
  if (state.tool === "pencil" || state.tool === "eraser") {
    const next = state.tool === "pencil" ? state.color : null;
    if (getPixel(x, y) === next) return false;
    setPixel(x, y, next);
    scheduleCellRender(x, y);
    return true;
  }
  if (state.tool === "picker") {
    const c = getPixel(x, y);
    if (c) setColor(c);
    return false;
  }
  if (state.tool === "fill") {
    const changed = floodFill(x, y);
    if (changed) render();
    return changed;
  }
  return false;
}

function strokeTo(cell) {
  const cells = lastCell ? Core.lineCells(lastCell, cell) : [cell];
  for (const c of cells) applyTool(c);
}

function floodFill(x, y) {
  const target = getPixel(x, y);
  const fill = state.color;
  if (target === fill) return false;

  const queue = [[x, y]];
  const seen = new Set();

  while (queue.length) {
    const [cx, cy] = queue.pop();
    const key = idx(cx, cy);
    if (seen.has(key)) continue;
    if (cx < 0 || cy < 0 || cx >= state.size || cy >= state.size) continue;
    if (getPixel(cx, cy) !== target) continue;

    seen.add(key);
    setPixel(cx, cy, fill);
    queue.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  return seen.size > 0;
}

/* ---------- Pointer events ---------- */
function finishStroke(event) {
  if (!drawing || (event && event.pointerId !== activePointerId)) return;
  drawing = false;
  activePointerId = null;
  lastCell = null;
  flushCellRender();
  if (preStroke !== null && snapshot() === preStroke) {
    undoStack.pop();
    updateHistoryButtons();
  }
  preStroke = null;
  save();
}

canvas.addEventListener("pointerdown", (e) => {
  if (!Core.shouldStartPointer(e, activePointerId)) return;
  const cell = cellFromEvent(e);
  if (!cell) return;
  e.preventDefault();
  canvas.focus({ preventScroll: true });
  preStroke = snapshot();
  pushUndo();
  drawing = true;
  activePointerId = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* capture is best-effort */ }
  applyTool(cell);
  lastCell = cell;
  posLabel.textContent = `x: ${cell.x} · y: ${cell.y}`;
});

canvas.addEventListener("pointermove", (e) => {
  const cell = cellFromEvent(e);
  if (!drawing) {
    posLabel.textContent = cell ? `x: ${cell.x} · y: ${cell.y}` : "—";
    return;
  }
  if (!Core.shouldContinuePointer(e, activePointerId)) { finishStroke(e); return; }
  if (!cell || state.tool === "fill" || state.tool === "picker") return;
  e.preventDefault();
  strokeTo(cell);
  lastCell = cell;
  posLabel.textContent = `x: ${cell.x} · y: ${cell.y}`;
});

canvas.addEventListener("pointerup", finishStroke);
canvas.addEventListener("pointercancel", finishStroke);
canvas.addEventListener("lostpointercapture", finishStroke);
canvas.addEventListener("pointerleave", () => { if (!drawing) posLabel.textContent = "—"; });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("focus", () => { keyboardCursor.hidden = false; positionKeyboardCursor(); });
canvas.addEventListener("blur", () => { keyboardCursor.hidden = true; });

/* ---------- Colors & palette ---------- */
function setColor(input, { remember = true } = {}) {
  const color = Core.normalizeColor(input);
  if (!color) return;
  state.color = color;
  currentSwatch.style.background = color;
  currentHex.textContent = color.toUpperCase();
  customColor.value = color;

  document.querySelectorAll(".swatch").forEach((s) => {
    const active = s.dataset.color?.toLowerCase() === color.toLowerCase();
    s.classList.toggle("active", active);
    s.setAttribute("aria-pressed", String(active));
  });

  if (remember) {
    recents = [color, ...recents.filter((c) => c !== color)].slice(0, 8);
    renderRecents();
    Core.safeSetItem(localStorage, "pixelforge.recents", JSON.stringify(recents));
  }
}

function buildPalette() {
  for (const color of PALETTE) {
    paletteEl.appendChild(makeSwatch(color));
  }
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
  recentsEl.replaceChildren();
  for (const color of recents) recentsEl.appendChild(makeSwatch(color));
}

/* ---------- Persistence ---------- */
function save() {
  Core.safeSetItem(localStorage, "pixelforge.project", JSON.stringify({ size: state.size, pixels: state.pixels }));
}

function loadSaved() {
  try {
    const raw = localStorage.getItem("pixelforge.project");
    if (!raw) return false;
    const project = Core.validateProject(JSON.parse(raw));
    if (!project) return false;
    state.size = project.size;
    state.pixels = project.pixels;
    return true;
  } catch { return false; }
}

/* ---------- Export ---------- */
function exportPNG(scale) {
  const size = state.size;
  const out = document.createElement("canvas");
  out.width = size * scale;
  out.height = size * scale;
  const ctx = out.getContext("2d");

  for (let i = 0; i < state.pixels.length; i++) {
    const c = state.pixels[i];
    if (!c) continue;
    ctx.fillStyle = c;
    ctx.fillRect(
      (i % size) * scale,
      Math.floor(i / size) * scale,
      scale,
      scale
    );
  }

  const a = document.createElement("a");
  a.download = `pixelforge-${size}x${size}@${scale}x.png`;
  a.href = out.toDataURL("image/png");
  a.click();
  showToast(`Exported ${size}×${size} PNG at ×${scale}`);
}

/* ---------- Canvas actions ---------- */
function changeSize(size) {
  if (!SIZES.includes(size) || size === state.size) return;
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

function clearCanvas() {
  if (!state.pixels.some(Boolean)) return;
  if (!confirm("Clear the whole canvas?")) return;
  pushUndo();
  state.pixels = state.pixels.map(() => null);
  render();
  save();
  showToast("Canvas cleared. Undo is available.");
}

/* ---------- Share card (branded, viral loop) ---------- */
function shareArtwork() {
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

  const a = document.createElement("a");
  a.download = "pixelforge-artwork.png";
  a.href = c.toDataURL("image/png");
  a.click();
  showToast("Branded artwork card exported.");
}

/* ---------- Events ---------- */
document.querySelectorAll(".tool-btn[data-tool]").forEach((btn) => {
  btn.addEventListener("click", () => setTool(btn.dataset.tool));
});

function setTool(tool) {
  state.tool = tool;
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
  layoutCanvases(true);
});

$("clear-btn").addEventListener("click", clearCanvas);
undoBtn.addEventListener("click", undo);
redoBtn.addEventListener("click", redo);
$("share-btn").addEventListener("click", shareArtwork);

document.querySelectorAll(".size-btn").forEach((btn) => {
  btn.addEventListener("click", () => changeSize(Number(btn.dataset.size)));
});

document.querySelectorAll("[data-scale]").forEach((btn) => {
  btn.addEventListener("click", () => exportPNG(Number(btn.dataset.scale)));
});

customColor.addEventListener("input", (e) =>
  setColor(e.target.value, { remember: false }) // live preview without polluting recents
);
customColor.addEventListener("change", (e) => setColor(e.target.value));

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !menu.hidden) { e.preventDefault(); closeMenu(); return; }
  if (e.target === canvas && ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"," ","Enter"].includes(e.key)) {
    e.preventDefault();
    if (e.key === "ArrowLeft") state.cursor.x = Math.max(0, state.cursor.x - 1);
    if (e.key === "ArrowRight") state.cursor.x = Math.min(state.size - 1, state.cursor.x + 1);
    if (e.key === "ArrowUp") state.cursor.y = Math.max(0, state.cursor.y - 1);
    if (e.key === "ArrowDown") state.cursor.y = Math.min(state.size - 1, state.cursor.y + 1);
    if (e.key === " " || e.key === "Enter") {
      const before = snapshot(); pushUndo(); applyTool({ ...state.cursor }); flushCellRender();
      if (snapshot() === before) { undoStack.pop(); updateHistoryButtons(); }
      save();
    }
    posLabel.textContent = `x: ${state.cursor.x} · y: ${state.cursor.y}`;
    positionKeyboardCursor();
    return;
  }
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable) return;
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
  else if (k === "g") $("grid-btn").click();
});

/* ---------- Zoom ---------- */
function setZoom(index) {
  state.zoomIndex = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, index));
  $("zoom-fit").setAttribute("aria-pressed", String(state.zoomIndex === 0));
  $("zoom-fit").classList.toggle("active", state.zoomIndex === 0);
  $("zoom-out").disabled = state.zoomIndex === 0;
  $("zoom-in").disabled = state.zoomIndex === ZOOM_LEVELS.length - 1;
  lastLayoutKey = "";
  layoutCanvases(true);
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

function openMenu() {
  if (!menu.hidden) return;
  menuReturnFocus = document.activeElement;
  menu.hidden = false;
  menuBackdrop.hidden = false;
  requestAnimationFrame(() => document.body.classList.add("menu-open"));
  menuBtn.setAttribute("aria-expanded", "true");
  try { history.pushState({ pixelforgeMenu: true }, "", "#menu"); menuPushedState = true; } catch { menuPushedState = false; }
  $("menu-back").focus();
}

function closeMenu({ fromHistory = false } = {}) {
  if (menu.hidden) return;
  document.body.classList.remove("menu-open");
  menu.hidden = true;
  menuBackdrop.hidden = true;
  menuBtn.setAttribute("aria-expanded", "false");
  if (menuPushedState && !fromHistory) history.back();
  menuPushedState = false;
  if (menuReturnFocus?.focus) menuReturnFocus.focus({ preventScroll: true });
}

menuBtn.addEventListener("click", openMenu);
$("menu-back").addEventListener("click", () => closeMenu());
$("menu-close").addEventListener("click", () => closeMenu());
menuBackdrop.addEventListener("click", () => closeMenu());
menu.querySelectorAll("[data-menu-link]").forEach((link) => link.addEventListener("click", () => closeMenu()));
window.addEventListener("popstate", () => closeMenu({ fromHistory: true }));

window.addEventListener("resize", () => layoutCanvases());

/* ---------- Boot ---------- */
function init() {
  buildPalette();
  if (!loadSaved()) initGrid(16);
  recents = loadJSONRecents();
  syncSizeButtons();
  renderRecents();
  setColor(state.color, { remember: false });
  setTool(state.tool);
  setZoom(0);
  render();
  updateHistoryButtons();
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

function loadJSONRecents() {
  try {
    const raw = localStorage.getItem("pixelforge.recents");
    return raw ? Core.normalizeRecents(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

init();
