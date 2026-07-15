---
name: Striga HMAC Authentication
description: Confirmed working HMAC signing algorithm for Striga API v1
---

## Signing Algorithm (confirmed working via /ping → "pong")

Key: raw `STRIGA_API_SECRET` string (NOT base64-decoded)

Steps — call `hmac.update()` separately for each field:
1. `hmac.update(timestamp_ms_as_string)`
2. `hmac.update(HTTP_METHOD_uppercase)`
3. `hmac.update(path)` — path ONLY, strip `/api/v1` prefix
4. `hmac.update(md5hex(JSON.stringify(body ?? {})))`

Authorization header: `HMAC ${timestamp}:${hmac.digest('hex')}`
API key header: `api-key: ${STRIGA_API_KEY}`

**Why:** Confirmed by reading Striga JS HMAC Sample Snippet page screenshot.
Multiple separate `update()` calls — NOT string concatenation.
For GET requests with no body, use `{}` so `JSON.stringify({})` = `"{}"` for MD5 step.

## Environment
- Base URL (sandbox): `https://www.sandbox.striga.com/api/v1`
- Path in HMAC: does NOT include `/api/v1` (use `/user` not `/api/v1/user`)
- Secrets stored in Replit: STRIGA_API_KEY, STRIGA_API_SECRET, STRIGA_APP_ID, STRIGA_UI_SECRET

## Service location
- Client: `artifacts/api-server/src/services/striga.ts`
- Routes: `artifacts/api-server/src/routes/striga.ts` (mounted at `/api/striga/*`)
- DB column: `users.striga_user_id` — stores the Striga userId after onboarding

## Onboarding flow
1. POST /api/striga/onboard — creates Striga user, stores strigaUserId in local DB
2. POST /api/striga/mobile/resend — resend OTP
3. POST /api/striga/mobile/verify — verify OTP with code
4. POST /api/striga/kyc/start — returns verificationLink to KYC widget
5. GET /api/striga/kyc/status — polls status, syncs to local DB
