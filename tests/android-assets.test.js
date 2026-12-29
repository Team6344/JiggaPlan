/* SPDX-License-Identifier: GPL-3.0-only */
import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync,readdirSync} from "node:fs";

// MainActivity intercepts every request to its bundled origin. Merely including
// a file in the APK is insufficient: it must be served by the Java allowlist.
test("Android allowlist serves every bundled UI asset and legal notice",()=>{
  const source=readFileSync(new URL("../android/src/org/team6344/jiggaplan/MainActivity.java",import.meta.url),"utf8");
  const declaration=source.match(/ASSETS\s*=\s*new HashSet<>\(Arrays\.asList\(([\s\S]*?)\)\)/);
  assert.ok(declaration,"Missing native asset allowlist");
  const allowed=[...declaration[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]).sort();
  const web=new URL("../web/",import.meta.url);
  const list=(dir,prefix="")=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?list(new URL(entry.name+"/",dir),prefix+entry.name+"/"):[prefix+entry.name]);
  assert.deepEqual(allowed,[...list(web),"license.txt","notice.txt"].sort());
});
