/* Complete in-app user guide by A.R.J. Text mirrors GUIDE.md. */
(() => {
  const guideText = "# PixelForge User Guide\n\nPixelForge is a pixel-art editor by A.R.J, published under the FORGE brand.\nIt runs entirely in your browser. There is no account and no server upload:\nyour artwork is stored on your own device.\n\n<!-- download-status:start -->\n## Download\n\n**Current version:** 1.0.9 (2026-12-27)\n\n**Official downloads:** [GitHub Releases](https://github.com/ARJ-CODEX/pixelforge/releases) (tag `v1.0.9`)\n\nVersion 1.0.9 is a native Android and Linux release by A.R.J. Download `PixelForge-1.0.9-android.apk` for Android (signed with the A.R.J Android release key), or `PixelForge-1.0.9-linux-x86_64.AppImage` / `PixelForge-1.0.9-linux-amd64.deb` for Linux (unsigned) from the official GitHub Releases page above. There is no Web/PWA release.\n\n### Verify before installing\n\n- Download only from the official GitHub Releases page above.\n- Verify the SHA-256 checksum of every downloaded asset against `SHA256SUMS` published with this release before installing or running it; checksum verification does not replace code signing.\n- No Pro checkout is configured in this release and no payment is taken in the app. To support A.R.J voluntarily, use the coffee icon in the app or the official donate page: https://arj-donate.pages.dev. The free version is complete.\n- See [CHANGELOG.md](CHANGELOG.md) for version history and update notes. Back up or export your data before updating when the app provides an export option.\n<!-- download-status:end -->\n\n## Getting started\n\n1. Open PixelForge. A 16x16 canvas is ready, or your last autosaved artwork\n   is restored. On an empty canvas a short hint explains the first step;\n   it disappears once you paint.\n2. Pick a canvas size (16, 32, or 64) under the canvas.\n3. Pick a color from the palette, the recent colors, the color well, or type\n   an exact hex value such as #FF004D.\n4. Draw with mouse, touch, or stylus. The current tool name is shown under\n   the canvas. Press the red Export PNG button under the canvas when you\n   are done, or choose an exact size in the Export panel.\n\n## Tools\n\n- Pencil (B): draw one pixel at a time. Fast strokes stay gap-free.\n- Eraser (E): return pixels to transparent. Right-click also erases with any\n  tool selected.\n- Flood fill (F): fill a connected area with the current color.\n- Color picker (I): copy a color from the canvas. Alt-click picks with any\n  tool selected. Picking a transparent cell keeps your current color.\n- Line (L), Rectangle (R), Ellipse (O): drag to preview the shape, release\n  to commit it. One undo step covers the whole shape.\n- Mirror left-right (M) and Mirror top-bottom (Shift+M): every stroke is\n  reflected across the canvas center, which suits faces, ships, and tiles.\n  Both mirrors can be on at once for four-way symmetry.\n- Grid (G): show or hide the pixel grid. Major lines mark every 8 cells.\n- Clear: empties the canvas after confirmation. Undo restores it.\n\n## Transform\n\nFlip left-right, Flip top-bottom, and Rotate 90 degrees act on the whole\ncanvas and are undoable.\n\n## Canvas size, zoom, and resizing\n\n- Sizes are 16x16, 32x32, and 64x64.\n- Growing the canvas pads with transparency and keeps your artwork in the\n  top-left. Shrinking crops from the bottom and right; if painted pixels\n  would be cropped, PixelForge asks first and reports how many. Every resize\n  can be undone.\n- Zoom in, zoom out, and Fit change only the view, never the artwork. A\n  zoomed canvas scrolls inside its frame.\n- Touch: one finger draws. Two fingers pinch to zoom and drag to pan; the\n  partial stroke from the first finger is rolled back, so pinching never\n  leaves stray pixels. Lift both fingers before drawing again.\n- Trackpad pinch (Ctrl+wheel) zooms; the + and - keys zoom and 0 fits.\n\n## Colors\n\n- The palette holds 16 colors. The color well opens your system color\n  picker. The hex field accepts values with or without the leading #.\n- Recent colors remember the last 8 colors you used and survive reloads.\n\n## Import\n\n- Image: import a PNG, JPEG, WebP, GIF, or BMP (up to 10 MB). The center\n  square of the image is sampled onto the current canvas size; mostly\n  transparent pixels stay transparent. Import replaces the canvas and is\n  undoable, so resize first if you want a larger target.\n- Project: import a PixelForge project JSON file (up to 2 MB). Invalid\n  files are rejected without touching your artwork.\n\n## Export and backup\n\n- The red Export PNG button under the canvas exports at x16. The Export\n  panel also offers x1, x8, x16, and x32. Transparency is preserved.\n- Save project JSON stores the exact pixels for later re-import. Keep a\n  project file as your backup before clearing browser data.\n- On Linux, PNG, project JSON, and preserved-data exports open a native\n  save dialog, so you choose exactly where each file is written.\n- The share button in the header exports a branded artwork card PNG.\n\n## Undo and redo\n\nUndo (Ctrl+Z) and redo (Ctrl+Y or Ctrl+Shift+Z) cover strokes, shapes,\nfills, transforms, imports, clears, and resizes. History holds up to 60\nsteps (30 on a 64x64 canvas to bound memory). A stroke that changes nothing\ndoes not consume a history step.\n\n## Keyboard drawing\n\nFocus the canvas, move the gold cursor with the arrow keys (Shift+arrows\njump 8 cells), and press Space\nor Enter to apply the tool. For line, rectangle, and ellipse, press Space\nonce to set the start, move, and press Space again to finish. Escape\ncancels a pending shape. Shortcuts: B pencil, E eraser, F fill, I picker,\nL line, R rectangle, O ellipse, M mirror, G grid.\n\n## Navigation\n\nThe menu button opens the PixelForge menu with links to Tools, Canvas,\nColors, and Import and Export. Back, Close, the backdrop, Escape, and the\nbrowser or Android Back button all close it. This guide behaves the same\nway, including when opened from the menu. Focus stays inside open panels\nand returns to where you were, the page behind an open panel does not\nscroll, and the menu itself scrolls in short landscape windows so every\nlink stays reachable.\n\n## Saving, offline use, and data safety\n\n- Artwork and recent colors autosave to browser storage on your device\n  after every change. Earlier saved artwork is validated and repaired, not\n  discarded.\n- If a saved autosave or the recent colors cannot be read, PixelForge\n  preserves the damaged data, shows a warning, and does not overwrite it\n  until you choose: download the preserved data, replace it with the\n  current canvas, or keep it and edit without autosaving for that session.\n  Closing or hiding the tab never overwrites it before you choose. Keep\n  is reversible: a \"Preserved saved data: review options\" button stays\n  above the canvas. Replacing removes the preserved recovery copies.\n- If another PixelForge tab saves newer artwork or deletes saved data,\n  this tab pauses its autosave and asks you to reload or keep this tab,\n  so an older tab cannot silently overwrite newer work or restore\n  deleted data. Recent colors from another tab are merged, not lost.\n- If storage is full, blocked, or unavailable, PixelForge shows a\n  persistent warning and asks before you leave with unsaved work. Export\n  a PNG or project JSON immediately.\n- After the first successful load over HTTPS or localhost, PixelForge\n  works offline. Installing it as an app also depends on your browser\n  offering an install prompt for the deployed site.\n- Clearing browser or app data deletes the autosave. Export backups of\n  important artwork first.\n\n## Troubleshooting\n\n- Drawing stopped mid-stroke: release the pointer and start a new stroke.\n  A second finger starts pinch/pan instead of drawing, and a palm touch\n  while a stylus draws is ignored on purpose.\n- The canvas looks small: press Fit, pinch with two fingers, or zoom in\n  and drag with two fingers to pan inside the frame.\n- A color will not apply: check the hex field shows a value such as\n  #FF004D; invalid values are flagged and your previous color is kept.\n- An import was rejected: check the file type and size limits above.\n- The app looks stale after an update: reload once so the new offline\n  version can take over.\n- A warning says saved data could not be read: download the preserved\n  data if you want to inspect or keep it, then replace it to turn\n  autosave back on. If you chose Keep, use the \"Preserved saved data:\n  review options\" button above the canvas to change your choice. Until\n  you replace it, edits in that session are not saved.\n- A warning says artwork changed in another tab: reload to continue with\n  the newer artwork, or keep this tab only if this tab holds the version\n  you want to keep. The same warning appears if saved data was deleted\n  in another tab, so this tab cannot restore it silently.\n- A warning says autosave is unavailable: your browser is blocking site\n  storage. Export your artwork, then check storage or cookie settings\n  for this site and reload.\n\n## Pro and support\n\nPixelForge is free, and every feature in the app today stays free: all\ndrawing tools, mirror and transforms, image and project import, PNG and\nproject export, autosave, and offline use.\n\nA paid Pro version is planned to add layers, animation frames, multiple\nsave slots, and cloud sync. The Pro section at the bottom of the side panel\n(also under Pro and Support in the menu) shows your plan and accepts a\nlicense key in the form PF-XXXX-XXXX-XXXX-XXXX. Activation opens when Pro\nlaunches; until then no key is needed and nothing is locked.\n\nTo support A.R.J voluntarily, tap the coffee icon in the menu or footer —\nit opens the official donate page (arj-donate.pages.dev). Pro cannot be\nbought yet. PixelForge never asks for payment anywhere else, so treat any\nother payment request using the PixelForge name as fake.\n\n## Bug reports and contributor credit\n\nA person who submits a valid bug report that A.R.J verifies may opt in to public credit as a development contributor. With explicit consent, the contributor's chosen display name and GitHub profile may be listed in `CONTRIBUTORS.md` and linked from the README or guide.\n\nCredit is never added without both verification and consent. Reporters may remain anonymous or use a pseudonym. Do not include passwords, API keys, private files, personal data, or unredacted security details in a public report. Duplicate, spam, self-promotional, abusive, or unverifiable reports are not eligible for credit.\n\nContributor credit is recognition only. It does not transfer ownership, copyright, licensing rights, payment rights, or project decision authority. A.R.J remains the owner of this app. A credited contributor may request correction or removal of their public credit. See `CONTRIBUTING.md` for the reporting and opt-in process.\n\n## License\n\nPixelForge is a FORGE application owned by A.R.J. Proprietary A.R.J\nLicense. All rights reserved. See LICENSE.\n\nPixelForge: https://github.com/ARJ-CODEX/pixelforge\n\nA.R.J\n\n## Back button and exiting\n\nBack inside the app returns to the previous screen or closes the open dialog immediately. Destructive actions such as Clear and crop-resize ask for confirmation in an in-app dialog first. On the main (root) screen, the Android Back button and closing the desktop window ask Stay or Exit before the app closes, with a clear warning when unsaved work or a running operation would be lost.\n";
  /* Guide styles live in style.css so CSP needs no 'unsafe-inline'. */
  const button=document.createElement('button');button.className='arj-guide-button';button.type='button';button.textContent='Guide';button.setAttribute('aria-label','Open complete user guide');
  let backdrop=null,lastFocus=null,pushedState=false,closing=false;
  function close(fromHistory){
    if(!backdrop||closing)return;
    closing=true;
    const node=backdrop;backdrop=null;
    node.inert=true;
    document.body.classList.remove('arj-guide-open');
    document.removeEventListener('keydown',onKey,true);
    window.removeEventListener('popstate',onPop);
    if(pushedState&&!fromHistory)history.back();
    pushedState=false;
    if(lastFocus&&lastFocus.focus)lastFocus.focus({preventScroll:true});
    // Animate out, then remove; instant under reduced motion. Listeners and
    // focus settle immediately so the closing panel is already inert.
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){node.remove();closing=false;return;}
    node.classList.add('arj-guide-closing');
    setTimeout(()=>{node.remove();closing=false;},170);
  }
  function onPop(){close(true);}
  function onKey(event){
    if(document.querySelector('.arj-exit-backdrop'))return; /* B12: exit dialog first */
    if(event.key==='Escape'){event.preventDefault();close(false);return;}
    if(event.key!=='Tab'||!backdrop)return;
    // Focus trap covers the buttons and the focusable scrolling guide body.
    const items=[...backdrop.querySelectorAll('button:not([disabled]), a[href], [tabindex="0"]')]; /* B4: guide links are in the trap */
    if(!items.length)return;
    const first=items[0],last=items[items.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    else if(!backdrop.contains(document.activeElement)){event.preventDefault();first.focus();}
  }

  // Render the guide text as real DOM (headings, paragraphs, lists).
  // Inline **bold**, `code`, and [label](https://...) links become real
  // elements built with textContent: guide text is never parsed as HTML,
  // and raw Markdown/HTML comments never reach the reader (B5).
  function appendInline(parent, text) {
    const re = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)|\[([^\]]+)\]\([^)\s]+\)/g;
    let last = 0, m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) parent.append(document.createTextNode(text.slice(last, m.index)));
      if (m[1] !== undefined) {
        const strong = document.createElement("strong");
        strong.textContent = m[1];
        parent.append(strong);
      } else if (m[2] !== undefined) {
        const code = document.createElement("code");
        code.textContent = m[2];
        parent.append(code);
      } else if (m[3] !== undefined) {
        const a = document.createElement("a");
        a.href = m[4];
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = m[3];
        parent.append(a);
      } else {
        parent.append(document.createTextNode(m[5])); // relative link: label only
      }
      last = m.index + m[0].length;
    }
    if (last < text.length) parent.append(document.createTextNode(text.slice(last)));
  }
  function renderGuide(body) {
    const lines = guideText.split("\n");
    let paragraph = [];
    let list = null;
    const flushParagraph = () => {
      if (!paragraph.length) return;
      const p = document.createElement("p");
      appendInline(p, paragraph.join(" "));
      body.append(p);
      paragraph = [];
    };
    const flushList = () => { list = null; };
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) { flushParagraph(); flushList(); continue; }
      if (line.startsWith("<!--")) continue; // HTML comment marker, not content
      if (line.startsWith("### ")) {
        flushParagraph(); flushList();
        const h = document.createElement("h4");
        h.className = "arj-guide-h";
        appendInline(h, line.slice(4));
        body.append(h);
        continue;
      }
      if (line.startsWith("## ")) {
        flushParagraph(); flushList();
        const h = document.createElement("h3");
        h.className = "arj-guide-h";
        appendInline(h, line.slice(3));
        body.append(h);
        continue;
      }
      if (line.startsWith("# ")) {
        flushParagraph(); flushList();
        const h = document.createElement("h2");
        h.className = "arj-guide-title";
        appendInline(h, line.slice(2));
        body.append(h);
        continue;
      }
      const bullet = line.match(/^[-*] (.*)$/);
      const numbered = line.match(/^\d+\. (.*)$/);
      if (bullet || numbered) {
        flushParagraph();
        const tag = bullet ? "ul" : "ol";
        if (!list || list.tagName.toLowerCase() !== tag) {
          list = document.createElement(tag);
          list.className = "arj-guide-list";
          body.append(list);
        }
        const item = document.createElement("li");
        appendInline(item, (bullet || numbered)[1]);
        list.append(item);
        continue;
      }
      if (list && list.lastElementChild) {
        // Wrapped continuation of the previous list item.
        list.lastElementChild.append(document.createTextNode(" "));
        appendInline(list.lastElementChild, line);
        continue;
      }
      paragraph.push(line);
    }
    flushParagraph();
  }

  function open(){
    if(backdrop||closing)return;
    lastFocus=document.activeElement;
    backdrop=document.createElement('div');backdrop.className='arj-guide-backdrop';
    const panel=document.createElement('section');panel.className='arj-guide-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Complete user guide');
    const head=document.createElement('div');head.className='arj-guide-head';
    const back=document.createElement('button');back.type='button';back.textContent='\u2190 Back';back.addEventListener('click',()=>close(false));
    const title=document.createElement('strong');title.textContent='Complete Guide';
    const closeButton=document.createElement('button');closeButton.type='button';closeButton.textContent='Close \u2715';closeButton.addEventListener('click',()=>close(false));
    head.append(back,title,closeButton);
    const body=document.createElement('div');body.className='arj-guide-body';
    body.tabIndex=0;body.setAttribute('role','region');
    body.setAttribute('aria-label','User guide text. Scroll with arrow keys, Page Up, and Page Down.');
    renderGuide(body);
    panel.append(head,body);backdrop.append(panel);
    backdrop.addEventListener('click',event=>{if(event.target===backdrop)close(false);});
    document.body.append(backdrop);
    document.body.classList.add('arj-guide-open');
    document.addEventListener('keydown',onKey,true);
    window.addEventListener('popstate',onPop);
    try{
      // Opening from the menu hands over the menu's history entry:
      // replacing it keeps Back pointed at the page before the menu
      // instead of racing a history.back() against this push.
      if(history.state&&history.state.pixelforgeMenu){history.replaceState({pixelforgeGuide:true},'','#guide');}
      else{history.pushState({pixelforgeGuide:true},'','#guide');}
      pushedState=true;
    }catch{pushedState=false;}
    closeButton.focus();
  }
  button.addEventListener('click',open);
  document.body.append(button);
})();
