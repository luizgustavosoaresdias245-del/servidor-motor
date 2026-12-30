const allowedClasses = new Set([
  "phone", "tablet", "desktop", "laptop", "television", "handheld", "console", "ultrawide"
]);

export function normalizeCapabilities(input = {}) {
  const deviceClass = allowedClasses.has(input.deviceClass) ? input.deviceClass : "desktop";
  const width = Number.isInteger(input.screenWidth) ? Math.min(7680, Math.max(320, input.screenWidth)) : 1280;
  const height = Number.isInteger(input.screenHeight) ? Math.min(4320, Math.max(240, input.screenHeight)) : 720;
  const touch = input.touch === true;
  return { deviceClass, screenWidth: width, screenHeight: height, touch };
}
