import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("package.json exposes npm test for the gardening checks", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assert.equal(
    pkg.scripts && pkg.scripts.test,
    "node --test tests/*.test.mjs",
    "package.json must keep scripts.test = \"node --test tests/*.test.mjs\" so every gardening check runs together."
  );
});

test("GitHub Actions runs npm test on push and pull request", () => {
  const workflowPath = join(root, ".github/workflows/test.yml");
  assert.equal(
    existsSync(workflowPath),
    true,
    "Missing .github/workflows/test.yml. The original repo had no test workflow, so sanitizer, renderer, and service-worker checks never ran on GitHub."
  );
  const workflow = readFileSync(workflowPath, "utf8");
  assert.match(workflow, /pull_request:/, "test.yml must run on pull_request so a regression cannot merge unnoticed.");
  assert.match(workflow, /push:/, "test.yml must run on push.");
  assert.match(
    workflow,
    /npm test/,
    "test.yml must run npm test. Without that step the gardening checks stay local-only."
  );
});
