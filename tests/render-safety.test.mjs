import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "index.html"), "utf8");

test("link cards are not built by interpolating fields into innerHTML", () => {
  assert.doesNotMatch(
    html,
    /data-id="\$\{l\.id\}"/,
    "render() still writes data-id=\"${l.id}\" into innerHTML. A crafted id broke out of that attribute and ran onerror. Build cards with DOM nodes and textContent/dataset instead."
  );
  assert.doesNotMatch(
    html,
    /listEl\.innerHTML\s*=\s*list\.map/,
    "render() still assigns listEl.innerHTML from a template of link fields. Use document.createElement and textContent so titles and URLs cannot become markup."
  );
  assert.match(
    html,
    /title\.textContent\s*=\s*l\.title/,
    "link titles must be assigned with textContent, not HTML interpolation."
  );
  assert.match(
    html,
    /url\.textContent\s*=\s*l\.url/,
    "link URLs must be assigned with textContent, not HTML interpolation."
  );
});

test("opening a link re-checks the URL and uses noopener", () => {
  assert.match(
    html,
    /normalizeUrl\(\s*l\.url\s*\)/,
    "card click must run normalizeUrl(l.url) again so a javascript: URL cannot be opened even if it reached memory."
  );
  assert.match(
    html,
    /window\.open\(\s*safeUrl\s*,\s*"_blank"\s*,\s*"noopener,noreferrer"\s*\)/,
    "window.open must use the sanitized URL and noopener,noreferrer. The old window.open(item.url, \"_blank\") opened javascript:alert(1) from storage."
  );
  assert.doesNotMatch(
    html,
    /window\.open\(\s*item\.url\s*,\s*"_blank"\s*\)/,
    "window.open(item.url, \"_blank\") is the original click handler that opened javascript: URLs from localStorage."
  );
});
