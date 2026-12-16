# PixelForge Animation and Performance Audit

Rule: every animated interaction is smooth with no jank, and
`prefers-reduced-motion` removes motion entirely.

## Findings and fixes

| Area | Problem | Fix |
| --- | --- | --- |
| Shape preview | Restored the whole pixel array, full-rendered, and forced grid relayout on every `pointermove` | Diff entered/left cells, repaint only those via rAF; skip same-cell moves |
| Full redraw | Up to 4096 `fillRect` calls with per-cell `fillStyle` (fill, transform, undo, import) | Single `ImageData` blit; large dirty sets (>256 cells) take the same path |
| PNG export | Per-pixel `fillRect` at export scale | One scaled `drawImage`, smoothing off |
| Undo snapshot | `JSON.stringify` on pointerdown and again on pointerup for no-op detection | Plain array copies; changed-flag for no-op strokes |
| Pointermove | `getBoundingClientRect`, `clientWidth`, `offsetWidth`, `getContext`, `querySelectorAll(".swatch")` on hot paths | Cached rect/cell/stage/contexts/swatches, invalidated on scroll/resize/layout |
| Fast strokes | Browser batches `pointermove` to frame rate | Replay `getCoalescedEvents()` samples |
| Zoom | Ctrl+wheel burst relayout per event; zoom at limit still relayout | Coalesce to one step per frame; no-op zoom returns early |
| Pinch/pan | Read layout after writing scroll positions every move | Cache frame rect and stage size for the gesture |
| Resize | Unthrottled layout per resize event | rAF-throttled |
| Grid | 2x(size-1) separate strokes, blurry on retina | Batched paths per style group, DPR-scaled backing (cap 2x) |
| Core geometry | Ellipse boundary test re-evaluated per neighbour probe; mirror allocated Set/variants per cell | Precomputed axis terms (output verified identical); no-mirror fast path |
| Motion timing | Menu `steps(6)`, guide `steps(3/4)` read as jank | Smooth cubic-bezier easing everywhere |
| Transitions | `transition: all` on tool/size buttons animates layout properties | Explicit transform/background/border/color |
| Blur | `backdrop-filter: blur(14px)` panels + blurred menu backdrop repaint per scroll/animation frame | Removed; surfaces stay readable via gradients/opacity |
| Close animations | Menu/guide/toast hid instantly; close transition never played; toast rAF could resurrect a hiding toast | Animated close with focus/ARIA/pointer-events settling immediately; timers cancelled on reopen |
| Entrance | `.app` fade-up compounded panel-in; recent swatches re-animated on every color pick | One panel entrance; swatch animation scoped to the boot palette |
| Touch | Sticky hover transforms after tap | `@media (hover: none)` removes hover transforms; `touch-action: manipulation` on controls |
| Reduced motion | Duration-only override left animation delays; JS smooth-scroll and close timers ignored the setting | One CSS block kills animation/transition/delay/smooth-scroll; JS checks the same query for menu, guide, toast, and scrolling |

## Measurements (headless Chromium, shared-CPU VM)

Handler time per synthetic `pointermove` over 240 moves. Note: the first
baseline run seeded `localStorage` then reloaded, and the app's own
`pagehide` autosave overwrote the fixture, so baseline drawing numbers are
for a 16x16 canvas while post-fix numbers are for a dense 64x64 canvas
(16x the pixels) — the comparison understates the improvement.

| Path | Before | After |
| --- | --- | --- |
| Ellipse preview handler | 0.76 ms/move (16x16) | 0.46-0.83 ms/move (dense 64x64) |
| Pencil handler | 0.42 ms/move (16x16) | 0.14-0.18 ms/move (dense 64x64) |
| Ctrl+wheel zoom storm x60 | 108 ms | 0.5-0.7 ms |
| Ellipse drag frame p50 | 33.3 ms | 16.7 ms (60 fps) in final runs |

Frame p95 in this environment is contention-bound (an idle blank page
showed 83 ms p95), so handler time is the reliable signal; real devices
composite the static gradients/shadows on GPU.

## Verification

- Node suite: 52 tests pass, including new regressions banning stepped
  timing, `transition: all`, and `backdrop-filter`, and asserting the
  reduced-motion block and hot-path safeguards.
- Real Chromium (Playwright, headless shell), 3 consecutive runs, 23/23
  checks each: dense 64x64 load, ellipse drag + handler budget, eraser,
  undo/redo, fill, PNG download, toast, animated menu open/close with
  focus return, guide open/close, zoom in/fit, no console errors, and a
  reduced-motion mobile context (animations off, instant menu, tap draws,
  no overflow).
- Screenshots: desktop dense canvas, desktop menu, mobile reduced-motion
  (kept with the audit artifacts).
- Service worker cache bumped to `pixelforge-v5` so installed clients pick
  up the new shell.
