# Changelog

Official downloads: https://github.com/ARJ-CODEX/pixelforge/releases

All notable changes to PixelForge are documented here.

## [1.0.9] - 2026-12-27

- Interface cleanup: the redundant author label was removed from the app interface. The © A.R.J line and the GitHub, apps home, and coffee donate icons remain in place.
- Service worker cache bumped to `pixelforge-v19`.

## [1.0.8] - 2026-12-26

- A.R.J link icons updated: the GitHub, apps home (`arj-home.webp`), and coffee donate (`arj-donate.webp`) icons in the menu and footer use the current A.R.J artwork.
- Service worker cache bumped to `pixelforge-v18`.

## [1.0.7] - 2026-12-19

- Exit reliability: if the renderer crashes while the Stay/Exit prompt is open, the Linux shell asks natively instead of quitting silently; the exit guard re-arms if no native shell actually exits.
- Storage safety: Keep-this-tab and Replace can no longer overwrite preserved corrupt data or newer recent colors from another tab.
- Clear and crop-resize confirmations now use the in-app dialog, so they work in the Android shell too.
- Guide focus trap includes guide links; Escape priority is exit dialog, then guide, then menu; toasts render above modal backdrops.
- Zoom and pinch anchoring account for fit-centering; a third finger can no longer hijack a pinch gesture.
- Desktop package includes the manifest, service worker, and all icons; Electron updated; icon tests skip cleanly when binary icons are absent.
- Service worker cache bumped to `pixelforge-v15`.

## [1.0.6] - 2026-12-19

- Image import decode bounds hardened: headers are parsed from the whole file and unknown or type-mismatched images are rejected before decoding; scaled decode is mandatory with no full-size fallback, and oversized decoded bitmaps are refused.
- Service worker cache bumped to `pixelforge-v14`.

## [1.0.5] - 2026-12-18

- Linux shell fix: opening the menu or guide no longer breaks native save or the Stay/Exit prompt; the app page is recognized with its in-app `#menu`/`#guide` states while other pages stay blocked.
- If the window renderer crashes while the exit prompt is open, the next close click asks again instead of doing nothing.
- Service worker cache bumped to `pixelforge-v13`.

## [1.0.4] - 2026-12-18

- Exit reliability: confirming Exit can no longer be vetoed by the unsaved-work guard, a hung window falls back to a native Stay/Exit prompt, and repeated close clicks open only one prompt.
- Linux shell hardening: only the app's own page may load in the window, dropped files cannot navigate the editor away, and exports are written atomically (temp file, fsync, rename) so an existing backup is never truncated.
- Save dialog keeps non-Latin file names instead of replacing them with underscores.
- Image import rejects absurd header dimensions (over 65535) before decoding.
- The in-app guide renders headings, bold, code, and links cleanly; the Exit dialog matches the app motion design, locks background scrolling, and tool shortcuts no longer fire behind it.
- Service worker cache bumped to `pixelforge-v12`.

## [1.0.3] - 2026-12-18

- New native Linux release: PixelForge now ships as an unsigned Linux AppImage and deb alongside the signed Android APK, with a desktop-sized window, single-instance behavior, and all keyboard shortcuts preserved.
- On Linux, PNG, project JSON, and preserved-data exports open a real native save dialog; success is reported only after the file is written, and cancelling says so.
- Closing the Linux window asks Stay or Exit first, matching the Android Back law.
- Service worker cache bumped to `pixelforge-v11`.

## [1.0.2] - 2026-12-18

- Scroll fix: the canvas frame no longer traps mouse-wheel scrolling. `overscroll-behavior` on the non-overflowing canvas frame is now `auto` instead of `contain`, so wheeling over the canvas scrolls the page again. Service worker cache bumped to `pixelforge-v10`.

## [1.0.1] - 2026-12-17

- Back law: Back on the main screen and closing the desktop window now ask Stay or Exit first, with a clear warning when unsaved work or a running operation would be lost. Internal Back stays immediate unless a form has unsaved changes.

## [1.0.0] - 2026-12-16


- Added a prominent Download section near the top of the README and guide with version 1.0.0, honest platform availability, official GitHub Releases link, install steps, checksum guidance, signing status, and changelog link.


- Added an opt-in contributor-credit policy for verified bug reporters, with consent, privacy, and anti-spam safeguards.
### Second-opinion review pass

#### Fixed

- Blocked browser storage (the `localStorage` getter itself throwing)
  crashed autosave silently. Storage access is now guarded end to end,
  a persistent banner explains that autosave is unavailable, and the
  editor keeps working.
- A tab could still overwrite newer work if a storage event was missed,
  and could resurrect data deleted in another tab (`localStorage.clear()`
  was ignored). Every write now re-reads storage first and pauses on
  external change or deletion, pagehide flush included; recent colors
  merge across tabs instead of overwriting.
- Recovery copies were never removed after Replace, so a later
  corruption would keep stale bytes, and Keep was a one-way choice.
  Replace now removes the recovery keys (and refuses to overwrite data
  another tab already resolved), and Keep leaves a persistent button to
  reopen the preserved-data options.
- The menu clipped its links, notes, and license line in short
  landscape viewports and the page scrolled behind the modal menu and
  guide. The menu scrolls internally and background scroll is locked.
- Opening the guide from the menu raced `history.back()` against the
  guide's `pushState`, so the guide closed immediately; the menu's
  history entry is now handed to the guide. The floating Guide button
  also sat above the modal menu and could be tapped through it, and
  closing panels stayed in the tab order during their animation
  (`inert` now applies while closing).
- The service worker deleted every cache on the origin and searched
  all caches when fetching, which could clear or serve other apps'
  caches on a shared origin. It now only manages `pixelforge-*` caches,
  matches only its own cache, stays inside its scope, and is bumped to
  `pixelforge-v8`. Tolerant precache is unchanged, so a missing binary
  icon still cannot break the offline shell.
- Footer text was small with 19px link targets, and fixed 44px glyph
  buttons clipped tool icons at 200% text scaling. Footer text is 1rem
  with 44px links, small labels were raised, and glyph buttons grow
  with the root font size.
- README overstated browser verification as if it ran in CI and implied
  installability without deployed icons. It now describes manual
  Chromium development checks and the icon requirement honestly, and
  the test suite stays green before the binary icons are uploaded
  (verifying them when present) so CI cannot go red on that account.

### Storage-safety, guide, and layout pass

#### Fixed

- A corrupt autosave (or corrupt recent colors) was silently discarded on
  boot and then overwritten by the next autosave, pagehide flush included.
  Corrupt data is now preserved under a recovery key, a warning explains
  the state, and nothing is overwritten until the user chooses to download
  the preserved data, replace it with the current canvas, or keep it and
  edit without autosaving for that session.
- Two open tabs could silently overwrite each other's artwork; the older
  tab's pagehide flush was enough to lose the newer tab's work. A storage
  event now pauses the stale tab and offers Reload newer artwork or Keep
  this tab, and unchanged pagehide/visibilitychange flushes write nothing.
  Recent colors sync from the other tab.
- One failed asset aborted the whole service-worker precache
  (`cache.addAll`), leaving no offline shell. Precaching is now tolerant
  (`Promise.allSettled` per asset) and the cache is bumped to
  `pixelforge-v6`. The manifest gained an explicit `id`, `dir`, and
  categories.
- The in-app guide rendered as one pre-wrapped text block that keyboard
  users could not scroll. It now renders as real headings, paragraphs, and
  lists built with `textContent` only (never HTML), in a focusable scroll
  region that is part of the focus trap.
- The 200px side panel squeezed the license key row and panel titles.
  The sidebar is now `clamp(248px, 26vw, 320px)`, the license key and
  Activate button stack full-width, and titles/labels wrap instead of
  overflowing at large font sizes.
- Toasts used a pill radius that looked broken with long wrapped messages
  and covered the Guide button on phones. Toasts are now
  `width: min(92vw, 520px)` with a 16px radius, centered text, and a
  mobile bottom offset above the Guide button.

#### Added

- GitHub Actions workflow (`.github/workflows/test.yml`) running syntax
  checks and the regression suite on push and pull request.
- Regression tests for corrupt-storage classification, recovery keys,
  stale-tab guard, tolerant precache, rendered guide, sidebar/toast
  layout, CI workflow, and README claims.

### Animation and performance pass

#### Fixed

- Shape preview (line/rectangle/ellipse) restored the whole pixel array and
  did a full canvas render plus forced grid relayout on every pointermove.
  It now diffs entered/left cells and repaints only those, skips moves that
  stay inside the same cell, and batches through `requestAnimationFrame`.
- Full redraws (fill, transform, undo, import) painted up to 4096 individual
  `fillRect` calls with a `fillStyle` change per cell; they are now a single
  `ImageData` blit, and large dirty sets take the same path. PNG export is
  one scaled `drawImage` instead of per-pixel rectangles.
- Undo snapshots were JSON strings, serialized on pointerdown and again on
  pointerup to detect no-op strokes; snapshots are plain array copies and
  no-op detection is a changed-flag. Pointermove no longer forces layout
  reads (cached canvas rect, cell size, and stage size), fast strokes replay
  coalesced pointer samples, and the color picker walks a cached swatch list.
- Ctrl+wheel zoom bursts coalesce into one step per frame, zooming at the
  limit no longer relayouts, pinch/pan reuses cached geometry instead of
  reading layout after writing scroll positions, and window resize is
  animation-frame throttled. The grid canvas is devicePixelRatio-scaled
  (capped at 2x) with batched line paths, so grid lines stay crisp.
- Stepped menu/guide timing read as jank and is now smooth cubic easing;
  `transition: all` and full-panel `backdrop-filter` blur (a repaint on
  every scroll/animation frame) are gone; the menu, guide, and toast now
  animate out instead of vanishing, recent-color swatches no longer
  re-animate on every pick, and hover transforms no longer stick on touch.
- `prefers-reduced-motion` is one authoritative rule disabling animation,
  transitions, delays, and smooth scrolling; menu/toast/guide timers and
  menu-link scrolling check the same query in JavaScript.
- Service worker cache bumped to `pixelforge-v5`.


### Touch gesture, keyboard, and hostile-import hardening pass

#### Added

- Pro/Support path: a clear in-app Pro section (also in the menu) stating
  the free plan includes every current feature, entitlement/feature-flag
  architecture in `core.js`, license-key format validation with honest
  "activation opens when Pro launches" messaging, and disabled sponsor and
  crypto-payment "coming soon" placeholders. No wallet addresses, no fake
  checkout, and nothing is locked.
- First-run clarity: an empty-canvas hint explains the first step and hides
  once artwork exists, the current tool name is always visible under the
  canvas, Size and Zoom controls are labeled, Recent colors shows an empty
  state instead of a blank gap, the menu links to the User Guide, and a
  primary red Export PNG button sits under the canvas so exporting is never
  hidden below the fold.
- Two-finger touch gestures on the canvas: pinch to zoom (anchored under the
  fingers) and drag to pan a zoomed canvas. The partial first-finger stroke
  is rolled back when the second finger lands, drawing stays suspended until
  both fingers lift, and a palm touch during stylus drawing is still ignored.
- Trackpad pinch (Ctrl+wheel) zooms; keyboard `+`/`-` zoom and `0` fits;
  Shift+arrow keys jump the canvas cursor by 8 cells. Zoom keeps the viewed
  center anchored.
- Autosave flushes on `pagehide` and when the tab is hidden, including a
  stroke still in progress.

#### Fixed

- Image import accepted any `image/*` type (including SVG) and decoded at
  full size before checking dimensions, so a small file claiming enormous
  dimensions could exhaust memory. Import now allowlists PNG/JPEG/WebP/GIF/
  BMP, sniffs pixel dimensions from the file header before decoding, rejects
  oversized images up front, and decodes/samples through a bounded
  256px-maximum path.
- The project-import size error always said "10 MB" even though the project
  limit is 2 MB; the message now reports the actual limit.
- Recent-color storage failures were silent; every storage write now reports
  failure and arms the unsaved-work warning the same way project autosave does.
- Holding Space/Enter repeated the keyboard tool apply and could toggle a
  pending shape anchor; key repeat is ignored for apply.
- PNG and share-card export used data URLs with no failure path; they now use
  blob downloads and report export failure.
- The hex color field overflowed the side panel on desktop.
- Service worker cache bumped to `pixelforge-v4` so installed clients pick up
  the new shell.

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
