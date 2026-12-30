export function createRateLimiter({ limit = 180, windowMs = 60_000, maxClients = 10_000, now = () => Date.now() } = {}) {
  if (!Number.isInteger(limit) || limit < 1) throw new TypeError("limit must be a positive integer.");
  if (!Number.isInteger(windowMs) || windowMs < 1) throw new TypeError("windowMs must be a positive integer.");
  if (!Number.isInteger(maxClients) || maxClients < 1) throw new TypeError("maxClients must be a positive integer.");
  const clients = new Map();
  function consume(key) {
    const time = now();
    const id = String(key || "unknown");
    let entry = clients.get(id);
    if (!entry || time - entry.startedAt >= windowMs) { entry = { startedAt: time, count: 0 }; clients.set(id, entry); }
    entry.count += 1;
    if (clients.size > maxClients) { const oldest = clients.keys().next().value; if (oldest !== undefined && oldest !== id) clients.delete(oldest); }
    return { allowed: entry.count <= limit, remaining: Math.max(0, limit - entry.count), retryAfterMs: Math.max(0, windowMs - (time - entry.startedAt)) };
  }
  function prune() { const time = now(); for (const [id, entry] of clients) if (time - entry.startedAt >= windowMs) clients.delete(id); }
  return { consume, prune, get size() { return clients.size; } };
}
