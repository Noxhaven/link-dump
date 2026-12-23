import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sw = readFileSync(join(root, "sw.js"), "utf8");

test("service worker does not use cache-first for every request", () => {
  assert.equal(
    /caches\.match\(\s*e\.request\s*\)\.then\(\s*cached\s*=>\s*cached\s*\|\|\s*fetch\(\s*e\.request\s*\)\s*\)/.test(sw),
    false,
    "sw.js still uses cache-first `cached || fetch(e.request)` for every request. Installed PWAs will keep serving the first cached index.html and never see GitHub Pages deploys. Use network-first for navigations: try fetch(e.request), then fall back to the cache."
  );
});

test("navigations are network-first so deploys reach installed PWAs", () => {
  assert.match(
    sw,
    /mode\s*===\s*["']navigate["']/,
    "sw.js must treat navigate requests separately. Add `request.mode === \"navigate\"` and fetch those from the network first."
  );
  assert.match(
    sw,
    /fetch\(\s*e\.request\s*\)\.then/,
    "sw.js must fetch navigations from the network first so a new index.html can replace the cached copy."
  );
  assert.match(
    sw,
    /\.catch\(/,
    "sw.js must fall back to the cache when a navigation fetch fails, so the PWA still opens offline."
  );
});

test("service worker activates immediately and drops old caches", () => {
  assert.match(sw, /skipWaiting\(/, "sw.js must call skipWaiting() so a new worker can replace the cache-first v1 worker.");
  assert.match(sw, /clients\.claim\(/, "sw.js must call clients.claim() so the updated worker controls open pages.");
  assert.match(sw, /caches\.delete/, "sw.js must delete old cache names on activate.");
  assert.doesNotMatch(
    sw,
    /link-dump-v1/,
    "CACHE is still link-dump-v1. Bump the cache name when the fetch strategy or shell assets change so activate deletes the stale cache."
  );
});

test("every precached asset exists on disk", () => {
  const match = sw.match(/const ASSETS = \[([^\]]+)\]/);
  assert.ok(match, "sw.js must declare const ASSETS = [...]");
  const assets = [...match[1].matchAll(/["'](\.\/[^"']+)["']/g)].map(m => m[1]);
  assert.ok(assets.length > 0, "ASSETS must list the app shell files");
  for (const asset of assets) {
    const path = join(root, asset.replace(/^\.\//, ""));
    assert.equal(existsSync(path), true, `SW ASSETS lists ${asset} but that file is missing`);
  }
});
