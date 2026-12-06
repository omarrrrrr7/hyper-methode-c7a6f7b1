# HYPER METHODE delivery (current brief: Polar sandbox, browser-only processing)

## Previously verified
- [x] Accounts, profiles, reset request flow, dashboard.
- [x] Private uploads, video library, browser preview.
- [x] Trial wallet: 7 days and 30 credits.

## Current brief, in order
- [x] 1. Remove Stripe, Replicate, Shotstack code/secrets and all cloud 4K/120 fps claims.
- [ ] 2. Polar payments (sandbox): plan config, checkout, signed webhook (order.paid, subscription.cycled/canceled/revoked, order.refunded), idempotency, weekly Plus credits, customer portal. Needs POLAR_ACCESS_TOKEN and POLAR_WEBHOOK_SECRET from user, plus sandbox product IDs.
- [x] 3. Browser video tool (ffmpeg.wasm single-thread): TikTok presets, pad/crop, before/after stats, limits, progress, cancel, preview, download.
- [x] 4. Plans and limits: free daily exports at 720p, Premium unlimited, Plus credit cost; server-side atomic count/deduct before download.
- [x] 5. Desktop app support: download page, device table (2 active), license token endpoint (24 h), version-check endpoint, API note.
- [x] 6. Admin panel: user_roles, users/plan/credits/devices, credit adjustments with log, payments/subscriptions/webhook events.
- [ ] 7. Account emails: confirmation and recovery; sender domain guidance.
- [ ] 8. Final check: build, RLS, no frontend secrets, desktop/mobile, webhook tests incl. duplicate and bad signature.

## Waiting on you
- Polar sandbox: the saved access token is rejected by Polar (invalid/expired) — needs a fresh SANDBOX token; then product IDs and webhook URL.
- First admin: tell me which account email should be admin.
- Sender domain for branded account emails (optional; default emails already send).
- Remove the old Stripe integration in Lovable settings (its key can't be deleted by me).
