import crypto from "node:crypto";
import { ConfidentialClientApplication, CryptoProvider } from "@azure/msal-node";

const COOKIE_NAME = "xp_motor_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const sessions = new Map();
const cryptoProvider = new CryptoProvider();
const scopes = ["openid", "profile", "email"];

function configured() {
  return Boolean(
    process.env.MICROSOFT_CLIENT_ID &&
    process.env.MICROSOFT_CLIENT_SECRET &&
    process.env.MICROSOFT_REDIRECT_URI &&
    process.env.SESSION_SECRET &&
    process.env.SESSION_SECRET.length >= 32
  );
}

function getClient() {
  const tenant = process.env.MICROSOFT_TENANT_ID || "common";
  return new ConfidentialClientApplication({
    auth: {
      clientId: process.env.MICROSOFT_CLIENT_ID,
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
      authority: `https://login.microsoftonline.com/${tenant}`
    }
  });
}

function sign(value) {
  return crypto.createHmac("sha256", process.env.SESSION_SECRET).update(value).digest("base64url");
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function readCookie(req) {
  const header = req.headers.cookie || "";
  const pair = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!pair) return null;
  const value = pair.slice(COOKIE_NAME.length + 1);
  const dot = value.lastIndexOf(".");
  if (dot < 1) return null;
  const id = value.slice(0, dot);
  const signature = value.slice(dot + 1);
  if (!safeEqual(signature, sign(id))) return null;
  return id;
}

function setCookie(res, id) {
  const secure = process.env.NODE_ENV === "production";
  const sameSite = secure ? "None" : "Lax";
  res.setHeader("Set-Cookie",
    `${COOKIE_NAME}=${id}.${sign(id)}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure ? "; Secure" : ""}`
  );
}

function clearCookie(res) {
  const secure = process.env.NODE_ENV === "production";
  res.setHeader("Set-Cookie",
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=${secure ? "None" : "Lax"}; Max-Age=0${secure ? "; Secure" : ""}`
  );
}

function getSession(req, create = false) {
  const id = readCookie(req);
  if (id) {
    const existing = sessions.get(id);
    if (existing && existing.expiresAt > Date.now()) {
      existing.expiresAt = Date.now() + SESSION_TTL_MS;
      return existing;
    }
    sessions.delete(id);
  }
  if (!create) return null;
  const newId = crypto.randomBytes(32).toString("base64url");
  const session = { id: newId, expiresAt: Date.now() + SESSION_TTL_MS };
  sessions.set(newId, session);
  return session;
}

function saveSession(res, session) {
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  sessions.set(session.id, session);
  setCookie(res, session.id);
}

function send(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(JSON.stringify(body));
}

export async function handleMicrosoftAuth(req, res, pathname, allowedOrigins = []) {
  if (req.method === "GET" && pathname === "/api/microsoft/status") {
    const enabled = configured();
    send(res, 200, {
      enabled,
      provider: "Microsoft",
      flow: "OAuth 2.0 Authorization Code + OpenID Connect + PKCE (S256)",
      message: enabled
        ? "Microsoft sign-in is configured."
        : "Set the Microsoft Entra app registration variables on the server to enable sign-in."
    });
    return true;
  }

  if (req.method === "GET" && pathname === "/auth/microsoft") {
    if (!configured()) {
      send(res, 503, { error: "Microsoft sign-in is not configured on this server." });
      return true;
    }
    try {
      const session = getSession(req, true);
      const { verifier, challenge } = await cryptoProvider.generatePkceCodes();
      const state = crypto.randomBytes(32).toString("base64url");
      session.oauth = { verifier, state };
      saveSession(res, session);

      const url = await getClient().getAuthCodeUrl({
        scopes,
        redirectUri: process.env.MICROSOFT_REDIRECT_URI,
        responseMode: "query",
        codeChallenge: challenge,
        codeChallengeMethod: "S256",
        state
      });
      res.writeHead(302, { location: url, "cache-control": "no-store" });
      res.end();
    } catch (error) {
      console.error("Microsoft authorization start failed:", error?.name || "Error");
      send(res, 500, { error: "Could not start Microsoft sign-in." });
    }
    return true;
  }

  if (req.method === "GET" && pathname === "/auth/microsoft/callback") {
    if (!configured()) {
      send(res, 503, { error: "Microsoft sign-in is not configured on this server." });
      return true;
    }
    try {
      const params = new URL(req.url, "http://localhost").searchParams;
      const session = getSession(req);
      const code = params.get("code");
      const returnedState = params.get("state");
      const oauth = session?.oauth;
      if (session) delete session.oauth;

      if (params.has("error")) {
        if (session) saveSession(res, session);
        send(res, 401, { error: "Microsoft sign-in was cancelled or denied." });
        return true;
      }
      if (!session || !oauth || !returnedState || !safeEqual(returnedState, oauth.state) || !code) {
        send(res, 400, { error: "Invalid or expired sign-in state. Start sign-in again." });
        return true;
      }

      const result = await getClient().acquireTokenByCode({
        code,
        scopes,
        redirectUri: process.env.MICROSOFT_REDIRECT_URI,
        codeVerifier: oauth.verifier
      });
      const claims = result?.idTokenClaims;
      if (!claims) {
        send(res, 401, { error: "Microsoft did not return a verified identity." });
        return true;
      }

      // Keep only basic identity claims. Never send Microsoft tokens to the XP client.
      session.user = {
        provider: "microsoft",
        subject: String(claims.oid || claims.sub || ""),
        name: String(claims.name || ""),
        username: String(claims.preferred_username || claims.email || "")
      };
      saveSession(res, session);
      res.writeHead(302, { location: "/api/microsoft/me", "cache-control": "no-store" });
      res.end();
    } catch (error) {
      console.error("Microsoft callback failed:", error?.name || "Error");
      send(res, 401, { error: "Microsoft sign-in could not be completed. Please try again." });
    }
    return true;
  }

  if (req.method === "GET" && pathname === "/api/microsoft/me") {
    const session = getSession(req);
    if (!session?.user) {
      send(res, 401, { authenticated: false });
    } else {
      saveSession(res, session);
      send(res, 200, { authenticated: true, user: session.user });
    }
    return true;
  }

  if (req.method === "POST" && pathname === "/auth/microsoft/logout") {
    const origin = req.headers.origin;
    if (!origin || !allowedOrigins.includes(origin)) {
      send(res, 403, { error: "Logout request origin is not allowed." });
      return true;
    }
    const id = readCookie(req);
    if (id) sessions.delete(id);
    clearCookie(res);
    res.writeHead(204, { "cache-control": "no-store" });
    res.end();
    return true;
  }

  return false;
}
