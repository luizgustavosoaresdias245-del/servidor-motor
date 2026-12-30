import { getProfile } from "../engine/catalog.js";
import { resolveRenderConfig } from "../engine/render-config.js";
import { validateRenderConfig } from "../security/validation.js";

export function handleRenderConfig(body) {
  const validation = validateRenderConfig(body);
  if (!validation.ok) return { status: 400, body: { error: validation.error } };
  const profile = typeof body.profileId === "string" ? getProfile(body.profileId) : null;
  if (body.profileId && !profile) {
    return { status: 404, body: { error: "Unknown profileId." } };
  }
  return { status: 200, body: { config: resolveRenderConfig(validation.config, profile) } };
}
