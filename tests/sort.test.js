import { test } from "node:test";
import assert from "node:assert/strict";
import { sortList } from "../scripts/sort-lists.js";

test('sorting ignores capitals and a leading "The", and drops blank lines', () => {
  assert.equal(
    sortList("Thee Sacred Souls\nsyd\nThe Internet\n\n100 Gecs\n21 Jump Street\r\nClairo"),
    "21 Jump Street\n100 Gecs\nClairo\nThe Internet\nsyd\nThee Sacred Souls\n",
  );
  assert.equal(sortList(""), "");
});
