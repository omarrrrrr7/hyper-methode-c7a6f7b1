# HYPER METHODE delivery

## Previously verified
- [x] Connected accounts, profiles, reset request flow, and real dashboard.
- [x] Private uploads, video library, and browser preview.
- [x] Trial wallet: 7 days and 30 credits; processing rates 4K 10, HD 6, 60 fps 6, 120 fps 8.
- [x] Premium, Plus, and Credits pricing and Stripe checkout foundation.

## Current delivery
- [ ] 1. External processing: upload, job creation, queued/processing/done/failed states, private result download, atomic debit and automatic failure refund. Choose and document the processing provider; live processing awaits its API credential and end-to-end verification.
- [ ] 2. Stripe: 100 Plus credits once per weekly billing period, renewal/cancellation/payment-failure/refund webhooks, idempotent payment grants, and clear customer-portal setup errors.
- [ ] 3. Admin: separate admin role, protected user/plan/balance list, credit adjustments, all jobs, payments and subscriptions, plus audit history.
- [ ] 4. Account emails: verify password-recovery and confirmation delivery; configure branded delivery only if required.
- [ ] 5. Final checks: fix build errors, review RLS on every table, test desktop and mobile, and list every remaining user-owned credential or provider setting.

## Still externally constrained
- [ ] Full production/security verification requires live provider credentials and delivery testing; preview-only checks are not production verification.
