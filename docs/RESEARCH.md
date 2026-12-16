# PixelForge Research Notes

Research recorded before the deep bug-hunt and completion pass. Sources were
checked on 2026-12-16. Decisions below were applied only where they fit the
approved FORGE rules: English only, A.R.J as the only credit, proprietary
A.R.J License, glossy black dominant with shiny gold secondary and glossy
red for emphasis.

## Authoritative standards

- Web app manifest icons: each icon entry must declare a truthful `src`,
  `sizes`, `type`, and `purpose`. Raster icons list exact pixel sizes; SVG
  uses `sizes: "any"`. Installable PWAs should ship 192x192 and 512x512 PNG
  icons plus a separate maskable 512x512 icon whose important artwork stays
  inside the central safe-zone circle (radius 40% of width). A maskable icon
  is not a substitute for an `any` icon.
  Source: https://web.dev/learn/pwa/web-app-manifest
- Service workers: precache the complete app shell with a versioned cache,
  delete old caches on activation, and treat `cache.addAll` as all-or-nothing
  (one missing URL fails the whole install). Navigations need an offline
  fallback to the cached shell; only successful same-origin responses should
  be runtime-cached.
  Sources: https://web.dev/learn/pwa/web-app-manifest and MDN service worker
  guidance summarized at https://www.frontend-routing.com/service-worker-routing/
- Accessibility (WCAG 2.2): every pointer action needs a keyboard equivalent,
  focus must stay visible and not be obscured, modal dialogs need a deliberate
  focus trap released by Escape or a close control, and pointer targets
  should be at least 24x24 CSS px (AA) with 44x44 px as the touch default.
  Source: https://www.uiuxatlas.com/lessons/accessibility/wcag-22-new-and-removed-criteria/
- Pointer input: use Pointer Events with `touch-action: none` on the drawing
  surface, track the active `pointerId`, and finish strokes on
  `pointerup`, `pointercancel`, and `lostpointercapture`.

## Competitor reference

- Piskel (https://www.piskel.net/features/) sets the practical baseline for a
  browser pixel editor: pencil, eraser, fill, picker, line, rectangle,
  circle, mirror drawing, pen sizes, PNG/GIF import, PNG and project export,
  autosave and restore. Layers and frame animation are larger systems.
- Decision: PixelForge stays a focused single-canvas editor. This pass adds
  the high-value, low-risk subset that fits its architecture: line, rectangle,
  and ellipse tools with drag preview; horizontal/vertical mirror drawing;
  flip and rotate transforms; right-click erase and Alt-click pick; image
  import sampled onto the canvas; project JSON export/import for backup; and
  PNG export from x1 to x32. Layers, animation frames, and GIF export remain
  roadmap items rather than rushed, data-risky additions.

## Security and data decisions

- Imported files are untrusted. Image import is size-capped, decoded by the
  browser image pipeline, drawn to an offscreen canvas, and sampled into
  validated hex colors; file names and metadata are never injected as HTML.
  Project JSON import goes through the same validator as stored data.
- Stored artwork keeps backward compatibility: earlier saves are validated
  and repaired (padded/truncated, invalid pixels cleared) instead of being
  discarded.
- Autosave failures (quota, private mode) must be visible to the user and
  must arm an unsaved-work warning; silent data loss is not acceptable.
- Destructive crop on resize asks for confirmation only when painted pixels
  would actually be lost, and remains undoable.

## Icon decision

- The previous icon contained near-white pixel blocks and the SVG was an
  embedded raster. The replacement is clean flat 2D vector artwork: glossy
  black inside a shiny gold frame, transparent outside the frame, red and
  gold pixel blocks, and no white or off-white anywhere. The maskable and
  Apple touch variants fill their square with glossy black so launchers never
  place the artwork on a white backing, and the artwork stays inside the
  maskable safe zone.

## Touch gesture and import-safety addendum (re-check)

- Pointer Events multi-touch: with `touch-action: none`, the app receives
  every touch pointer and must implement pinch/pan itself; tracking active
  pointers by `pointerId` and cancelling the in-progress stroke when a
  second pointer arrives matches native editor behavior (one finger draws,
  two fingers navigate). Trackpad pinch surfaces as Ctrl+wheel and should
  zoom the canvas, not the page.
- Image import safety: byte-size limits alone do not bound decoded memory;
  dimensions should be read from the file header and checked before decode,
  decode should be scaled toward the target size (`createImageBitmap`
  resize options), and accepted types should be an exact allowlist.
- Page lifecycle: `pagehide` and `visibilitychange` to hidden are the
  reliable last-chance points to flush autosave; `beforeunload` alone is not
  guaranteed on mobile.
