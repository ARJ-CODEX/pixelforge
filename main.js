'use strict';
/* PixelForge Linux desktop shell by A.R.J. Renderer has no Node access. */
const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const APP_PATH = path.join(__dirname, 'index.html');
const APP_URL = pathToFileURL(APP_PATH).href;
const CLOSE_HOOK_TIMEOUT_MS = (() => {
  const n = Number(process.env.PIXELFORGE_CLOSE_TIMEOUT_MS);
  return Number.isFinite(n) && n >= 10 && n <= 60000 ? n : 5000;
})();

let win = null;
let confirmedExit = false;
let closePromptInFlight = false;
const MAX_SAVE_BYTES = 64 * 1024 * 1024;

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) app.quit();
else app.on('second-instance', () => {
  if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.focus(); }
});

/* The app page itself, ignoring hash/search: the menu and guide push
   #menu/#guide history states, which must not break trust (N1).
   Protocol, host, and pathname still have to match exactly. */
const APP_URL_PARTS = new URL(APP_URL);
function isAppUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === APP_URL_PARTS.protocol &&
      u.host === APP_URL_PARTS.host &&
      u.pathname === APP_URL_PARTS.pathname;
  } catch { return false; }
}

/* Only the app's own main frame may use privileged IPC. */
function isTrustedSender(event) {
  if (!win || event.sender !== win.webContents) return false;
  const frame = event.senderFrame;
  if (!frame || frame !== win.webContents.mainFrame) return false;
  return isAppUrl(frame.url);
}

ipcMain.on('arj:exit', (event) => {
  if (!isTrustedSender(event)) return;
  confirmedExit = true;
  closePromptInFlight = false;
  /* destroy() bypasses the renderer beforeunload veto: the user already
     confirmed Exit in the Stay/Exit dialog (B1). */
  if (win && !win.isDestroyed()) win.destroy();
  else app.quit();
});

ipcMain.on('arj:stay', (event) => {
  if (!isTrustedSender(event)) return;
  closePromptInFlight = false;
});

/* Real native save dialog for PNG / project JSON / preserved-data exports. */
let saveQueue = Promise.resolve();
ipcMain.handle('arj:save-file', (event, payload) => {
  const run = saveQueue.then(() => handleSaveFile(event, payload));
  saveQueue = run.catch(() => {});
  return run;
});
async function handleSaveFile(event, payload) {
  if (!isTrustedSender(event)) return { ok: false, error: 'untrusted sender' };
  const rawName = payload && typeof payload.name === 'string' ? payload.name : '';
  const name = path.basename(rawName).replace(/[^\p{L}\p{N}._\- ]+/gu, '_').slice(0, 120);
  const data = payload && payload.data;
  const bytes = data instanceof Uint8Array ? data
    : (data && data.type === 'Buffer' && Array.isArray(data.data) ? Uint8Array.from(data.data) : null);
  if (!name || name === '.' || name === '..' || !bytes) return { ok: false, error: 'invalid file' };
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_SAVE_BYTES) {
    return { ok: false, error: 'file size out of range' };
  }
  const ext = path.extname(name).slice(1).toLowerCase();
  const filters = ext === 'png' ? [{ name: 'PNG image', extensions: ['png'] }]
    : ext === 'json' ? [{ name: 'PixelForge project', extensions: ['json'] }]
    : ext === 'txt' ? [{ name: 'Text', extensions: ['txt'] }]
    : [{ name: 'All files', extensions: ['*'] }];
  const result = await dialog.showSaveDialog(win, {
    title: 'Save from PixelForge',
    defaultPath: path.join(app.getPath('downloads'), name),
    filters,
  });
  if (result.canceled || !result.filePath) return { ok: false, canceled: true };
  /* Atomic save (B3): write a temp file in the same directory, fsync,
     then rename over the target, so a crash mid-write can never truncate
     an existing backup. */
  const dir = path.dirname(result.filePath);
  const tmp = path.join(dir, '.pixelforge-' + process.pid + '-' +
    crypto.randomBytes(6).toString('hex') + '.tmp');
  try {
    const handle = await fs.promises.open(tmp, 'wx');
    try {
      await handle.writeFile(bytes);
      await handle.sync();
    } finally { await handle.close(); }
    await fs.promises.rename(tmp, result.filePath);
    try { const dh = await fs.promises.open(dir, 'r'); await dh.sync(); await dh.close(); } catch { /* dir fsync is best effort */ }
    return { ok: true, name: path.basename(result.filePath) };
  } catch {
    try { await fs.promises.unlink(tmp); } catch { /* already gone */ }
    return { ok: false, error: 'could not write file' };
  }
}

let nativeExitPromptOpen = false;
function showNativeExitPrompt() {
  if (nativeExitPromptOpen || confirmedExit) return;
  nativeExitPromptOpen = true;
  closePromptInFlight = true;
  dialog.showMessageBox(win && !win.isDestroyed() ? win : null, {
    type: 'question', buttons: ['Stay', 'Exit'], defaultId: 0, cancelId: 0,
    title: 'Exit PixelForge?', message: 'Exit PixelForge, or stay?',
  }).then(({ response }) => {
    nativeExitPromptOpen = false;
    closePromptInFlight = false;
    if (response === 1) {
      confirmedExit = true;
      if (win && !win.isDestroyed()) win.destroy(); else app.quit();
    }
  }).catch(() => { nativeExitPromptOpen = false; closePromptInFlight = false; });
}

function create() {
  if (!gotSingleInstanceLock) return;
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 760, minHeight: 560,
    title: 'PixelForge by A.R.J', backgroundColor: '#0a0a0c', autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon-512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
    },
  });
  win.removeMenu();
  win.webContents.session?.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  win.webContents.session?.setPermissionCheckHandler(() => false);
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) Promise.resolve(shell.openExternal(url)).catch(() => {});
    return { action: 'deny' };
  });
  /* Only the app's own page may ever load in this window (B2): a dropped
     or linked local HTML file must not replace the editor. */
  win.webContents.on('will-navigate', (e, url) => {
    if (!isAppUrl(url)) e.preventDefault();
  });
  win.webContents.on('will-frame-navigate', (e, url) => {
    const target = typeof url === 'string' ? url : (e && e.url);
    if (target && !isAppUrl(target)) e.preventDefault();
  });
  /* A crashed renderer can never answer the Stay/Exit prompt; clear the
     one-prompt guard so the next close click can retry (N2). */
  /* B1: if the renderer dies while the Stay/Exit prompt is open, ask
     natively instead of silently quitting on the next close click. */
  const onRendererGone = () => {
    if (!closePromptInFlight || confirmedExit) { closePromptInFlight = false; return; }
    showNativeExitPrompt();
  };
  win.webContents.on('render-process-gone', onRendererGone);
  win.webContents.on('crashed', onRendererGone);
  win.webContents.on('will-prevent-unload', (e) => {
    if (confirmedExit) e.preventDefault(); /* allow the confirmed exit (B1) */
  });
  /* Root close asks Stay/Exit in-app (Back law, Linux alike).
     The renderer exposes __arjRequestExit(): it shows the Stay/Exit dialog;
     choosing Exit calls ArjNative.exitApp() ('arj:exit' above), choosing
     Stay resolves false and the window stays open. If the hook is missing
     or throws, quit rather than trapping the user in an unclosable window. */
  win.on('close', (e) => {
    if (confirmedExit) return;
    e.preventDefault();
    if (closePromptInFlight) return; /* one prompt at a time */
    closePromptInFlight = true;
    /* Start the in-app prompt without awaiting the user's decision, but
       time out a hung renderer (R1) and fall back to a native prompt. */
    const hook = win.webContents.executeJavaScript(
      'typeof window.__arjRequestExit === "function" ? (window.__arjRequestExit(), true) : null'
    );
    let timer = null;
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve('timeout'), CLOSE_HOOK_TIMEOUT_MS);
      if (timer.unref) timer.unref();
    });
    Promise.race([hook, timeout]).then((result) => {
      clearTimeout(timer);
      if (result === null) { /* hook missing: never trap the user */
        confirmedExit = true; closePromptInFlight = false; app.quit();
      } else if (result === 'timeout') {
        showNativeExitPrompt();
      }
      /* result true: prompt is open; Exit arrives via arj:exit,
         Stay via arj:stay, either of which clears closePromptInFlight. */
    }).catch(() => { clearTimeout(timer); showNativeExitPrompt(); });
  });
  win.on('closed', () => { win = null; });
  win.loadFile(APP_PATH);
}

app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) create(); });
