import { randomInt } from "node:crypto";
import { getProfile, listProfiles } from "./catalog.js";

export function selectProfile({ profileId, deviceClass } = {}) {
  if (profileId) {
    const exact = getProfile(profileId);
    return exact ? { profile: exact, selection: "manual" } : null;
  }

  // Automatic mode picks a random preset only from the detected device class.
  // This keeps the default random without choosing an unrelated device family.
  const candidates = listProfiles().filter((item) =>
    !deviceClass || item.deviceClass === deviceClass
  );
  if (candidates.length === 0) return null;

  const profile = candidates[randomInt(candidates.length)];
  return {
    profile,
    selection: "automatic-random",
    availableProfiles: candidates.length
  };
}
