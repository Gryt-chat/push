import assert from "node:assert/strict";
import { it } from "node:test";

import { idleCutoff } from "./config.ts";

it("IDLE_DAYS=0 never prunes", () => {
  assert.equal(idleCutoff(1_000, 0), Number.MIN_SAFE_INTEGER);
  assert.equal(idleCutoff(1_000, 1), 1_000 - 86_400_000);
});
