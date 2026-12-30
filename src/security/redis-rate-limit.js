import { createClient } from "redis";

const INCREMENT_SCRIPT = `
local current = redis.call("INCR", KEYS[1])
local ttl = redis.call("PTTL", KEYS[1])
if current == 1 or ttl < 0 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

export async function createRedisRateLimiter({ url, limit = 180, windowMs = 60_000, prefix = "servidor-motor:rate:" } = {}) {
  if (!url) throw new TypeError("Redis URL is required.");
  if (!Number.isInteger(limit) || limit < 1) throw new TypeError("limit must be a positive integer.");
  if (!Number.isInteger(windowMs) || windowMs < 1) throw new TypeError("windowMs must be a positive integer.");
  const client = createClient({ url, socket: { reconnectStrategy: (retries) => Math.min(retries * 100, 3000) } });
  client.on("error", (error) => console.error("Redis connection error:", error?.name || "Error"));
  await client.connect();

  return {
    async consume(key) {
      const id = String(key || "unknown");
      const result = await client.eval(INCREMENT_SCRIPT, {
        keys: [prefix + id],
        arguments: [String(windowMs)]
      });
      const count = Number(result[0]);
      const retryAfterMs = Math.max(0, Number(result[1]));
      return { allowed: count <= limit, remaining: Math.max(0, limit - count), retryAfterMs };
    },
    async close() {
      if (client.isOpen) await client.quit();
    },
    get isReady() { return client.isReady; }
  };
}
