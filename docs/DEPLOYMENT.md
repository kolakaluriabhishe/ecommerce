# DesiCart — Deployment, Backup, Rollback & Go-Live Runbook

## 1. Environments

- **Local Dev**: Next.js `pnpm dev` + local Docker Supabase (`supabase start`) or dev Supabase project `octvwrprspfzpjprojnm` (`ap-northeast-1`).
- **Staging**: Dedicated staging Supabase project + Vercel Preview deployments.
- **Production**: Dedicated production Supabase project in **Mumbai (`ap-south-1`)** + Vercel (`bom1` region).

## 2. Database Migrations via CI

- All schema changes live strictly in `supabase/migrations/*.sql`.
- Never run ad-hoc `DROP`, `TRUNCATE`, or `supabase db reset` on staging/production.
- CI applies migrations via `supabase db push` using a scoped `SUPABASE_ACCESS_TOKEN`.
- After every migration, run Supabase security and performance advisors (`get_advisors` / `supabase db advisors`) and pgTAP tests (`supabase test db`).

## 3. Initial Super Admin Bootstrap

1. Sign up the intended super-admin user via `/signup` and confirm their email.
2. Run the one-off server script (never exposed in the UI):
   ```bash
   SUPABASE_SECRET_KEY=... SUPER_ADMIN_EMAIL=founder@desicart.in node scripts/bootstrap-super-admin.mjs
   ```
3. Log in, navigate to `/account/security`, and enroll a TOTP authenticator app (`aal2`) before visiting `/admin`.

## 4. Webhook & Cron Configuration

- **Razorpay Webhook**: Point `https://<domain>/api/webhooks/razorpay` to event `payment.captured` and set `RAZORPAY_WEBHOOK_SECRET`.
- **Courier Webhook**: Point `https://<domain>/api/webhooks/courier` with header `x-courier-token: $SHIPROCKET_WEBHOOK_TOKEN`.
- **Scheduled Jobs (`pg_cron`)**:
  - `SELECT cron.schedule('release-reservations', '* * * * *', $$SELECT public.release_expired_reservations()$$);`

## 5. Backup, Restore & Rollback

- **Daily PITR / Automated Backups**: Enable Supabase Point-in-Time Recovery (PITR) on production.
- **Pre-Deploy Snapshot**: Tag release commit and verify Supabase backup timestamp before running migrations.
- **App Rollback**: Promote previous immutable Vercel deployment in <60s.
- **DB Rollback**: Author an additive forward-fix migration; restore PITR snapshot only on severe data corruption with explicit incident approval.

## 6. Production Go-Live Checklist

- [ ] Production Supabase provisioned in Mumbai (`ap-south-1`) with PITR enabled
- [ ] Custom domain DNS (`A`/`CNAME`, SSL, SPF/DKIM/DMARC for Resend) verified
- [ ] Google OAuth production redirect URI (`https://<supabase-ref>.supabase.co/auth/v1/callback`) configured
- [ ] Cloudflare Turnstile production keys configured
- [ ] Razorpay Live Mode + Route KYC approved; webhook secret verified
- [ ] Shiprocket / courier API credentials & webhook token configured
- [ ] MSG91 account + TRAI DLT Entity ID & OTP/Transactional SMS templates approved
- [ ] Legal & CA review completed for [COMPLIANCE.md](./COMPLIANCE.md) and `/pages/grievance-officer`
