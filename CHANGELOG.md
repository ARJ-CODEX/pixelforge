# Changelog

All notable changes to PixelForge are documented here.

## Unreleased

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
