import test from "node:test";
import assert from "node:assert/strict";
import { listProfiles, getProfile } from "../src/engine/catalog.js";
import { selectProfile } from "../src/engine/profile-selector.js";
import { handleHybridSelection } from "../src/routes/profiles.js";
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

test("hybrid mode recommends a compatible profile and lists alternatives", () => {
  const result = handleHybridSelection({
    deviceClass: "phone",
    screenWidth: 1080,
    screenHeight: 2400,
    touch: true
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.mode, "hybrid");
  assert.equal(result.body.selection, "recommended");
  assert.equal(result.body.selectedProfile.deviceClass, "phone");
  assert.ok(result.body.availableProfiles.length >= 2);
  assert.ok(result.body.availableProfiles.some((profile) => profile.id === "compact-phone"));
});

test("hybrid mode accepts a user-selected compatible alternative", () => {
  const result = handleHybridSelection({
    deviceClass: "phone",
    profileId: "compact-phone"
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.selection, "user-selected");
  assert.equal(result.body.selectedProfile.id, "compact-phone");
});

test("hybrid mode rejects a profile from another device class", () => {
  const result = handleHybridSelection({
    deviceClass: "phone",
    profileId: "windows-desktop"
  });
  assert.equal(result.status, 400);
  assert.match(result.body.error, /not compatible/);
});

test("render config respects profile resolution limits", () => {
  const result = resolveRenderConfig(
    { width: 3840, height: 2160, scale: 1, quality: "balanced", targetFps: 60, adaptive: true },
    getProfile("android-phone")
  );
  assert.equal(result.width, 2400);
  assert.equal(result.height, 1080);
});
