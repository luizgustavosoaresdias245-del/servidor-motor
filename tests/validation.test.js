import test from "node:test";
import assert from "node:assert/strict";
import { validateRenderConfig, validateProfileRequest } from "../src/security/validation.js";

test("accepts a valid render configuration", () => {
  const result = validateRenderConfig({ width: 1920, height: 1080, quality: "high", targetFps: 60 });
  assert.equal(result.ok, true);
  assert.equal(result.config.width, 1920);
});

test("rejects out-of-range render dimensions", () => {
  const result = validateRenderConfig({ width: 99999, height: 1080 });
  assert.equal(result.ok, false);
});

test("requires a profile identifier", () => {
  assert.equal(validateProfileRequest({}).ok, false);
  assert.equal(validateProfileRequest({ profileId: "steam-deck" }).ok, true);
});
