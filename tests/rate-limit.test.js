import test from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter } from "../src/security/rate-limit.js";
test("rate limiter allows requests up to the configured limit", () => {
  const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
  assert.equal(limiter.consume("device-a").allowed, true);
  assert.equal(limiter.consume("device-a").allowed, true);
  const blocked = limiter.consume("device-a");
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterMs > 0);
});
test("rate limiter isolates clients and resets after the window", () => {
  let time = 100;
  const limiter = createRateLimiter({ limit: 1, windowMs: 500, now: () => time });
  assert.equal(limiter.consume("a").allowed, true);
  assert.equal(limiter.consume("b").allowed, true);
  assert.equal(limiter.consume("a").allowed, false);
  time = 601;
  assert.equal(limiter.consume("a").allowed, true);
});
test("rate limiter bounds tracked client count", () => {
  const limiter = createRateLimiter({ limit: 10, windowMs: 1000, maxClients: 2 });
  limiter.consume("a"); limiter.consume("b"); limiter.consume("c");
  assert.ok(limiter.size <= 2);
});
