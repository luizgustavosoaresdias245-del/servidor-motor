# Servidor Motor

Backend for Xbox Player (XP): compatibility profiles, rendering configuration, and Microsoft account sign-in.

> The server supplies client-side compatibility presets. It does not emulate complete operating systems, change device hardware, control Xbox Cloud Gaming infrastructure, or guarantee higher streaming FPS.

## Microsoft sign-in

The server contains a Microsoft OAuth 2.0 Authorization Code flow with OpenID Connect and PKCE (S256), using Microsoft MSAL Node.
- GET /auth/microsoft starts sign-in and redirects to Microsoft official login.
- GET /auth/microsoft/callback validates one-time state and redeems the code with PKCE.
- GET /api/microsoft/me returns basic identity claims for the current session.
- POST /auth/microsoft/logout ends the local session.
- GET /api/microsoft/status reports whether server-side OAuth configuration is present.

## Xbox Player flow

Xbox account login remains inside the official Xbox/Microsoft WebView in the Android app. The Server Motor does not receive Xbox passwords, cookies, or Microsoft tokens for this flow. After the XP client independently confirms that the WebView is signed in, it can call POST /api/profiles/hybrid with device capabilities. The server recommends a compatible profile and returns alternatives. The client can send profileId to select an alternative.

The API response is a profile recommendation, not proof that Xbox login succeeded. The server does not bypass account, subscription, game, or regional availability.

Use the server HTTPS origin. Never put the Microsoft client secret in the APK, WebView JavaScript, or repository.

## Capacity and resilience

The HTTP server includes bounded request bodies, per-IP rate limiting for API/auth routes, request/header timeouts, connection limits, basic security headers, safer error responses, and graceful shutdown. See [docs/SCALABILITY.md](docs/SCALABILITY.md) for configuration and deployment guidance.

These are single-process protections, not unlimited capacity. The in-memory rate limiter and Microsoft session store are not shared across replicas. Multi-instance production needs shared Redis-backed rate limits and sessions, HTTPS termination, health checks, monitoring, and staging load tests.

## API routes
- GET /health
- GET /api/devices
- GET /api/devices/:id
- POST /api/profiles/select
- POST /api/profiles/auto
- POST /api/profiles/hybrid
- POST /api/render-config/resolve

## Android client

See [docs/ANDROID-INTEGRATION.md](docs/ANDROID-INTEGRATION.md). The repository does not contain the original Android source or a modified APK.

## Run

Node.js 20+ is required.

    npm install
    npm test
    npm start
