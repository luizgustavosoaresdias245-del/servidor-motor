import { selectProfile } from "../engine/profile-selector.js";
import { normalizeCapabilities } from "../engine/capability-detection.js";
import { validateProfileRequest } from "../security/validation.js";

export function handleProfileSelection(body) {
  const validation = validateProfileRequest(body);
  if (!validation.ok) return { status: 400, body: { error: validation.error } };
  const result = selectProfile({ profileId: validation.profileId });
  return result
    ? { status: 200, body: result }
    : { status: 404, body: { error: "Unknown profileId." } };
}

export function handleAutomaticSelection(body) {
  const capabilities = normalizeCapabilities(body ?? {});
  const result = selectProfile({ deviceClass: capabilities.deviceClass });
  return result
    ? { status: 200, body: { ...result, capabilities } }
    : { status: 404, body: { error: "No recommended profile for this device class." } };
}
