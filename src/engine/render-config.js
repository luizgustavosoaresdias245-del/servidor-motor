const qualityDefaults = {
  low: { scale: 0.75, bitrateHintMbps: 4 },
  balanced: { scale: 1, bitrateHintMbps: 8 },
  high: { scale: 1.25, bitrateHintMbps: 15 },
  auto: { scale: 1, bitrateHintMbps: 10 }
};

export function resolveRenderConfig(requested, profile) {
  const preset = qualityDefaults[requested.quality];
  const maxWidth = profile?.limits?.maxWidth ?? 3840;
  const maxHeight = profile?.limits?.maxHeight ?? 2160;
  const width = Math.min(requested.width, maxWidth);
  const height = Math.min(requested.height, maxHeight);
  return {
    width,
    height,
    scale: requested.scale,
    quality: requested.quality,
    targetFps: requested.targetFps,
    adaptive: requested.adaptive,
    bitrateHintMbps: preset.bitrateHintMbps,
    notes: [
      "These are client-side presentation hints, not a guarantee of stream resolution or frame rate.",
      "Actual performance depends on the device, browser, network and streaming service."
    ]
  };
}
