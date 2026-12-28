"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "public", "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "public", "js", "app.js"), "utf8");
const worker = fs.readFileSync(path.join(root, "public", "sw.js"), "utf8");

test("public UI loads repository UMD engines and local assets only", () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(scripts.slice(0, 5), [
    "../src/lib/saltDatabase.js",
    "../src/lib/saltGuard.js",
    "../src/lib/doseScheduler.js",
    "../src/lib/taperEngine.js",
    "../src/lib/exportGenerators.js"
  ]);
  assert.ok(scripts.includes("./js/localState.js"));
  for (const ref of [...scripts, "./css/style.css", "./manifest.webmanifest"]) {
    assert.ok(fs.existsSync(path.resolve(root, "public", ref)), `missing local asset: ${ref}`);
  }
  assert.doesNotMatch(html, /<script[^>]+src="https?:\/\//i);
});

test("offline UI provides local persistence, backup, and PWA cache for every engine", () => {
  assert.match(app, /AushadhiLocalState/);
  assert.match(app, /localStorage\.setItem/);
  assert.match(app, /localStorage\.getItem/);
  assert.match(app, /offline cache installation failed/);
  assert.match(html, /Import JSON backup/);
  for (const name of ["saltDatabase.js", "saltGuard.js", "doseScheduler.js", "taperEngine.js", "exportGenerators.js"]) {
    assert.ok(worker.includes(`../src/lib/${name}`), `service worker does not precache ${name}`);
  }
  assert.ok(worker.includes("./js/localState.js"), "service worker does not precache validated local storage adapter");
  assert.match(app, /serviceWorker/);
  assert.match(html, /not medical advice/i);
  assert.match(html, /chart-preview/);
});
