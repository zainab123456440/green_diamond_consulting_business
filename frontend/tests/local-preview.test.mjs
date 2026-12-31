import assert from "node:assert/strict";
import test from "node:test";

import { isLocalPreviewEnabled } from "../lib/local-preview.mjs";

test("explicit flag enables local preview in development", () => {
  assert.equal(isLocalPreviewEnabled("development", "true"), true);
});

test("production always keeps authentication enabled", () => {
  assert.equal(isLocalPreviewEnabled("production", "true"), false);
});

test("preview remains disabled unless explicitly enabled", () => {
  assert.equal(isLocalPreviewEnabled("development", "false"), false);
  assert.equal(isLocalPreviewEnabled("development", undefined), false);
});
