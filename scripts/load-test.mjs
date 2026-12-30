import { performance } from "node:perf_hooks";

const baseUrl = process.env.LOAD_TEST_URL || "http://127.0.0.1:3000";
const users = Math.min(100, Math.max(1, Number(process.env.VIRTUAL_USERS || 50)));
const durationMs = Math.min(60_000, Math.max(5_000, Number(process.env.DURATION_MS || 20_000)));
const pauseMs = Math.max(0, Number(process.env.USER_PAUSE_MS || 500));
const deadline = performance.now() + durationMs;
const latencies = [];
const statuses = new Map();
let requests = 0;
let failures = 0;

async function virtualUser(id) {
  while (performance.now() < deadline) {
    const started = performance.now();
    try {
      const response = await fetch(`${baseUrl}/api/profiles/hybrid`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          deviceClass: id % 2 ? "phone" : "desktop",
          screenWidth: id % 2 ? 390 : 1920,
          screenHeight: id % 2 ? 844 : 1080,
          touch: Boolean(id % 2)
        }),
        signal: AbortSignal.timeout(5_000)
      });
      const elapsed = performance.now() - started;
      latencies.push(elapsed);
      requests++;
      statuses.set(response.status, (statuses.get(response.status) || 0) + 1);
      if (!response.ok) failures++;
      await response.arrayBuffer();
    } catch {
      requests++;
      failures++;
      statuses.set("network-error", (statuses.get("network-error") || 0) + 1);
    }
    const remaining = deadline - performance.now();
    if (remaining > 0 && pauseMs > 0) {
      await new Promise(resolve => setTimeout(resolve, Math.min(pauseMs, remaining)));
    }
  }
}

await Promise.all(Array.from({ length: users }, (_, i) => virtualUser(i)));
latencies.sort((a, b) => a - b);
const percentile = p => latencies.length ? Number(latencies[Math.min(latencies.length - 1, Math.ceil(p * latencies.length) - 1)].toFixed(1)) : null;
const elapsedSeconds = durationMs / 1000;
const report = {
  target: baseUrl,
  virtualUsers: users,
  durationSeconds: elapsedSeconds,
  requests,
  requestsPerSecond: Number((requests / elapsedSeconds).toFixed(2)),
  failures,
  successRatePercent: requests ? Number(((requests - failures) / requests * 100).toFixed(2)) : 0,
  latencyMs: { p50: percentile(0.50), p95: percentile(0.95), p99: percentile(0.99), max: latencies.length ? Number(latencies.at(-1).toFixed(1)) : null },
  statuses: Object.fromEntries(statuses)
};
console.log(JSON.stringify(report, null, 2));
if (requests === 0 || failures > requests * 0.05 || (statuses.get(429) || 0) > 0) process.exitCode = 1;
