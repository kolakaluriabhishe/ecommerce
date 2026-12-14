---
trigger: always_on
---

# DesiCart Security Rules

1. **Strict TypeScript & Validation**: Never use `any` or `@ts-ignore`. Validate every Server Action and Route Handler input with Zod on the server, even if validated in the browser.
2. **Server-Only Secrets**: `SUPABASE_SECRET_KEY` and payment/SMS/email secrets may only be imported in modules containing `import 'server-only'`. Never expose secrets in `NEXT_PUBLIC_*` or client bundles.
3. **Zero Trust Client**: The client never decides price, discount, tax, stock, role, or order status. Always compute or verify them in Postgres RPCs or server-only code.
4. **Auth & Authorization Boundaries**:
   - `proxy.ts` refreshes tokens via `supabase.auth.getClaims()` and is **never** a security boundary.
   - Every Server Action and Route Handler checks auth + role/ownership itself.
   - Use `getClaims()` for standard guards and `getUser()` before sensitive mutations (payouts, bank changes, password/email/phone changes, account deletion, role changes, admin actions). Never trust `getSession()` on the server.
   - Never authorize from `user_metadata`.
   - Admin routes and actions require `aal2` (TOTP MFA).
5. **Cache Isolation**: Cached public queries (`"use cache"`) may only use `src/lib/supabase/public.ts` (cookie-free anonymous client). Never put per-user data inside `"use cache"`.
6. **Webhooks & Redirects**: Verify payment/courier webhook signatures on the raw request body and persist event IDs for idempotency. Sanitize `next` redirect parameters to relative paths only.
