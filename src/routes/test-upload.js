import { createWriteStream } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const UPLOAD_DIR = join(tmpdir(), "servidor-motor-test-uploads");

function authorized(req) {
  const expected = process.env.TEST_UPLOAD_TOKEN || "";
  const supplied = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function handleTestUpload(req, res) {
  if (req.method !== "PUT") {
    res.writeHead(405, { allow: "PUT", "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Use PUT for the test video upload." }));
    return true;
  }

  if (process.env.ENABLE_TEST_UPLOAD !== "true" || !process.env.TEST_UPLOAD_TOKEN) {
    res.writeHead(404);
    res.end();
    return true;
  }

  if (!authorized(req)) {
    res.writeHead(401, { "content-type": "application/json; charset=utf-8", "www-authenticate": "Bearer" });
    res.end(JSON.stringify({ error: "Upload authorization required." }));
    return true;
  }

  const contentType = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (!ALLOWED_TYPES.has(contentType)) {
    res.writeHead(415, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Allowed video types: MP4, WebM, QuickTime." }));
    return true;
  }

  const declaredLength = Number(req.headers["content-length"] || 0);
  if (declaredLength > MAX_UPLOAD_BYTES) {
    res.writeHead(413, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Maximum test upload is 20 MiB." }));
    return true;
  }

  const id = randomUUID();
  const extension = contentType === "video/webm" ? ".webm" : contentType === "video/quicktime" ? ".mov" : ".mp4";
  const filePath = join(UPLOAD_DIR, id + extension);
  let bytes = 0;
  const limiter = new Transform({
    transform(chunk, _encoding, callback) {
      bytes += chunk.length;
      if (bytes > MAX_UPLOAD_BYTES) return callback(Object.assign(new Error("Upload exceeds 20 MiB."), { code: "LIMIT" }));
      callback(null, chunk);
    }
  });

  try {
    await mkdir(UPLOAD_DIR, { recursive: true, mode: 0o700 });
    await pipeline(req, limiter, createWriteStream(filePath, { flags: "wx", mode: 0o600 }));
    const timer = setTimeout(() => rm(filePath, { force: true }).catch(() => {}), 15 * 60 * 1000);
    timer.unref();
    res.writeHead(201, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify({ ok: true, uploadId: id, bytes, maxBytes: MAX_UPLOAD_BYTES, expiresInSeconds: 900, note: "Temporary test upload; file is not publicly served." }));
  } catch (error) {
    await rm(filePath, { force: true }).catch(() => {});
    if (!res.destroyed && !res.writableEnded) {
      const status = error?.code === "LIMIT" ? 413 : 400;
      res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: status === 413 ? "Maximum test upload is 20 MiB." : "Upload failed or was interrupted." }));
    }
  }
  return true;
}
