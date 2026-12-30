import { getProfile, listProfiles } from "./catalog.js";

export function selectProfile({ profileId, deviceClass } = {}) {
  if (profileId) {
    const exact = getProfile(profileId);
    return exact ? { profile: exact, selection: "manual" } : null;
  }
  if (deviceClass) {
    const match = listProfiles().find((item) => item.deviceClass === deviceClass && item.recommended);
    return match ? { profile: match, selection: "automatic-hint" } : null;
  }
  return null;
}
