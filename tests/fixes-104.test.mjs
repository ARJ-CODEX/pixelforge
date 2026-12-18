import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Module from "node:module";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const APP_URL = pathToFileURL(path.join(root, "index.html")).href;

/* Same fake-Electron harness as linux.test.mjs: real main.js wiring runs. */
function loadMain({ saveDialogResult, messageBoxResponse } = {}) {
  process.env.PIXELFORGE_CLOSE_TIMEOUT_MS = "30";
  const handlers = { on: {}, handle: {}, appOn: {} };
  const state = { quit: 0, destroyed: 0, windows: [], saveDialogCalls: [], messageBoxCalls: [], messageBoxResponse };
  class FakeWindow {
    constructor(opts) {
      this.opts = opts;
      this.listeners = {};
      this.mainFrame = { url: APP_URL };
      this.webContents = {
        mainFrame: this.mainFrame,
        setWindowOpenHandler: (fn) => { this.windowOpenHandler = fn; },
        on: (ev, fn) => { this.listeners["wc:" + ev] = fn; },
        executeJavaScript: (code) => {
          this.lastJs = code;
          return this.jsHang ? new Promise(() => {}) : Promise.resolve(this.jsResult);
        },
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
      showMessageBox: async (win, opts) => {
        state.messageBoxCalls.push(opts);
        return { response: state.messageBoxResponse ?? 0 };
      },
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
const trustedEvent = (win) => ({ sender: win.webContents, senderFrame: win.mainFrame });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("B2: only the exact app URL may navigate, frames included", async () => {
  const { win } = await boot();
  const nav = win.listeners["wc:will-navigate"];
  for (const url of ["file:///etc/passwd", "file://" + path.join(root, "guide.js"),
    "https://evil.example/", APP_URL + ".evil"]) {
    let prevented = false;
    nav({ preventDefault: () => { prevented = true; } }, url);
    assert.equal(prevented, true, url + " blocked");
  }
  let prevented = false;
  nav({ preventDefault: () => { prevented = true; } }, APP_URL);
  assert.equal(prevented, false, "app page itself allowed");
  const frameNav = win.listeners["wc:will-frame-navigate"];
  prevented = false;
  frameNav({ preventDefault: () => { prevented = true; } }, "file:///tmp/evil.html");
  assert.equal(prevented, true, "frame navigation blocked");
});

test("B1: will-prevent-unload only yields after confirmed exit", async () => {
  const { win, handlers } = await boot();
  const handler = win.listeners["wc:will-prevent-unload"];
  let prevented = false;
  handler({ preventDefault: () => { prevented = true; } });
  assert.equal(prevented, false, "unconfirmed unload veto stands");
  handlers.on["arj:exit"](trustedEvent(win));
  prevented = false;
  handler({ preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true, "confirmed exit is allowed through");
});

test("R1: hung renderer falls back to native Stay/Exit prompt", async () => {
  const { win, state } = await boot({ messageBoxResponse: 0 });
  win.jsHang = true;
  win.listeners.close({ preventDefault: () => {} });
  await sleep(120);
  assert.equal(state.messageBoxCalls.length, 1, "native prompt shown after timeout");
  assert.equal(state.destroyed, 0, "Stay keeps the window");
  state.messageBoxResponse = 1;
  win.listeners.close({ preventDefault: () => {} });
  await sleep(120);
  assert.equal(state.messageBoxCalls.length, 2, "closing asks again after Stay");
  assert.equal(state.destroyed, 1, "Exit destroys the hung window");
});

test("B3+B7: save is atomic, keeps unicode name, leaves no temp file", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pixelforge-104-"));
  const target = path.join(dir, "backup.json");
  fs.writeFileSync(target, "OLD-BACKUP");
  const { win, state, handlers } = await boot({
    saveDialogResult: { canceled: false, filePath: target },
  });
  const res = await handlers.handle["arj:save-file"](trustedEvent(win),
    { name: "اسپرایت-قلعه.png", data: new Uint8Array([1, 2, 3, 4]) });
  assert.equal(res.ok, true);
  assert.deepEqual([...fs.readFileSync(target)], [1, 2, 3, 4], "target replaced whole");
  assert.equal(path.basename(state.saveDialogCalls[0].defaultPath), "اسپرایت-قلعه.png",
    "unicode name preserved");
  assert.deepEqual(fs.readdirSync(dir), ["backup.json"], "no temp file left behind");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("B4: parsed header dimensions over 65535 are reported, not hidden", async () => {
  const coreSrc = read("core.js");
  const sandbox = {};
  new Function("module", "exports", coreSrc)(sandbox, sandbox.exports = {});
  const Core = sandbox.exports;
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  png.set([...Buffer.from("IHDR")], 12);
  const view = new DataView(png.buffer);
  view.setUint32(16, 70000);
  view.setUint32(20, 70000);
  assert.deepEqual(Core.parseImageDimensions(png),
    { width: 70000, height: 70000, format: "png" },
    "caller can now reject before decode");
  const zero = new Uint8Array(png);
  new DataView(zero.buffer).setUint32(16, 0);
  assert.equal(Core.parseImageDimensions(zero), null, "zero dimension still invalid");
});

test("B1/B5/B6 renderer wiring: exiting flag, clean guide, dialog contract", () => {
  const app = read("app.js"), guide = read("guide.js"), css = read("style.css");
  assert.match(app, /window\.__arjExiting = true/);
  assert.match(app, /if \(window\.__arjExiting\) return;/);
  assert.doesNotMatch(app, /backdrop-filter/, "no backdrop blur anywhere in app.js");
  assert.match(app, /arj-exit-backdrop/);
  assert.match(app, /aria-describedby", "arj-exit-body"/);
  assert.match(app, /arj-exit-open/);
  assert.match(app, /querySelector\("\.arj-exit-backdrop"\)\) return;/, "shortcuts gated");
  assert.match(app, /addEventListener\("drop"/, "drop navigation blocked");
  assert.match(guide, /appendInline/);
  assert.match(guide, /startsWith\("<!--"\)/, "HTML comments skipped");
  assert.match(guide, /startsWith\("### "\)/, "h3 headings rendered");
  assert.match(css, /\.arj-exit-panel \{ animation:/);
  assert.match(css, /body\.arj-exit-open \{ overflow: hidden; \}/);
});
