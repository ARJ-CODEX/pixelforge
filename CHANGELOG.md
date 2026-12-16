# Changelog

All notable changes to PixelForge are documented here.

## Unreleased

### Deep bug-hunt and completion pass

#### Added

- Line, rectangle, and ellipse tools with drag preview and keyboard anchor flow.
- Left-right and top-bottom mirror drawing, flip and rotate transforms.
- Right-click erase and Alt-click color picking.
- Image import (PNG, JPEG, WebP, GIF, BMP up to 10 MB) sampled onto the canvas with alpha thresholding.
- Project JSON export/import for exact-pixel backup; PNG export now includes ×1.
- Exact hex color entry with validation feedback.
- Complete user guide in `GUIDE.md` and in the app, with Back, Close, Escape, browser Back, and focus trap.
- `docs/RESEARCH.md` recording standards and competitor research.

#### Fixed

- Manifest declared `icon.svg` as 192/512 PNG and maskable icons; entries now truthfully reference `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, and the SVG at `sizes: "any"`. HTML icon links fixed the same way, including the Apple touch icon and favicon.
- Service worker precache missed `guide.js` and `icon.png`; the shell list is complete, navigations fall back to the cached shell offline, and only complete 200 responses are runtime-cached.
- The canvas frame element was never closed, so the size/zoom bar rendered over the artwork; it now sits below the canvas.
- Shrinking the canvas cropped painted pixels without asking; it now confirms and reports the count, and stays undoable.
- Autosave failures were silent; they now warn once and arm an unsaved-work prompt on exit.
- Menu links raced `history.back()` against anchor navigation; they now close and scroll deterministically. Tool shortcuts no longer fire behind the menu or guide, and both panels trap focus.
- Recent-color re-rendering dropped keyboard focus; focus is preserved.
- Zoom buttons also matched the canvas-size handler; size handling is scoped to size buttons.
- Pending cell renders are flushed before export, share, resize, and undo so exports never miss the last pixels.
- Undo history is memory-bounded on 64×64 canvases.
- The icon contained near-white blocks and the SVG embedded a raster; the new flat 2D vector icon is glossy black inside a shiny gold frame, transparent outside, with no white anywhere. Maskable and Apple variants fill their square so launchers never add a white backing.

### Added

- Navigation menu with Back and Close controls, Escape support, backdrop dismissal, focus return, and browser Back integration.
- Canvas zoom controls with Fit, zoom in, and zoom out.
- Keyboard canvas cursor using arrow keys plus Space or Enter.
- Animated success feedback toast.
- Offline-ready PWA manifest, glossy FORGE SVG icon, and service worker app shell.
- Pure `core.js` helpers and heavy Node regression tests under `tests/`.
- `docs/LESSONS_LEARNED.md` for reusable ARJO/FORGE product and engineering lessons.

### Changed

- Replaced the former brand license with the Proprietary A.R.J License.
- Strengthened the glossy black FORGE identity with shiny gold secondary accents and red action accents.
- Canvas resizing now preserves artwork with crop/pad behavior instead of clearing it, and resize can be undone.
- Grid rendering now keeps readable major lines on dense 64×64 canvases.
- README now accurately describes the grid, zoom, share card, offline behavior, tests, structure, and license.

### Fixed

- Recent colors now render immediately on startup.
- Pointer cancellation, capture loss, secondary pointers, and mouse button state are handled safely.
- Stored projects and recent colors are validated and repaired without discarding valid artwork.
- Storage write failures no longer break color selection or autosave flows.
- Stroke rendering is incremental and animation-frame batched to avoid full-canvas rerenders and layout thrash.
- Tool, grid, size, zoom, and swatch controls expose pressed states; focus is visible and touch targets are at least 44px.
- Icons are transparent outside the brand frame, with glossy black only inside the frame.
