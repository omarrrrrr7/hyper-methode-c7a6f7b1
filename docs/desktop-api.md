# HYPER METHODE desktop app API

Base URL: the published site (for testing: `https://id-preview--2d1015f4-d46c-5c7c-a996-ef5c87f071c8.lovable.app`).

## 1. Sign in
Use the normal account sign-in (email + password) through the app's auth service to get an **access token** for the user. Send it as `Authorization: Bearer <access_token>`.

## 2. Activate / refresh licence — `POST /api/public/desktop/license`
Headers: `Authorization: Bearer <access_token>`, `Content-Type: application/json`
Body: `{ "device_id": "stable-machine-id (8–128 chars, A–Z a–z 0–9 . _ : -)", "device_name": "Omar's PC" }`

200: `{ "token": "<payload>.<signature>", "expires_at": "ISO date", "plan": "premium" | "plus" }`
Errors (JSON `{ error, code }`):
- 401 `unauthorized` — missing/expired login token
- 400 `bad_request` — invalid device fields
- 403 `plan_inactive` — plan expired or doesn't include the desktop app
- 409 `device_limit` — 2 active devices already; user deactivates one on the website (Desktop app page)

The token is valid **24 hours**. Call this endpoint at launch and roughly every few hours; it also updates "last seen".
Token format: `base64url(JSON payload)` + `.` + `base64url(HMAC-SHA256(payload, server secret))`. Payload: `sub` (user ID), `dev` (device ID), `plan`, `iat`, `exp` (Unix seconds). The signing secret stays on the server, so the app cannot verify the signature offline; it should treat the token as opaque and rely on `expires_at`.

## 3. Version check — `GET /api/public/desktop/version`
200: `{ "latest_version": "1.2.0", "windows_download_url": "https://…" | null, "release_notes_url": … }`

## Honest limits
Any check that runs on the customer's own computer can be bypassed by a technical user (patching the app, faking responses). These endpoints raise the effort — server-side plan checks, a 2-device limit and 24-hour expiry — but they do not make bypassing impossible.
