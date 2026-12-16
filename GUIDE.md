# PixelForge User Guide

PixelForge is a pixel-art editor by A.R.J, published under the FORGE brand.
It runs entirely in your browser. There is no account and no server upload:
your artwork is stored on your own device.

## Getting started

1. Open PixelForge. A 16x16 canvas is ready, or your last autosaved artwork
   is restored.
2. Pick a canvas size (16, 32, or 64) under the canvas.
3. Pick a color from the palette, the recent colors, the color well, or type
   an exact hex value such as #FF004D.
4. Draw with mouse, touch, or stylus. Export a PNG when you are done.

## Tools

- Pencil (B): draw one pixel at a time. Fast strokes stay gap-free.
- Eraser (E): return pixels to transparent. Right-click also erases with any
  tool selected.
- Flood fill (F): fill a connected area with the current color.
- Color picker (I): copy a color from the canvas. Alt-click picks with any
  tool selected. Picking a transparent cell keeps your current color.
- Line (L), Rectangle (R), Ellipse (O): drag to preview the shape, release
  to commit it. One undo step covers the whole shape.
- Mirror left-right (M) and Mirror top-bottom (Shift+M): every stroke is
  reflected across the canvas center, which suits faces, ships, and tiles.
  Both mirrors can be on at once for four-way symmetry.
- Grid (G): show or hide the pixel grid. Major lines mark every 8 cells.
- Clear: empties the canvas after confirmation. Undo restores it.

## Transform

Flip left-right, Flip top-bottom, and Rotate 90 degrees act on the whole
canvas and are undoable.

## Canvas size, zoom, and resizing

- Sizes are 16x16, 32x32, and 64x64.
- Growing the canvas pads with transparency and keeps your artwork in the
  top-left. Shrinking crops from the bottom and right; if painted pixels
  would be cropped, PixelForge asks first and reports how many. Every resize
  can be undone.
- Zoom in, zoom out, and Fit change only the view, never the artwork. A
  zoomed canvas scrolls inside its frame.

## Colors

- The palette holds 16 colors. The color well opens your system color
  picker. The hex field accepts values with or without the leading #.
- Recent colors remember the last 8 colors you used and survive reloads.

## Import

- Image: import a PNG, JPEG, WebP, GIF, or BMP (up to 10 MB). The center
  square of the image is sampled onto the current canvas size; mostly
  transparent pixels stay transparent. Import replaces the canvas and is
  undoable, so resize first if you want a larger target.
- Project: import a PixelForge project JSON file (up to 2 MB). Invalid
  files are rejected without touching your artwork.

## Export and backup

- Export PNG at x1, x8, x16, or x32. Transparency is preserved.
- Save project JSON stores the exact pixels for later re-import. Keep a
  project file as your backup before clearing browser data.
- The share button in the header exports a branded artwork card PNG.

## Undo and redo

Undo (Ctrl+Z) and redo (Ctrl+Y or Ctrl+Shift+Z) cover strokes, shapes,
fills, transforms, imports, clears, and resizes. History holds up to 60
steps (30 on a 64x64 canvas to bound memory). A stroke that changes nothing
does not consume a history step.

## Keyboard drawing

Focus the canvas, move the gold cursor with the arrow keys, and press Space
or Enter to apply the tool. For line, rectangle, and ellipse, press Space
once to set the start, move, and press Space again to finish. Escape
cancels a pending shape. Shortcuts: B pencil, E eraser, F fill, I picker,
L line, R rectangle, O ellipse, M mirror, G grid.

## Navigation

The menu button opens the PixelForge menu with links to Tools, Canvas,
Colors, and Import and Export. Back, Close, the backdrop, Escape, and the
browser or Android Back button all close it. This guide behaves the same
way. Focus stays inside open panels and returns to where you were.

## Saving, offline use, and data safety

- Artwork and recent colors autosave to browser storage on your device
  after every change. Earlier saved artwork is validated and repaired, not
  discarded.
- If storage is full or unavailable, PixelForge warns you and asks before
  you leave with unsaved work. Export a PNG or project JSON immediately.
- After the first successful load over HTTPS or localhost, PixelForge can
  be installed and works offline.
- Clearing browser or app data deletes the autosave. Export backups of
  important artwork first.

## Troubleshooting

- Drawing stopped mid-stroke: release the pointer and start a new stroke.
  A second finger or palm touch is ignored on purpose.
- The canvas looks small: press Fit, or zoom in and scroll inside the frame.
- A color will not apply: check the hex field shows a value such as
  #FF004D; invalid values are flagged and your previous color is kept.
- An import was rejected: check the file type and size limits above.
- The app looks stale after an update: reload once so the new offline
  version can take over.

## License

PixelForge is a FORGE application owned by A.R.J. Proprietary A.R.J
License. All rights reserved. See LICENSE.

A.R.J
