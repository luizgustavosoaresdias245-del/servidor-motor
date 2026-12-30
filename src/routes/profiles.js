import { selectProfile } from "../engine/profile-selector.js";
import { normalizeCapabilities } from "../engine/capability-detection.js";
import { listProfiles } from "../engine/catalog.js";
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
    ? {
        status: 200,
        body: {
          ...result,
          capabilities,
          mode: "auto",
          nextStep: "Apply the returned profile and render configuration in XP after the Xbox WebView login is confirmed by the client."
        }
      }
    : { status: 404, body: { error: "No compatible profile is available for this device class." } };
}

export function handleHybridSelection(body) {
  const capabilities = normalizeCapabilities(body ?? {});
  const compatible = listProfiles()
    .filter((profile) => profile.deviceClass === capabilities.deviceClass)
    .sort((a, b) => Number(Boolean(b.recommended)) - Number(Boolean(a.recommended)));

  if (compatible.length === 0) {
    return { status: 404, body: { error: "No compatible profile is available for this device class." } };
  }

  const requestedId = typeof body?.profileId === "string" ? body.profileId.trim() : "";
  if (requestedId && requestedId.length > 80) {
    return { status: 400, body: { error: "profileId must be at most 80 characters." } };
  }
  const selected = requestedId
    ? compatible.find((profile) => profile.id === requestedId)
    : compatible.find((profile) => profile.recommended) ?? compatible[0];

  if (requestedId && !selected) {
    return {
      status: 400,
      body: {
        error: "The requested profile is not compatible with the detected device class.",
        deviceClass: capabilities.deviceClass,
        compatibleProfileIds: compatible.map((profile) => profile.id)
      }
    };
  }

  return {
    status: 200,
    body: {
      mode: "hybrid",
      capabilities,
      selectedProfile: selected,
      selection: requestedId ? "user-selected" : "recommended",
      recommendedProfileId: (compatible.find((profile) => profile.recommended) ?? compatible[0]).id,
      availableProfiles: compatible
    }
  };
}
