import test from "node:test";
import assert from "node:assert/strict";
import { listProfiles, getProfile } from "../src/engine/catalog.js";
import { selectProfile } from "../src/engine/profile-selector.js";
import { resolveRenderConfig } from "../src/engine/render-config.js";

test("catalog contains a broad set of device profiles", () => {
  assert.ok(listProfiles().length >= 20);
  assert.ok(getProfile("webos-tv"));
  assert.ok(getProfile("steam-deck"));
});

test("manual profile selection returns the requested profile", () => {
  const result = selectProfile({ profileId: "android-phone" });
  assert.equal(result.profile.id, "android-phone");
  assert.equal(result.selection, "manual");
});

test("render config respects profile resolution limits", () => {
  const result = resolveRenderConfig(
    { width: 3840, height: 2160, scale: 1, quality: "balanced", targetFps: 60, adaptive: true },
    getProfile("android-phone")
  );
  assert.equal(result.width, 2400);
  assert.equal(result.height, 1080);
});
