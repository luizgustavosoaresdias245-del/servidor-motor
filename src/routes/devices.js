import { getProfile, listProfiles } from "../engine/catalog.js";

export function handleDevices(method, pathname) {
  if (method !== "GET") return null;
  if (pathname === "/api/devices") {
    return { status: 200, body: { profiles: listProfiles(), count: listProfiles().length } };
  }
  const match = pathname.match(/^\/api\/devices\/([a-z0-9-]+)$/i);
  if (match) {
    const profile = getProfile(match[1]);
    return profile
      ? { status: 200, body: profile }
      : { status: 404, body: { error: "Profile not found." } };
  }
  return null;
}
