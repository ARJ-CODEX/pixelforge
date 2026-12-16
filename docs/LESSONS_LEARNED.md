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
