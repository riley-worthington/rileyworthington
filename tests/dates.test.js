import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { datedLists } from "../scripts/stamp-lists.js";

test("list edit dates are up to date (if not, run: npm run dates)", () => {
  const saved = JSON.parse(readFileSync(new URL("../lists/edited.json", import.meta.url), "utf8"));
  assert.deepEqual(saved, datedLists());
});
