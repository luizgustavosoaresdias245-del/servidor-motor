import { createServer } from "node:http";
import { handleDevices } from "./routes/devices.js";
import { handleProfileSelection, handleAutomaticSelection, handleHybridSelection } from "./routes/profiles.js";
import { handleRenderConfig } from "./routes/render-config.js";
import { handleMicrosoftAuth } from "./routes/microsoft-auth.js";
import { handleTestUpload } from "./routes/test-upload.js";
import { createRateLimiter } from "./security/rate-limit.js";
import { createRedisRateLimiter } from "./security/redis-rate-limit.js";

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const MAX_BODY_BYTES = Number(process.env.MAX_BODY_BYTES || 16 * 1024);
const allowedOrigins = (process.env.CORS_ORIGIN || "https://www.xbox.com").split(",").map((v) => v.trim()).filter(Boolean);
const localRateLimiter = createRateLimiter({
  limit: Number(process.env.RATE_LIMIT_MAX || 180),
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000),
  maxClients: Number(process.env.RATE_LIMIT_MAX_CLIENTS || 10_000)
});
const rateLimiter = process.env.REDIS_URL
  ? await createRedisRateLimiter({ url: process.env.REDIS_URL, limit: Number(process.env.RATE_LIMIT_MAX || 180), windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000) })
  : process.env.NODE_ENV === "production"
    ? (() => { throw new Error("REDIS_URL is required in production for shared rate limiting."); })()
    : localRateLimiter;

function send(res, status, body, headers = {}) {
  if (res.writableEnded || res.destroyed) return;
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "cache-control": "no-store",
    ...headers
  });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const declared = Number(req.headers["content-length"] || 0);
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) throw Object.assign(new Error("Request body too large."), { status: 413 });
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error("Request body too large."), { status: 413 });
    chunks.push(chunk);
  }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Invalid JSON body."), { status: 400 }); }
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (!allowedOrigins.includes(origin)) return false;
  res.setHeader("access-control-allow-origin", origin);
  res.setHeader("access-control-allow-credentials", "true");
  res.setHeader("vary", "Origin");
  res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
  res.setHeader("access-control-allow-headers", "content-type");
  res.setHeader("access-control-max-age", "600");
  return true;
}

const server = createServer(async (req, res) => {
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("referrer-policy", "no-referrer");
  res.setHeader("x-frame-options", "DENY");
  try {
    if (!applyCors(req, res)) return send(res, 403, { error: "Origin is not allowed by CORS_ORIGIN." });
    const pathname = new URL(req.url || "/", "http://localhost").pathname;
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    if (pathname === "/api/test-upload") return await handleTestUpload(req, res);
    if (pathname.startsWith("/api/") || pathname.startsWith("/auth/")) {
      let rate;
      try { rate = await rateLimiter.consume(req.socket.remoteAddress || "unknown"); }
      catch (error) { console.error("Rate limiter unavailable:", error?.name || "Error"); return send(res, 503, { error: "Request protection is temporarily unavailable." }, { "retry-after": "2" }); }
      if (!rate.allowed) return send(res, 429, { error: "Too many requests. Please wait before trying again." }, { "retry-after": String(Math.max(1, Math.ceil(rate.retryAfterMs / 1000))) });
    }
    if (await handleMicrosoftAuth(req, res, pathname, allowedOrigins)) return;
    if (req.method === "GET" && pathname === "/health") return send(res, 200, { ok: true, service: "servidor-motor", version: "0.4.0", uptimeSeconds: Math.floor(process.uptime()) });
    if (req.method === "GET" && pathname === "/ready") {
      const ready = !process.env.REDIS_URL || rateLimiter.isReady;
      return send(res, ready ? 200 : 503, { ready, rateLimit: process.env.REDIS_URL ? "redis-shared" : "local-development" });
    }
    const deviceResult = handleDevices(req.method, pathname);
    if (deviceResult) return send(res, deviceResult.status, deviceResult.body);
    if (req.method === "POST" && pathname.startsWith("/api/")) {
      const type = String(req.headers["content-type"] || "").toLowerCase();
      if (!type.includes("application/json")) return send(res, 415, { error: "Content-Type must be application/json." });
      const body = await readJson(req);
      if (pathname === "/api/profiles/select") { const r = handleProfileSelection(body); return send(res, r.status, r.body); }
      if (pathname === "/api/profiles/hybrid") { const r = handleHybridSelection(body); return send(res, r.status, r.body); }
      if (pathname === "/api/profiles/auto") { const r = handleAutomaticSelection(body); return send(res, r.status, r.body); }
      if (pathname === "/api/render-config/resolve") { const r = handleRenderConfig(body); return send(res, r.status, r.body); }
    }
    return send(res, 404, { error: "Route not found." });
  } catch (error) {
    if (res.writableEnded || res.destroyed) return;
    const status = Number.isInteger(error?.status) ? error.status : 500;
    if (status >= 500) { console.error("Request failed:", error?.name || "Error"); return send(res, 500, { error: "Internal server error." }); }
    return send(res, status, { error: error.message || "Request failed." });
  }
});

server.requestTimeout = Number(process.env.REQUEST_TIMEOUT_MS || 30_000);
server.headersTimeout = Number(process.env.HEADERS_TIMEOUT_MS || 15_000);
server.keepAliveTimeout = Number(process.env.KEEP_ALIVE_TIMEOUT_MS || 5_000);
server.maxRequestsPerSocket = Number(process.env.MAX_REQUESTS_PER_SOCKET || 1_000);
server.maxConnections = Number(process.env.MAX_CONNECTIONS || 1_000);
server.on("clientError", (_error, socket) => { if (socket.writable) socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n"); });
server.listen(PORT, HOST, () => console.log("Servidor Motor listening on http://" + HOST + ":" + PORT));

function shutdown(signal) {
  console.log(signal + ": shutting down Server Motor");
  server.close((error) => { if (error) { console.error("Graceful shutdown failed:", error.message); process.exitCode = 1; } });
  server.closeIdleConnections?.();
  setTimeout(() => server.closeAllConnections?.(), 10_000).unref();
}
process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));
