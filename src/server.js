import { createServer } from "node:http";
import { handleDevices } from "./routes/devices.js";
import { handleProfileSelection, handleAutomaticSelection, handleHybridSelection } from "./routes/profiles.js";
import { handleRenderConfig } from "./routes/render-config.js";
import { handleMicrosoftAuth } from "./routes/microsoft-auth.js";

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const MAX_BODY = 16 * 1024;
const allowedOrigins = (process.env.CORS_ORIGIN || "https://www.xbox.com")
  .split(",").map((value) => value.trim()).filter(Boolean);

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY) throw Object.assign(new Error("Request body too large."), { status: 413 });
  }
  if (!raw) return {};
  try { return JSON.parse(raw); }
  catch { throw Object.assign(new Error("Invalid JSON body."), { status: 400 }); }
}

function send(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff",
    "cache-control": "no-store"
  });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("access-control-allow-credentials", "true");
    res.setHeader("vary", "Origin");
    res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
    res.setHeader("access-control-allow-headers", "content-type");
  }
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.includes(origin)) {
      return send(res, 403, { error: "Origin is not allowed by CORS_ORIGIN." });
    }
    res.writeHead(204);
    return res.end();
  }
  const pathname = new URL(req.url, "http://localhost").pathname;
  try {
    if (await handleMicrosoftAuth(req, res, pathname, allowedOrigins)) return;

    if (req.method === "GET" && pathname === "/health") {
      return send(res, 200, { ok: true, service: "servidor-motor", version: "0.2.0" });
    }
    const deviceResult = handleDevices(req.method, pathname);
    if (deviceResult) return send(res, deviceResult.status, deviceResult.body);

    if (req.method === "POST") {
      const body = await readJson(req);
      if (pathname === "/api/profiles/select") {
        const result = handleProfileSelection(body);
        return send(res, result.status, result.body);
      }
      if (pathname === "/api/profiles/hybrid") {\n        const result = handleHybridSelection(body);\n        return send(res, result.status, result.body);\n      }\n      if (pathname === "/api/profiles/auto") {
        const result = handleAutomaticSelection(body);
        return send(res, result.status, result.body);
      }
      if (pathname === "/api/render-config/resolve") {
        const result = handleRenderConfig(body);
        return send(res, result.status, result.body);
      }
    }
    return send(res, 404, { error: "Route not found." });
  } catch (error) {
    return send(res, error.status || 500, { error: error.message || "Internal server error." });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Servidor Motor listening on http://${HOST}:${PORT}`);
});
