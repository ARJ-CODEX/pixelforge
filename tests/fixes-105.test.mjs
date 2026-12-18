import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Module from "node:module";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_URL = pathToFileURL(path.join(root, "index.html")).href;

/* Same fake-Electron harness as fixes-104: real main.js wiring runs. */
function loadMain({ saveDialogResult } = {}) {
  process.env.PIXELFORGE_CLOSE_TIMEOUT_MS = "30";
  const handlers = { on: {}, handle: {}, appOn: {} };
  const state = { quit: 0, destroyed: 0, windows: [], saveDialogCalls: [], jsCalls: 0, messageBoxCalls: 0 };
  class FakeWindow {
    constructor(opts) {
      this.opts = opts;
      this.listeners = {};
      this.mainFrame = { url: APP_URL };
      this.webContents = {
        mainFrame: this.mainFrame,
        setWindowOpenHandler: (fn) => { this.windowOpenHandler = fn; },
        on: (ev, fn) => { this.listeners["wc:" + ev] = fn; },
        executeJavaScript: () => { state.jsCalls++; return Promise.resolve(this.jsResult); },
      };
      state.windows.push(this);
    }
    removeMenu() {}
    destroy() { state.destroyed++; }
    isDestroyed() { return state.destroyed > 0; }
    on(ev, fn) { this.listeners[ev] = fn; }
    loadFile() {}
    isMinimized() { return false; }
    restore() {}
    focus() {}
  }
  const electron = {
    app: {
      requestSingleInstanceLock: () => true,
      on: (ev, fn) => { handlers.appOn[ev] = fn; },
      whenReady: () => Promise.resolve(),
      quit: () => { state.quit++; },
      getPath: () => os.tmpdir(),
    },
    BrowserWindow: Object.assign(FakeWindow, { getAllWindows: () => state.windows }),
    dialog: {
      showSaveDialog: async (win, opts) => {
        state.saveDialogCalls.push(opts);
        return saveDialogResult || { canceled: true };
      },
      showMessageBox: async () => { state.messageBoxCalls++; return { response: 0 }; },
    },
    ipcMain: {
      on: (ch, fn) => { handlers.on[ch] = fn; },
      handle: (ch, fn) => { handlers.handle[ch] = fn; },
    },
    shell: { openExternal: () => {} },
  };
  const require = createRequire(import.meta.url);
  const mainPath = path.join(root, "main.js");
  delete require.cache[mainPath];
  const originalLoad = Module._load;
  Module._load = function (request, ...args) {
    if (request === "electron") return electron;
    return originalLoad.call(this, request, ...args);
  };
  try { require(mainPath); } finally { Module._load = originalLoad; }
  return { handlers, state };
}
async function boot(opts) {
  const ctx = loadMain(opts);
  await new Promise((r) => setImmediate(r));
  return { ...ctx, win: ctx.state.windows[0] };
}
const eventFrom = (win, url) => ({
  sender: win.webContents,
  senderFrame: Object.assign(win.mainFrame, { url }),
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("N1: app hashes (#menu/#guide) keep save/stay/exit IPC trusted", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pixelforge-105-"));
  const target = path.join(dir, "art.png");
  const { win, handlers, state } = await boot({
    saveDialogResult: { canceled: false, filePath: target },
  });
  for (const suffix of ["#menu", "#guide", "?v=1#guide"]) {
    const res = await handlers.handle["arj:save-file"](eventFrom(win, APP_URL + suffix),
      { name: "art.png", data: new Uint8Array([9]) });
    assert.equal(res.ok, true, "save trusted with " + suffix);
  }
  /* Stay with a hash must clear the one-prompt guard, else close locks. */
  win.jsResult = true;
  win.listeners.close({ preventDefault: () => {} });
  await sleep(10);
  assert.equal(state.jsCalls, 1, "first close opens prompt");
  handlers.on["arj:stay"](eventFrom(win, APP_URL + "#guide"));
  win.listeners.close({ preventDefault: () => {} });
  await sleep(10);
  assert.equal(state.jsCalls, 2, "close asks again after Stay with hash");
  /* Exit with a hash must destroy the window. */
  handlers.on["arj:exit"](eventFrom(win, APP_URL + "#menu"));
  assert.equal(state.destroyed, 1, "exit trusted with hash");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("N1: hash/search tolerance does not widen trust to other pages", async () => {
  const { win, handlers } = await boot();
  const evil = [
    "file:///etc/passwd#guide",
    "file://" + path.join(root, "guide.js") + "#guide",
    APP_URL + ".evil#guide",
    APP_URL.replace("index.html", "sub/index.html") + "#menu",
    "https://evil.example/index.html#guide",
    "not a url",
  ];
  for (const url of evil) {
    const res = await handlers.handle["arj:save-file"](eventFrom(win, url),
      { name: "art.png", data: new Uint8Array([9]) });
    assert.equal(res.ok, false, url + " rejected");
    assert.equal(res.error, "untrusted sender", url);
  }
  const nav = win.listeners["wc:will-navigate"];
  for (const [url, blocked] of [
    [APP_URL, false], [APP_URL + "#guide", false], [APP_URL + "#menu", false],
    ["file:///etc/passwd#guide", true], ["https://evil.example/#guide", true],
  ]) {
    let prevented = false;
    nav({ preventDefault: () => { prevented = true; } }, url);
    assert.equal(prevented, blocked, url);
  }
  const frameNav = win.listeners["wc:will-frame-navigate"];
  let prevented = false;
  frameNav({ preventDefault: () => { prevented = true; } }, APP_URL + "#guide");
  assert.equal(prevented, false, "frame hash navigation allowed");
  prevented = false;
  frameNav({ preventDefault: () => { prevented = true; } }, "file:///tmp/evil.html#guide");
  assert.equal(prevented, true, "frame evil navigation blocked");
});

test("N2/B1: renderer crash during prompt asks natively, then close can retry", async () => {
  const { win, state } = await boot();
  win.jsResult = true; /* prompt opens, decision pending */
  win.listeners.close({ preventDefault: () => {} });
  await sleep(10);
  win.listeners.close({ preventDefault: () => {} });
  await sleep(10);
  assert.equal(state.jsCalls, 1, "second close ignored while prompt in flight");
  const gone = win.listeners["wc:render-process-gone"];
  assert.equal(typeof gone, "function", "render-process-gone handler registered");
  gone({}, { reason: "crashed" });
  await sleep(10);
  assert.equal(state.messageBoxCalls, 1, "native Stay/Exit shown after crash, no silent quit");
  assert.equal(state.quit, 0, "app did not quit silently");
  win.listeners.close({ preventDefault: () => {} });
  await sleep(10);
  assert.equal(state.jsCalls, 2, "close retries after renderer crash");
});
