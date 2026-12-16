/* Complete in-app user guide by A.R.J. Text mirrors GUIDE.md. */
(() => {
  const guideText = "# PixelForge User Guide\n\nPixelForge is a pixel-art editor by A.R.J, published under the FORGE brand.\nIt runs entirely in your browser. There is no account and no server upload:\nyour artwork is stored on your own device.\n\n## Getting started\n\n1. Open PixelForge. A 16x16 canvas is ready, or your last autosaved artwork\n   is restored.\n2. Pick a canvas size (16, 32, or 64) under the canvas.\n3. Pick a color from the palette, the recent colors, the color well, or type\n   an exact hex value such as #FF004D.\n4. Draw with mouse, touch, or stylus. Export a PNG when you are done.\n\n## Tools\n\n- Pencil (B): draw one pixel at a time. Fast strokes stay gap-free.\n- Eraser (E): return pixels to transparent. Right-click also erases with any\n  tool selected.\n- Flood fill (F): fill a connected area with the current color.\n- Color picker (I): copy a color from the canvas. Alt-click picks with any\n  tool selected. Picking a transparent cell keeps your current color.\n- Line (L), Rectangle (R), Ellipse (O): drag to preview the shape, release\n  to commit it. One undo step covers the whole shape.\n- Mirror left-right (M) and Mirror top-bottom (Shift+M): every stroke is\n  reflected across the canvas center, which suits faces, ships, and tiles.\n  Both mirrors can be on at once for four-way symmetry.\n- Grid (G): show or hide the pixel grid. Major lines mark every 8 cells.\n- Clear: empties the canvas after confirmation. Undo restores it.\n\n## Transform\n\nFlip left-right, Flip top-bottom, and Rotate 90 degrees act on the whole\ncanvas and are undoable.\n\n## Canvas size, zoom, and resizing\n\n- Sizes are 16x16, 32x32, and 64x64.\n- Growing the canvas pads with transparency and keeps your artwork in the\n  top-left. Shrinking crops from the bottom and right; if painted pixels\n  would be cropped, PixelForge asks first and reports how many. Every resize\n  can be undone.\n- Zoom in, zoom out, and Fit change only the view, never the artwork. A\n  zoomed canvas scrolls inside its frame.\n\n## Colors\n\n- The palette holds 16 colors. The color well opens your system color\n  picker. The hex field accepts values with or without the leading #.\n- Recent colors remember the last 8 colors you used and survive reloads.\n\n## Import\n\n- Image: import a PNG, JPEG, WebP, GIF, or BMP (up to 10 MB). The center\n  square of the image is sampled onto the current canvas size; mostly\n  transparent pixels stay transparent. Import replaces the canvas and is\n  undoable, so resize first if you want a larger target.\n- Project: import a PixelForge project JSON file (up to 2 MB). Invalid\n  files are rejected without touching your artwork.\n\n## Export and backup\n\n- Export PNG at x1, x8, x16, or x32. Transparency is preserved.\n- Save project JSON stores the exact pixels for later re-import. Keep a\n  project file as your backup before clearing browser data.\n- The share button in the header exports a branded artwork card PNG.\n\n## Undo and redo\n\nUndo (Ctrl+Z) and redo (Ctrl+Y or Ctrl+Shift+Z) cover strokes, shapes,\nfills, transforms, imports, clears, and resizes. History holds up to 60\nsteps (30 on a 64x64 canvas to bound memory). A stroke that changes nothing\ndoes not consume a history step.\n\n## Keyboard drawing\n\nFocus the canvas, move the gold cursor with the arrow keys, and press Space\nor Enter to apply the tool. For line, rectangle, and ellipse, press Space\nonce to set the start, move, and press Space again to finish. Escape\ncancels a pending shape. Shortcuts: B pencil, E eraser, F fill, I picker,\nL line, R rectangle, O ellipse, M mirror, G grid.\n\n## Navigation\n\nThe menu button opens the PixelForge menu with links to Tools, Canvas,\nColors, and Import and Export. Back, Close, the backdrop, Escape, and the\nbrowser or Android Back button all close it. This guide behaves the same\nway. Focus stays inside open panels and returns to where you were.\n\n## Saving, offline use, and data safety\n\n- Artwork and recent colors autosave to browser storage on your device\n  after every change. Earlier saved artwork is validated and repaired, not\n  discarded.\n- If storage is full or unavailable, PixelForge warns you and asks before\n  you leave with unsaved work. Export a PNG or project JSON immediately.\n- After the first successful load over HTTPS or localhost, PixelForge can\n  be installed and works offline.\n- Clearing browser or app data deletes the autosave. Export backups of\n  important artwork first.\n\n## Troubleshooting\n\n- Drawing stopped mid-stroke: release the pointer and start a new stroke.\n  A second finger or palm touch is ignored on purpose.\n- The canvas looks small: press Fit, or zoom in and scroll inside the frame.\n- A color will not apply: check the hex field shows a value such as\n  #FF004D; invalid values are flagged and your previous color is kept.\n- An import was rejected: check the file type and size limits above.\n- The app looks stale after an update: reload once so the new offline\n  version can take over.\n\n## License\n\nPixelForge is a FORGE application owned by A.R.J. Proprietary A.R.J\nLicense. All rights reserved. See LICENSE.\n\nA.R.J\n";
  const style = document.createElement('style');
  style.textContent = `.arj-guide-button{position:fixed;right:16px;bottom:max(16px,env(safe-area-inset-bottom));z-index:9998;min-height:44px;padding:0 18px;border:1px solid #d4af37;border-radius:4px;background:#08080b;color:#f2c94c;font:700 15px system-ui;box-shadow:6px 6px 0 #e4002b;cursor:pointer;transition:transform .18s steps(3,end),background .18s ease}.arj-guide-button:hover{transform:translate(-2px,-2px);background:#160006}.arj-guide-backdrop{position:fixed;inset:0;z-index:9999;background:#000c;display:grid;place-items:center;padding:16px}.arj-guide-panel{width:min(760px,100%);max-height:min(88dvh,900px);overflow:auto;background:#0b0b10;color:#f5f0df;border:1px solid #d4af37;border-radius:6px;padding:20px;box-shadow:10px 10px 0 #e4002b66;animation:arjGuideIn .18s steps(4,end)}@keyframes arjGuideIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}.arj-guide-head{display:flex;gap:12px;align-items:center;justify-content:space-between;position:sticky;top:-20px;background:#0b0b10;padding:14px 0}.arj-guide-head button{min-height:44px;padding:0 16px;border-radius:4px;border:1px solid #d4af37;background:#160006;color:#f2c94c;font-weight:700;cursor:pointer}.arj-guide-head button:focus-visible,.arj-guide-button:focus-visible{outline:3px solid #ffd75e;outline-offset:3px}.arj-guide-body{white-space:pre-wrap;line-height:1.65;font:16px system-ui}@media(prefers-reduced-motion:reduce){.arj-guide-button,.arj-guide-panel{transition:none;animation:none}}`;
  document.head.append(style);
  const button=document.createElement('button');button.className='arj-guide-button';button.type='button';button.textContent='Guide';button.setAttribute('aria-label','Open complete user guide');
  let backdrop=null,lastFocus=null,pushedState=false;
  function close(fromHistory){
    if(!backdrop)return;
    backdrop.remove();backdrop=null;
    document.removeEventListener('keydown',onKey,true);
    window.removeEventListener('popstate',onPop);
    if(pushedState&&!fromHistory)history.back();
    pushedState=false;
    if(lastFocus&&lastFocus.focus)lastFocus.focus({preventScroll:true});
  }
  function onPop(){close(true);}
  function onKey(event){
    if(event.key==='Escape'){event.preventDefault();close(false);return;}
    if(event.key!=='Tab'||!backdrop)return;
    const items=[...backdrop.querySelectorAll('button')];
    if(!items.length)return;
    const first=items[0],last=items[items.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
  function open(){
    if(backdrop)return;
    lastFocus=document.activeElement;
    backdrop=document.createElement('div');backdrop.className='arj-guide-backdrop';
    const panel=document.createElement('section');panel.className='arj-guide-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Complete user guide');
    const head=document.createElement('div');head.className='arj-guide-head';
    const back=document.createElement('button');back.type='button';back.textContent='\u2190 Back';back.addEventListener('click',()=>close(false));
    const title=document.createElement('strong');title.textContent='Complete Guide';
    const closeButton=document.createElement('button');closeButton.type='button';closeButton.textContent='Close \u2715';closeButton.addEventListener('click',()=>close(false));
    head.append(back,title,closeButton);
    const body=document.createElement('div');body.className='arj-guide-body';body.textContent=guideText;
    panel.append(head,body);backdrop.append(panel);
    backdrop.addEventListener('click',event=>{if(event.target===backdrop)close(false);});
    document.body.append(backdrop);
    document.addEventListener('keydown',onKey,true);
    window.addEventListener('popstate',onPop);
    try{history.pushState({pixelforgeGuide:true},'','#guide');pushedState=true;}catch{pushedState=false;}
    closeButton.focus();
  }
  button.addEventListener('click',open);
  document.body.append(button);
})();
