import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "index.html"), "utf8");

const RESTATING_COMMENTS = [
  "/* Modal */",
  "<!-- Delete confirm -->",
  "// avoid exact duplicates",
  "// Events",
  "// Init"
];

test("comments that only restate the next line stay gone", () => {
  for (const comment of RESTATING_COMMENTS) {
    assert.equal(
      html.includes(comment),
      false,
      `index.html still has the restating comment ${JSON.stringify(comment)}. Delete comments that repeat the code; keep a comment only when it records a constraint the code cannot express.`
    );
  }
});

test("the empty-state copy lives in one renderer", () => {
  const matches = html.match(/No links yet\./g) || [];
  assert.equal(
    matches.length,
    1,
    "\"No links yet.\" is duplicated in index.html. Keep that copy in renderEmptyState() only, so the empty view cannot drift between markup and render()."
  );
  assert.match(
    html,
    /function renderEmptyState\(/,
    "empty-state DOM must be built by renderEmptyState()."
  );
  assert.doesNotMatch(
    html,
    /emptyEl\.innerHTML\s*=/,
    "emptyEl.innerHTML came back. Build the empty state with textContent so a filter string cannot become markup."
  );
});
