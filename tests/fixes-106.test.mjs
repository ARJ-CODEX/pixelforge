import test from "node:test"; import assert from "node:assert/strict";
import fs from "node:fs"; import {createRequire} from "node:module";
const Core=createRequire(import.meta.url)("../core.js");
test("C01 fail-closed decode gate",()=>{
 assert.equal(Core.imageImportDecision(null,"image/png").ok,false);
 assert.equal(Core.imageImportDecision({width:10,height:10,format:"png"},"image/jpeg").ok,false);
 assert.equal(Core.imageImportDecision({width:20000,height:10,format:"png"},"image/png").reason,"too-large");
 assert.equal(Core.imageImportDecision({width:8192,height:8192,format:"png"},"image/png").ok,false);
 const d=Core.imageImportDecision({width:4000,height:2000,format:"jpeg"},"image/jpeg");
 assert.deepEqual([d.ok,d.resizeWidth,d.resizeHeight],[true,256,128]);
 const bmp=new Uint8Array(26); bmp.set([0x42,0x4d]); bmp[14]=12; bmp[18]=0x40; bmp[20]=0x20;
 assert.deepEqual(Core.parseImageDimensions(bmp),{width:64,height:32,format:"bmp"});
 const app=fs.readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.ok(!app.includes("createImageBitmap(file)"),"no full-size fallback");
 assert.ok(app.includes("imageImportDecision"));
});
