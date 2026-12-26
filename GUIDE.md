# PixelForge User Guide

PixelForge is a pixel-art editor by A.R.J, published under the FORGE brand.
It runs entirely in your browser. There is no account and no server upload:
your artwork is stored on your own device.

<!-- download-status:start -->
## Download

**Current version:** 1.0.8 (2026-12-26)

**Official downloads:** [GitHub Releases](https://github.com/ARJ-CODEX/pixelforge/releases) (tag `v1.0.8`)

Version 1.0.8 is a native Android and Linux release by A.R.J. Download `PixelForge-1.0.8-android.apk` for Android (signed with the A.R.J Android release key), or `PixelForge-1.0.8-linux-x86_64.AppImage` / `PixelForge-1.0.8-linux-amd64.deb` for Linux (unsigned) from the official GitHub Releases page above. There is no Web/PWA release.

### Verify before installing

- Download only from the official GitHub Releases page above.
- Verify the SHA-256 checksum of every downloaded asset against `SHA256SUMS` published with this release before installing or running it; checksum verification does not replace code signing.
- No Pro checkout is configured in this release and no payment is taken in the app. To support A.R.J voluntarily, use the coffee icon in the app or the official donate page: https://arj-donate.pages.dev. The free version is complete.
- See [CHANGELOG.md](CHANGELOG.md) for version history and update notes. Back up or export your data before updating when the app provides an export option.
<!-- download-status:end -->

## Getting started

1. Open PixelForge. A 16x16 canvas is ready, or your last autosaved artwork
   is restored. On an empty canvas a short hint explains the first step;
   it disappears once you paint.
2. Pick a canvas size (16, 32, or 64) under the canvas.
3. Pick a color from the palette, the recent colors, the color well, or type
   an exact hex value such as #FF004D.
4. Draw with mouse, touch, or stylus. The current tool name is shown under
   the canvas. Press the red Export PNG button under the canvas when you
   are done, or choose an exact size in the Export panel.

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
- Touch: one finger draws. Two fingers pinch to zoom and drag to pan; the
  partial stroke from the first finger is rolled back, so pinching never
  leaves stray pixels. Lift both fingers before drawing again.
- Trackpad pinch (Ctrl+wheel) zooms; the + and - keys zoom and 0 fits.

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

- The red Export PNG button under the canvas exports at x16. The Export
  panel also offers x1, x8, x16, and x32. Transparency is preserved.
- Save project JSON stores the exact pixels for later re-import. Keep a
  project file as your backup before clearing browser data.
- On Linux, PNG, project JSON, and preserved-data exports open a native
  save dialog, so you choose exactly where each file is written.
- The share button in the header exports a branded artwork card PNG.

## Undo and redo

Undo (Ctrl+Z) and redo (Ctrl+Y or Ctrl+Shift+Z) cover strokes, shapes,
fills, transforms, imports, clears, and resizes. History holds up to 60
steps (30 on a 64x64 canvas to bound memory). A stroke that changes nothing
does not consume a history step.

## Keyboard drawing

Focus the canvas, move the gold cursor with the arrow keys (Shift+arrows
jump 8 cells), and press Space
or Enter to apply the tool. For line, rectangle, and ellipse, press Space
once to set the start, move, and press Space again to finish. Escape
cancels a pending shape. Shortcuts: B pencil, E eraser, F fill, I picker,
L line, R rectangle, O ellipse, M mirror, G grid.

## Navigation

The menu button opens the PixelForge menu with links to Tools, Canvas,
Colors, and Import and Export. Back, Close, the backdrop, Escape, and the
browser or Android Back button all close it. This guide behaves the same
way, including when opened from the menu. Focus stays inside open panels
and returns to where you were, the page behind an open panel does not
scroll, and the menu itself scrolls in short landscape windows so every
link stays reachable.

## Saving, offline use, and data safety

- Artwork and recent colors autosave to browser storage on your device
  after every change. Earlier saved artwork is validated and repaired, not
  discarded.
- If a saved autosave or the recent colors cannot be read, PixelForge
  preserves the damaged data, shows a warning, and does not overwrite it
  until you choose: download the preserved data, replace it with the
  current canvas, or keep it and edit without autosaving for that session.
  Closing or hiding the tab never overwrites it before you choose. Keep
  is reversible: a "Preserved saved data: review options" button stays
  above the canvas. Replacing removes the preserved recovery copies.
- If another PixelForge tab saves newer artwork or deletes saved data,
  this tab pauses its autosave and asks you to reload or keep this tab,
  so an older tab cannot silently overwrite newer work or restore
  deleted data. Recent colors from another tab are merged, not lost.
- If storage is full, blocked, or unavailable, PixelForge shows a
  persistent warning and asks before you leave with unsaved work. Export
  a PNG or project JSON immediately.
- After the first successful load over HTTPS or localhost, PixelForge
  works offline. Installing it as an app also depends on your browser
  offering an install prompt for the deployed site.
- Clearing browser or app data deletes the autosave. Export backups of
  important artwork first.

## Troubleshooting

- Drawing stopped mid-stroke: release the pointer and start a new stroke.
  A second finger starts pinch/pan instead of drawing, and a palm touch
  while a stylus draws is ignored on purpose.
- The canvas looks small: press Fit, pinch with two fingers, or zoom in
  and drag with two fingers to pan inside the frame.
- A color will not apply: check the hex field shows a value such as
  #FF004D; invalid values are flagged and your previous color is kept.
- An import was rejected: check the file type and size limits above.
- The app looks stale after an update: reload once so the new offline
  version can take over.
- A warning says saved data could not be read: download the preserved
  data if you want to inspect or keep it, then replace it to turn
  autosave back on. If you chose Keep, use the "Preserved saved data:
  review options" button above the canvas to change your choice. Until
  you replace it, edits in that session are not saved.
- A warning says artwork changed in another tab: reload to continue with
  the newer artwork, or keep this tab only if this tab holds the version
  you want to keep. The same warning appears if saved data was deleted
  in another tab, so this tab cannot restore it silently.
- A warning says autosave is unavailable: your browser is blocking site
  storage. Export your artwork, then check storage or cookie settings
  for this site and reload.

## Pro and support

PixelForge is free, and every feature in the app today stays free: all
drawing tools, mirror and transforms, image and project import, PNG and
project export, autosave, and offline use.

A paid Pro version is planned to add layers, animation frames, multiple
save slots, and cloud sync. The Pro section at the bottom of the side panel
(also under Pro and Support in the menu) shows your plan and accepts a
license key in the form PF-XXXX-XXXX-XXXX-XXXX. Activation opens when Pro
launches; until then no key is needed and nothing is locked.

To support A.R.J voluntarily, tap the coffee icon in the menu or footer —
it opens the official donate page (arj-donate.pages.dev). Pro cannot be
bought yet. PixelForge never asks for payment anywhere else, so treat any
other payment request using the PixelForge name as fake.

## Bug reports and contributor credit

A person who submits a valid bug report that A.R.J verifies may opt in to public credit as a development contributor. With explicit consent, the contributor's chosen display name and GitHub profile may be listed in `CONTRIBUTORS.md` and linked from the README or guide.

Credit is never added without both verification and consent. Reporters may remain anonymous or use a pseudonym. Do not include passwords, API keys, private files, personal data, or unredacted security details in a public report. Duplicate, spam, self-promotional, abusive, or unverifiable reports are not eligible for credit.

Contributor credit is recognition only. It does not transfer ownership, copyright, licensing rights, payment rights, or project decision authority. A.R.J remains the owner of this app. A credited contributor may request correction or removal of their public credit. See `CONTRIBUTING.md` for the reporting and opt-in process.

## License

PixelForge is a FORGE application owned by A.R.J. Proprietary A.R.J
License. All rights reserved. See LICENSE.

PixelForge: https://github.com/ARJ-CODEX/pixelforge

A.R.J

## Back button and exiting

Back inside the app returns to the previous screen or closes the open dialog immediately. Destructive actions such as Clear and crop-resize ask for confirmation in an in-app dialog first. On the main (root) screen, the Android Back button and closing the desktop window ask Stay or Exit before the app closes, with a clear warning when unsaved work or a running operation would be lost.
