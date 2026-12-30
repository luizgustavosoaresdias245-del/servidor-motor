export function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function validateProfileRequest(body) {
  if (!isObject(body)) return { ok: false, error: "Body must be a JSON object." };
  const profileId = typeof body.profileId === "string" ? body.profileId.trim() : "";
  if (!profileId || profileId.length > 80) {
    return { ok: false, error: "profileId is required and must be at most 80 characters." };
  }
  return { ok: true, profileId };
}

export function validateRenderConfig(body) {
  if (!isObject(body)) return { ok: false, error: "Body must be a JSON object." };
  const width = body.width ?? 1280;
  const height = body.height ?? 720;
  const scale = body.scale ?? 1;
  const quality = body.quality ?? "balanced";
  const targetFps = body.targetFps ?? 60;
  const adaptive = body.adaptive ?? true;

  if (!Number.isInteger(width) || width < 320 || width > 7680) {
    return { ok: false, error: "width must be an integer between 320 and 7680." };
  }
  if (!Number.isInteger(height) || height < 240 || height > 4320) {
    return { ok: false, error: "height must be an integer between 240 and 4320." };
  }
  if (typeof scale !== "number" || !Number.isFinite(scale) || scale < 0.5 || scale > 2) {
    return { ok: false, error: "scale must be a number between 0.5 and 2." };
  }
  if (!["low", "balanced", "high", "auto"].includes(quality)) {
    return { ok: false, error: "quality must be low, balanced, high or auto." };
  }
  if (![30, 60, 90, 120].includes(targetFps)) {
    return { ok: false, error: "targetFps must be 30, 60, 90 or 120." };
  }
  if (typeof adaptive !== "boolean") {
    return { ok: false, error: "adaptive must be a boolean." };
  }
  return { ok: true, config: { width, height, scale, quality, targetFps, adaptive } };
}
