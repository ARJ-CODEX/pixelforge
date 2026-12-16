# PixelForge

![App icon](icon.svg)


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

## Features

- Pencil, eraser, flood fill, and eyedropper tools
- 60-step undo/redo history
- 16-color palette, custom colors, and persistent recent colors
- 16×16, 32×32, and 64×64 canvases
- Artwork-preserving resize with crop/pad behavior and undo recovery
- Toggleable minor/major grid, including a readable major grid on dense 64×64 canvases
- Fit and zoom views for precise work on phones and desktops
- Incremental canvas rendering for fluid strokes
- PNG export at ×8, ×16, and ×32
- Branded PNG share card
- Autosave with validation and compatibility for earlier saved artwork
- Navigation menu with Back/Close, Escape, and browser Back support
- Keyboard drawing cursor, visible focus, pressed-state semantics, and 44px touch targets
- Installable offline-ready PWA when served over HTTPS or localhost
- Glossy black FORGE identity with shiny gold and red accents
- Smooth native animations with `prefers-reduced-motion` support

## Getting Started

No build step or runtime dependencies:

```bash
git clone https://github.com/ARJ-CODEX/pixelforge.git
cd pixelforge
npx serve .
```

Opening `index.html` directly also works for editing; PWA installation and the service worker require HTTPS or localhost.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `B` | Pencil |
| `E` | Eraser |
| `F` | Flood fill |
| `I` | Color picker |
| `G` | Toggle grid |
| Arrow keys | Move the gold canvas cursor |
| `Space` / `Enter` | Apply the selected tool at the cursor |
| `Esc` | Close the menu |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` / `Ctrl+Shift+Z` | Redo |

## Tests

```bash
node --check core.js
node --check app.js
node --check sw.js
node --test tests/*.test.mjs
```

The tests cover storage validation, artwork-preserving resize, pointer rules, line drawing, security/brand regressions, navigation, accessibility hooks, PWA assets, and rendering-performance safeguards.

## Project Structure

```text
pixelforge/
├── index.html              # Markup and navigation
├── style.css               # Glossy FORGE design system and animations
├── core.js                 # Pure validation and geometry helpers
├── app.js                  # Editor, tools, history, export, PWA registration
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # Offline app-shell service worker
├── icon.svg                # Brand icon
├── tests/                  # Node regression tests
├── docs/LESSONS_LEARNED.md # Reusable product and engineering lessons
├── CHANGELOG.md            # Release history
├── LICENSE                 # Proprietary A.R.J License
└── README.md
```

## Roadmap

- Animation frames with onion-skin preview
- Import existing images as pixels
- Multiple save slots and a local gallery

## Brand and License

PixelForge is a **FORGE** application owned by **A.R.J**.

Copyright © A.R.J. All rights reserved. This software is released under the **[Proprietary A.R.J License](LICENSE)**. No right to use, copy, modify, redistribute, or create derivative works is granted without prior written permission from A.R.J.

The application icon is transparent outside its brand frame, with glossy black only inside the frame.

**Topics:** `pixel-art`, `sprite-editor`, `game-dev`, `png-export`, `pwa`, `offline`, `android`
