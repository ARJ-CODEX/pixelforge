# Lessons Learned

Reusable lessons from the PixelForge audit and improvement pass. Apply these to future ARJO and FORGE apps.

## Product rules

- Every app must feel complete and excellent, not like a rough prototype: clear menus, Back/Close navigation, polished buttons and panels, success/error feedback, and smooth transitions are part of the product, not decoration.
- Keep brands separate. FORGE apps use glossy black as the dominant surface, shiny gold as the secondary identity color, and glossy red for decisive actions. ARJO apps lead with glossy red.
- Everything in the repository and app is English, including UI, README, comments, changelog, tests, and license.
- Use the Proprietary A.R.J License consistently. Remove template instructions, stale brand names, mojibake, and permissive wording that conflicts with all-rights-reserved ownership.

## Data safety

- Validate every value read from storage or imported files. Repair compatible legacy data instead of discarding valid user work.
- Guard every storage write. Quota and private-mode failures must not break the main interaction.
- Destructive-looking operations should preserve work or be undoable. PixelForge resize now uses crop/pad and enters undo history.
- Render restored state during boot. Loading recent colors without rendering them made a working feature look broken.

## Pointer and canvas performance

- Track the active `pointerId`; ignore secondary pointers; check mouse `buttons`; handle `pointerup`, `pointercancel`, and `lostpointercapture` through one finish path.
- Use Pointer Events with `touch-action: none` for drawing surfaces and treat pointer capture as best-effort.
- Do not rerender the whole canvas or recompute layout for every cell. Batch dirty cells with `requestAnimationFrame` and render only changed pixels.
- Cache layout/grid work and redraw grids only when size, zoom, or visibility changes.
- Dense grids need hierarchy: faint minor lines plus stronger major lines every eight cells, with zoom for precise mobile work.

## Accessibility and navigation

- Menus and dialogs need visible Back/Close controls, Escape dismissal, backdrop dismissal where appropriate, focus return, and browser Back behavior that matches user expectations.
- Toggle controls need `aria-pressed`, not only an active class.
- Canvas tools need a keyboard path: visible cursor, arrow-key movement, and an explicit apply key.
- Use `:focus-visible` with a strong gold ring and 44px touch targets.
- Animate with transform and opacity, keep motion short and purposeful, and respect `prefers-reduced-motion`.

## PWA and dependencies

- Prefer lightweight native CSS and Web Animations over CDN libraries so offline behavior and privacy remain intact.
- Cache the complete app shell in the service worker, version the cache, delete old caches on activation, and only register on HTTPS or localhost.
- Keep manifest, icon, service worker asset list, README claims, and tests in sync.

## Testing

- Extract pure validation and geometry into a small core module so Node can test it without a browser.
- Add regression tests for every audit finding: storage repair, resize preservation, pointer rules, security/brand text, navigation hooks, accessibility hooks, PWA assets, and performance safeguards.
- Run syntax checks and the full Node test suite before considering an app ready.
- Icons are transparent outside the brand frame, with glossy black only inside the frame.

## User guide and distinct experience

- Keep the complete guide both in GitHub (`GUIDE.md`) and inside the app.
- Give each app a distinct menu/animation character when needed so apps do not feel repetitive.
- Record approved rules and lessons learned, then reuse them in later apps.

## Deep bug-hunt lessons (PixelForge completion pass)

- A green test suite can still miss whole classes of bugs: the old tests checked that `icon.svg` existed, not that manifest `src`/`sizes`/`type`/`purpose` told the truth, and never compared the service-worker precache list against the files the page actually loads (`guide.js` was missing). Assert consistency between manifest, HTML links, precache list, and files on disk.
- Unclosed container elements fail silently and visually: the missing `</div>` put the size/zoom bar on top of the artwork. Screenshot inspection at phone and desktop sizes found what unit tests could not.
- Silent storage failure is data loss. Every autosave path needs a visible warning and an exit prompt when the last write failed; test it by stubbing `setItem` to throw a quota error.
- Destructive operations should ask only when data would actually be lost, and say how much: crop confirmation counts painted pixels outside the new bounds, so empty-margin shrinks stay one tap.
- Modal panels need the full contract together: focus trap, Escape, backdrop, browser Back, focus return, and shortcut suppression behind the panel. Menu links that also trigger `history.back()` must not let the anchor navigate.
- Rebuilding a list that contains the focused element drops focus to `<body>`; preserve and restore focus by identity when re-rendering recents or similar lists.
- Imported files are hostile until validated: cap bytes and decoded dimensions, sample through a pure function with alpha thresholding, validate project JSON with the storage validator, and never inject file metadata as HTML.
- Shape tools are cheap with a snapshot-restore preview on small canvases, and mirror/transform/flood-fill belong in the pure core module where symmetry and losslessness are unit-testable.
- Icons must be checked as pixels, not intentions: count near-white pixels, verify corner transparency for `any` icons and full-bleed black for maskable/Apple variants, and view circle/squircle/rounded masks plus small sizes before release.

## Touch gesture and hostile-import lessons (PixelForge re-check)

- A drawing surface with `touch-action: none` owns every touch, so pinch/pan must be implemented manually with Pointer Events: track touch pointers by id, and when the second finger lands, roll back the partial stroke (restore the pre-stroke snapshot and drop its undo entry) before entering gesture mode. Drawing must stay suspended until all gesture fingers lift, or the remaining finger paints a stray line on release.
- Pinch zoom onto discrete zoom levels feels symmetric when thresholds sit at the geometric midpoint between levels; anchor the content point under the pinch midpoint and re-derive scroll from it on every move so pan and zoom compose in one gesture. Verify with real multi-touch events (CDP `Input.dispatchTouchEvent`), not synthetic single-pointer events: assert zoom changed, frame scrolled, and painted-pixel count is unchanged by the gesture.
- File size caps do not stop decompression bombs. Sniff pixel dimensions from the image header (PNG IHDR, GIF logical screen, BMP DIB, WebP VP8/VP8L/VP8X, JPEG SOF) before decoding, allowlist exact image types instead of `image/*` (which admits SVG), decode already scaled toward the sampling size, and bound the offscreen canvas regardless of source size.
- Every storage write needs the same failure reporting, not only the main autosave: a silent recents-write failure still means storage is full. Flush autosave on `pagehide`/`visibilitychange` so a killed tab keeps the last stroke.
- Error messages must state the limit that was actually enforced; a shared validator reused with a different cap needs the cap in its message.
- Test-harness lessons: use a unique localhost port per app (a shared port silently served another app after the first server died), keep the server alive in the same session as the browser run, and treat screenshot inspection as a test — it caught the hex field overflowing the side panel.

## Immediate-usability lessons

- An empty editor canvas is a confusing first screen. Show a short first-step hint on the empty state and hide it as soon as work exists; icon-only toolbars need a visible current-tool label, not only tooltips and aria-labels; grouped controls (Size, Zoom) need visible group labels; empty lists (Recent colors) need an explanatory empty state, not a blank gap.
- The primary outcome action (Export PNG) must be visible without scrolling, especially on phones where side panels fall below the fold; keep exact-size options in the panel as the secondary path.
- Mention no person's or creator's name except A.R.J anywhere in the app or repository; remove third-party inspiration credits from comments, keep functional platform names only where technically necessary, and include the A.R.J GitHub address (github.com/ARJ-CODEX) and repository URL in the README, guide, and footer.

## Pro and monetization lessons

- Every app carries a clear paid/Pro path inside the app from the start: entitlement/feature-flag architecture in the pure core, a license-key activation UI with format validation, and sponsor/crypto placeholders. It must stay honest: the free version remains genuinely useful, current features are never retroactively locked, no wallet addresses or checkout are invented, and until activation opens the UI says so plainly instead of faking a successful unlock.

## Animation and performance lessons (PixelForge motion pass)

- A preview that restores a snapshot and fully re-renders per pointermove is the classic canvas-editor jank source. Diff entered/left cells, skip same-cell moves, batch dirty cells in `requestAnimationFrame`, and make full redraws a single `ImageData` blit. Measure handler milliseconds per move on the largest dense canvas, not on an empty small one.
- Layout reads (`getBoundingClientRect`, `clientWidth`, `offsetWidth`) inside pointermove, especially after style/scroll writes, force synchronous layout. Cache geometry and invalidate on scroll/resize/layout; cache 2D contexts, swatch lists, and cell/stage sizes the same way.
- `transition: all`, full-panel `backdrop-filter: blur`, and stepped timing functions all read as jank: animate transform/opacity with explicit properties, keep surfaces opaque enough to drop blur, and reserve stepped motion for nothing interactive.
- Closing animations need a state separate from `hidden`: settle focus/ARIA/pointer-events immediately, animate out, then hide. Under `prefers-reduced-motion` the hide must be instant, and one CSS block must kill animation, transition, delay, and smooth scroll together; JS timers and `scrollIntoView` check the same media query.
- Rebuilding a list re-runs its entrance animation. Scope entrance animations to lists built once (palette), not lists rebuilt per interaction (recents).
- Wheel/pinch/resize event bursts must coalesce to one layout per frame, and no-op requests (zoom at limit) must return before touching layout.
- Test-harness lesson: seeding `localStorage` then reloading is overwritten by the app's own `pagehide` autosave flush. Seed through an init script so the app boots with the fixture. Headless software rendering also inflates frame times (an idle blank page showed 83 ms p95), so judge hot paths by handler time and use frame times only as a relative signal.

## Storage-safety and layout lessons (PixelForge recovery pass)

- "Corrupt" and "empty" stored data are different states and need different handling. Classify raw storage values in the pure core (`parseStoredProject`/`parseStoredRecents`); on corruption, preserve the bytes under a recovery key, warn visibly, and block every overwrite path — including `pagehide`/`visibilitychange` flushes — until the user explicitly chooses download, replace, or keep-unsaved. A boot that discards corrupt data and then autosaves a blank canvas destroys the only copy.
- Multi-tab is a data-loss surface: the `storage` event is the guard. When another tab saves, pause this tab and offer Reload/Keep instead of last-writer-wins. Track the exact string this tab believes is stored so unchanged flushes write nothing; that alone prevents an idle tab's pagehide from clobbering newer work. Identical payloads from both tabs are not a conflict.
- `cache.addAll` is all-or-nothing: one 404 in the precache list kills the entire offline shell. Precache per asset with `Promise.allSettled`, bump the cache name whenever shell assets change, and let the fetch handler retry failed assets on first use.
- A guide rendered as one `pre-wrap` text block is not readable structure and cannot be scrolled by keyboard. Render headings/paragraphs/lists as DOM built with `textContent` only (never `innerHTML`), make the scroll region focusable (`tabindex="0"`, labelled region), and include it in the modal focus trap.
- Fixed narrow sidebars break long controls first: clamp the sidebar width, stack the license-key row full-width, and give titles/labels `overflow-wrap: anywhere` so large fonts wrap instead of overflowing. Toasts need an explicit `width: min(92vw, 520px)`, a radius that survives multi-line text, and a mobile bottom offset that clears fixed buttons such as Guide.
- README claims are part of the product: topics must describe what exists (no `android` topic without an Android build), run instructions must not imply a download for a zero-dependency app, and the CI workflow must run exactly the commands the README documents.

## Contributor credit policy

- Verified bug reporters may opt in to public credit by chosen display name and GitHub profile.
- Never publish contributor credit without both verification and explicit consent; anonymous and pseudonymous reporting must remain available.
- Keep private data, secrets, and sensitive security details out of public reports and contributor entries.
- Credit is recognition only and does not change A.R.J ownership, copyright, licensing, payment, or decision authority.

## Second-opinion review lessons (PixelForge)

- `localStorage` access itself can throw, not only `setItem`. Evaluating the getter as an argument to a "safe" wrapper still crashes; resolve storage through a guarded accessor and distinguish "key absent" from "storage unreadable" so blocked storage warns visibly instead of looking empty.
- A `storage` event guard is necessary but not sufficient for multi-tab safety: events can be missed and `clear()` arrives with `key === null`. Re-read storage before every write and compare against the exact string this tab believes is stored; pause on external change or deletion. Only explicit user choices (Keep, Replace) may force a write, and mergeable data (recent colors) should merge rather than pause.
- Recovery state needs a full lifecycle: preserve, offer download/replace/keep, make Keep reversible with a persistent way back, delete recovery copies after Replace, and re-check at Replace time that another tab has not already resolved the data.
- Modal contract details that audits catch: the panel must scroll internally in short viewports, background scroll must lock, floating buttons must sit below the modal layer, closing panels must leave the tab order (`inert`) during their exit animation, and opening one modal from another must hand over the history entry instead of racing `history.back()` against `pushState`.
- A service worker on a shared origin (project sites) must only delete and match its own prefixed caches and stay inside its scope; deleting "all other caches" destroys sibling apps' offline shells.
- Fixed-pixel glyph buttons clip at 200% text scaling; size them with `max(44px, 2.75rem)` so the touch target is a floor, not a cage. Footer links are touch targets too.
- Claims are code: README browser-verification and installability statements must match what CI runs and what is actually deployed. When binary assets upload separately from text, the suite must pass without them and verify them when present, or CI goes red for a non-code reason.

## Back law (2026-12-17)

- Root-exit prompt was missing: Android Back / desktop close exited silently. The shipped Android shell is the manual WebView shell in `native-build/build-android-shells.py`, not Capacitor, so Capacitor `backButton` listeners never fire in the APK; the shell now delegates Back to `window.__arjBack()` and the web layer asks Stay/Exit at root, with stronger wording for unsaved data or running operations. Desktop close asks through `window.__arjRequestExit()`.
- Lesson: verify which native shell actually ships before trusting framework back handlers; test root Back, dirty-form Back, and window close on a real device/desktop before release.

## Permanent-test audit 2026-12-17 (group A, Android early)

- Evidence grading is mandatory: mock/unit = E1, real Chromium/dex/APK
  tools = E2, packaged artifact = E3, real phone/hardware = E4. This audit
  reached E2 (real Chromium overflow/CSP/focus/Back checks, real
  aapt2/dexdump on the staged APK); real-phone install/launch/Back/icon
  framing is still E4-untested and must be stated upfront.
- Added `tests/permanent-tests.test.mjs` (10 tests): strict CSP with no
  `unsafe-inline`, no inline style attributes or injected `<style>`
  (dynamic widths via CSSOM only — the GameBoostForge 100%-bar trap),
  root Back Stay/Exit + Escape + single-dialog guard + focus restore,
  maskable icon opaque full-bleed verified from real PNG pixels,
  overflow guards, timer cleanup (no `unref`), service-worker precache
  completeness, corrupt-data/busy guards, hostile core inputs.
- Android shell: added adaptive-icon layers (foreground artwork fitted
  inside the 66/108 safe circle), round icons for every density, and
  `android:roundIcon`; removed the unused INTERNET permission (the app
  makes no network requests; external links open in the browser).
  Dex completeness re-verified: 7 classes including anonymous `$1`-`$4`
  and `ArjBridge` (the HabitForge crash lesson).
- Fixed: guide injected a `<style>` element, forcing CSP `style-src 'unsafe-inline'`. Guide CSS moved to `style.css`; CSP is now `style-src 'self'` and the guide still opens styled (verified in Chromium, 0 CSP violations). SW cache bumped.
