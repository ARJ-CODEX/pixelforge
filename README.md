# PixelForge

<p align="center">
  <img src="icon.svg" width="128" alt="PixelForge glossy black, gold, and red pixel icon" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-A.R.J%20Proprietary-red.svg" alt="License: A.R.J Proprietary" />
  <img src="https://img.shields.io/badge/dependencies-0-brightgreen.svg" alt="Zero dependencies" />
  <img src="https://img.shields.io/badge/PWA-offline%20ready-gold.svg" alt="Offline-ready PWA" />
</p>

**PixelForge** is a fast, polished FORGE pixel-art editor that runs entirely in your browser. Draw sprites, icons, and pixel art with no account and no server upload. Your artwork stays on your device.

**Live demo:** [arj-codex.github.io/pixelforge](https://arj-codex.github.io/pixelforge)

**Repository:** [github.com/ARJ-CODEX/pixelforge](https://github.com/ARJ-CODEX/pixelforge)

<!-- download-status:start -->
## Download

**Current version:** 1.0.9 (2026-12-27)

**Official downloads:** [GitHub Releases](https://github.com/ARJ-CODEX/pixelforge/releases) (tag `v1.0.9`)

Version 1.0.9 is a native Android and Linux release by A.R.J. Download `PixelForge-1.0.9-android.apk` for Android (signed with the A.R.J Android release key), or `PixelForge-1.0.9-linux-x86_64.AppImage` / `PixelForge-1.0.9-linux-amd64.deb` for Linux (unsigned) from the official GitHub Releases page above. There is no Web/PWA release.

### Verify before installing

- Download only from the official GitHub Releases page above.
- Verify the SHA-256 checksum of every downloaded asset against `SHA256SUMS` published with this release before installing or running it; checksum verification does not replace code signing.
- No Pro checkout is configured in this release and no payment is taken in the app. To support A.R.J voluntarily, use the coffee icon in the app or the official donate page: https://arj-donate.pages.dev. The free version is complete.
- See [CHANGELOG.md](CHANGELOG.md) for version history and update notes. Back up or export your data before updating when the app provides an export option.
<!-- download-status:end -->

## Back button and exiting

Back inside PixelForge works immediately: it closes the open panel, sheet, or view and returns to the previous screen. Back on the main (root) screen does not exit silently; it asks **Stay** or **Exit** first. If unsaved changes would be lost, the prompt says so clearly. Destructive actions such as Clear and crop-resize ask for confirmation in an in-app dialog first.

## Features

- Pencil, eraser, flood fill, eyedropper, line, rectangle, and ellipse tools with drag preview
- Left-right and top-bottom mirror drawing for symmetrical sprites
- Right-click erase and Alt-click color picking with any tool
- Flip and rotate transforms for the whole canvas
- Up to 60-step undo/redo history (30 steps on 64×64 to bound memory)
- 16-color palette, custom colors, exact hex entry, and persistent recent colors
- 16×16, 32×32, and 64×64 canvases
- Artwork-preserving resize with crop/pad behavior and undo recovery
- Toggleable minor/major grid, including a readable major grid on dense 64×64 canvases
- Immediately usable: first-run hint on an empty canvas, visible current-tool label, labeled Size/Zoom controls, and a primary Export PNG button under the canvas
- Fit and zoom views for precise work on phones and desktops; two-finger pinch zooms and two-finger drag pans on touch screens without leaving stray pixels
- Incremental canvas rendering for fluid strokes
- Image import (PNG, JPEG, WebP, GIF, BMP up to 10 MB) sampled onto the canvas
- Project JSON export and import for exact-pixel backup and restore
- PNG export at ×1, ×8, ×16, and ×32 with transparency preserved
- Branded PNG share card
- Autosave with validation and compatibility for earlier saved artwork; storage failures warn instead of losing work silently
- Corrupt autosave or recent-colors data is preserved under a recovery key and never overwritten until you choose to download it, replace it, or keep it unsaved; Keep is reversible from a persistent button, and replacing removes the recovery copies
- Two-tab guard: if another tab saves newer artwork or deletes saved data, this tab pauses autosave and offers Reload or Keep this tab instead of silently overwriting or resurrecting it; every write re-checks storage first, including the pagehide flush
- Blocked or unavailable browser storage shows a persistent autosave warning instead of failing silently or breaking the editor
- Resize asks before cropping painted pixels and reports how many would be lost
- Navigation menu with Back/Close, Escape, and browser Back support
- Keyboard drawing cursor, visible focus, pressed-state semantics, and 44px touch targets
- Hostile-import guards: image type allowlist, header dimension sniffing before decode, and bounded scaled sampling
- Offline-ready PWA when served over HTTPS or localhost; the service worker precaches tolerantly (a missing icon cannot break the offline shell), only manages PixelForge's own caches, and the browser install prompt additionally requires the deployed PNG icons
- Glossy black FORGE identity with shiny gold and red accents
- Smooth native animations with `prefers-reduced-motion` support

## Getting Started

No build step or runtime dependencies:

```bash
git clone https://github.com/ARJ-CODEX/pixelforge.git
cd pixelforge
python3 -m http.server 8000
```

Opening `index.html` directly also works for editing; PWA installation and the service worker require HTTPS or localhost.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `B` | Pencil |
| `E` | Eraser |
| `F` | Flood fill |
| `I` | Color picker |
| `L` / `R` / `O` | Line / rectangle / ellipse |
| `M` / `Shift+M` | Mirror left-right / top-bottom |
| `G` | Toggle grid |
| Arrow keys | Move the gold canvas cursor (Shift jumps 8 cells) |
| `+` / `-` / `0` | Zoom in / out / fit |
| `Space` / `Enter` | Apply the selected tool at the cursor |
| `Esc` | Close the menu |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` / `Ctrl+Shift+Z` | Redo |

## Tests

```bash
node --check core.js
node --check app.js
node --check guide.js
node --check sw.js
node --test tests/*.test.mjs
```

The same checks run in GitHub Actions (`.github/workflows/test.yml`) on every push and pull request.

The tests cover storage validation, artwork-preserving resize, pointer rules, shape/mirror/transform geometry, flood fill, hostile import sampling, manifest and service-worker consistency, icon declarations (binary icon files are verified when present and are not required for the suite to pass), guide parity, security/brand regressions, navigation, accessibility hooks, and rendering-performance safeguards. Manual Chromium checks during development additionally cover drawing, dialogs and focus traps, offline reload, corrupted-storage recovery, two-tab and delete-all conflicts, blocked storage, short and narrow viewports, and 200% text scaling; those browser checks are not part of CI.

## Project Structure

```text
pixelforge/
├── index.html              # Markup and navigation
├── style.css               # Glossy FORGE design system and animations
├── core.js                 # Pure validation and geometry helpers
├── app.js                  # Editor, tools, history, export, PWA registration
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # Offline app-shell service worker
├── guide.js                # Complete in-app user guide (mirrors GUIDE.md)
├── GUIDE.md                # Complete user guide
├── icon.svg                # Brand icon (vector master)
├── icon-192.png / icon-512.png / icon-maskable-512.png
├── apple-touch-icon.png / favicon.ico
├── docs/RESEARCH.md        # Standards and competitor research notes
├── docs/PERFORMANCE.md     # Performance notes and measurements
├── .github/workflows/test.yml # CI: syntax checks and regression tests
├── tests/                  # Node regression tests
├── docs/LESSONS_LEARNED.md # Reusable product and engineering lessons
├── CHANGELOG.md            # Release history
├── LICENSE                 # Proprietary A.R.J License
└── README.md
```

## Pro and Support

PixelForge is free, and every feature that exists today stays free. A paid
**Pro** version is planned to add layers, animation frames, multiple save
slots, and cloud sync. The app already contains the entitlement architecture
(`core.js`: free/Pro feature flags) and a license-key activation section
(keys use the form `PF-XXXX-XXXX-XXXX-XXXX`); activation opens when Pro
launches, and until then no key is needed and nothing is locked. To support
A.R.J voluntarily, use the coffee icon in the app or the official donate
page (https://arj-donate.pages.dev). Pro cannot be bought yet, and
PixelForge never asks for payment anywhere else — treat any other payment
request using the PixelForge name as fake.

## Roadmap

- Animation frames with onion-skin preview
- Layers with opacity and merge
- Multiple save slots and a local gallery

## Brand and License

PixelForge is a **FORGE** application owned by **A.R.J**.

Copyright © A.R.J. All rights reserved. This software is released under the **[Proprietary A.R.J License](LICENSE)**. No right to use, copy, modify, redistribute, or create derivative works is granted without prior written permission from A.R.J.

The application icon is transparent outside its brand frame, with glossy black only inside the frame.

**Topics:** `pixel-art`, `pixel-editor`, `sprite-editor`, `game-dev`, `png-export`, `pwa`, `offline`, `javascript`, `local-first`

## Bug reports and contributor credit

A person who submits a valid bug report that A.R.J verifies may opt in to public credit as a development contributor. With explicit consent, the contributor's chosen display name and GitHub profile may be listed in `CONTRIBUTORS.md` and linked from the README or guide.

Credit is never added without both verification and consent. Reporters may remain anonymous or use a pseudonym. Do not include passwords, API keys, private files, personal data, or unredacted security details in a public report. Duplicate, spam, self-promotional, abusive, or unverifiable reports are not eligible for credit.

Contributor credit is recognition only. It does not transfer ownership, copyright, licensing rights, payment rights, or project decision authority. A.R.J remains the owner of this app. A credited contributor may request correction or removal of their public credit. See `CONTRIBUTING.md` for the reporting and opt-in process.
