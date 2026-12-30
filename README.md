# Servidor Motor

Backend for Xbox Player (XP): compatibility profiles, rendering configuration, and Microsoft account sign-in.

> The server supplies client-side compatibility presets. It does not emulate complete operating systems, change device hardware, control Xbox Cloud Gaming infrastructure, or guarantee higher streaming FPS.

## Microsoft sign-in

The server now contains a Microsoft OAuth 2.0 Authorization Code flow with OpenID Connect and PKCE (S256), using Microsoft's MSAL Node library.

- `GET /auth/microsoft` starts sign-in and redirects to Microsoft's official login.
- `GET /auth/microsoft/callback` validates the one-time state, redeems the authorization code with its PKCE verifier, and creates a local session.
- `GET /api/microsoft/me` returns basic identity claims for the current session.
- `POST /auth/microsoft/logout` ends the local session.
- `GET /api/microsoft/status` reports whether server-side OAuth configuration is present.

### Xbox Player launch flow

The Xbox account login remains inside the official Xbox/Microsoft WebView in the Android app. The Server Motor does not receive Xbox passwords, cookies, or Microsoft tokens for this flow. After the XP client has independently confirmed that the WebView is signed in, it can call `POST /api/profiles/auto` with device capabilities. The server randomly selects one profile from that device class and returns it for the client to apply before continuing to the Xbox Cloud Gaming experience. The API response is a profile recommendation, not proof that the Xbox login succeeded; the client owns that check.

Example request:

```json
{
  "deviceClass": "phone",
  "screenWidth": 1080,
  "screenHeight": 2400,
  "touch": true
}
```

The automatic selection is random among the profiles in the supplied device class. For a repeatable choice, the client can instead call `POST /api/profiles/select` with a chosen `profileId`.

The XP client must use the server's HTTPS origin and include browser credentials when making session requests (for example, `credentials: "include"`). Do not put the Microsoft client secret in the APK, WebView JavaScript, or this repository.

### Configure Microsoft Entra

1. Create an app registration in Microsoft Entra.
2. Add a **Web** platform redirect URI that exactly matches `MICROSOFT_REDIRECT_URI`.
3. Put the application client ID and client secret in the hosting provider's secret settings.
4. Set `MICROSOFT_TENANT_ID=common` for personal Microsoft accounts plus organizational accounts, or use the tenant value appropriate to the app registration.
5. Set a unique `SESSION_SECRET` with at least 32 characters.
6. Deploy behind HTTPS and set `NODE_ENV=production`.
7. Set `CORS_ORIGIN` to the exact XP web origin(s), separated by commas.

For local development, copy `.env.example` to `.env`, use a localhost callback URI registered in Entra, and set `NODE_ENV=development`. Never commit `.env`.

### Security notes and current limits

- Microsoft passwords are entered only on Microsoft's own sign-in page. This server never receives or stores them.
- OAuth state is checked; authorization codes are redeemed with PKCE S256.
- Session cookies are HttpOnly, signed, and marked Secure in production. Cross-site production use requires HTTPS and SameSite=None.
- Only basic identity claims are retained in the server session. Access and refresh tokens are not returned to the XP client.
- The current session store is in-memory. It is suitable only as a starter implementation: users are signed out on server restart, and multiple server instances will not share sessions. Replace it with a production session store such as Redis before public launch.
- Add monitoring, session revocation policy, deployment-specific CSRF review, and integration tests before production use.
- Microsoft sign-in does not automatically grant access to Xbox Cloud Gaming or undocumented Xbox APIs. Request only documented permissions that Microsoft actually supports and the user consents to.

## Other API routes

- `GET /health`
- `GET /api/devices`
- `GET /api/devices/:id`
- `POST /api/profiles/select`
- `POST /api/profiles/auto` selects a random compatibility profile from the detected device class.\n- `POST /api/profiles/hybrid` recommends a compatible profile and returns compatible alternatives. Send `profileId` to confirm a user-selected alternative; profiles from other device classes are rejected.

- `POST /api/render-config/resolve`

## Xbox Player Android client

See [docs/ANDROID-INTEGRATION.md](docs/ANDROID-INTEGRATION.md) for the client architecture, safe WebView boundary, API request example, and the remaining Android rebuild work. The current repository does not contain the original Android source or a modified APK.

## Run

Node.js 20+ is required.

```bash
npm install
npm test
npm start
```

The OAuth code is committed, but this repository change does not deploy the server or modify the Android APK. The XP app still needs its own browser sign-in handoff and session-aware API calls.
