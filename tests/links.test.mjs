import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const {
  normalizeUrl,
  parseStoredLinks,
  parseImportPayload,
  sanitizeLink
} = require(join(root, "links.js"));

const XSS_ID = '"><img src=x id=impxss onerror="window.__ix=1">';

test("normalizeUrl keeps http(s) and rejects javascript: and data:", () => {
  assert.equal(normalizeUrl("https://example.com"), "https://example.com/");
  assert.equal(normalizeUrl("example.com"), "https://example.com/");
  assert.equal(normalizeUrl("javascript:alert(1)"), "");
  assert.equal(normalizeUrl("data:text/html,hi"), "");
  assert.equal(normalizeUrl(123), "");
});

test("parseStoredLinks drops javascript: URLs that load() used to keep", () => {
  const stored = JSON.stringify([
    { id: "abc123", url: "javascript:alert(1)", title: "x", created: Date.now() },
    { id: "ok1", url: "https://example.com", title: "Example", created: 1 }
  ]);
  const links = parseStoredLinks(stored);
  assert.equal(links.length, 1);
  assert.equal(links[0].url, "https://example.com/");
  assert.equal(links.some(l => String(l.url).startsWith("javascript:")), false);
});

test("parseStoredLinks rewrites ids that break out of data-id attributes", () => {
  const stored = JSON.stringify([
    { id: XSS_ID, url: "https://example.com", title: "ok", created: 1 }
  ]);
  const links = parseStoredLinks(stored);
  assert.equal(links.length, 1);
  assert.match(links[0].id, /^[A-Za-z0-9_-]{1,64}$/);
  assert.equal(links[0].id.includes("<"), false);
  assert.equal(links[0].id.includes('"'), false);
});

test("parseImportPayload sanitizes the malicious export that executed onerror", () => {
  const links = parseImportPayload({
    links: [{ id: XSS_ID, url: "https://example.com", title: "ok" }]
  });
  assert.equal(links.length, 1);
  assert.match(links[0].id, /^[A-Za-z0-9_-]{1,64}$/);
});

test("parseImportPayload skips a non-string url instead of throwing", () => {
  const links = parseImportPayload({
    links: [
      { url: 123, title: "bad" },
      { url: "https://example.com", title: "good", id: "good1", created: 2 }
    ]
  });
  assert.equal(links.length, 1);
  assert.equal(links[0].url, "https://example.com/");
});

test("sanitizeLink rejects records with no usable URL", () => {
  assert.equal(sanitizeLink(null), null);
  assert.equal(sanitizeLink({ url: "javascript:alert(1)" }), null);
});

test("index.html load and import go through the sanitizers", () => {
  const html = readFileSync(join(root, "index.html"), "utf8");
  assert.match(
    html,
    /parseStoredLinks\(/,
    "load() must use parseStoredLinks so localStorage cannot reintroduce javascript: URLs or HTML ids."
  );
  assert.match(
    html,
    /parseImportPayload\(/,
    "importLinks must use parseImportPayload so a JSON file cannot store an unsanitized id or URL."
  );
  assert.doesNotMatch(
    html,
    /JSON\.parse\(localStorage\.getItem\(STORAGE_KEY\)/,
    "load() still JSON.parse()s localStorage directly. Parse through parseStoredLinks instead."
  );
  assert.doesNotMatch(
    html,
    /id:\s*item\.id\s*\|\|/,
    "import still copies item.id into the record. Use parseImportPayload so ids are sanitized."
  );
});
