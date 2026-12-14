---
trigger: model_decision
description: Testing, verification, and phase gate rules for DesiCart. Load when writing tests or running phase verification.
---

# DesiCart Testing & Verification Rules

1. **Test Pyramid**:
   - **Unit (Vitest)**: Money/paise arithmetic, GST split (`CGST+SGST` vs `IGST`), rounding, proportional discount splitting, Zod schemas, state-machine guards, coupon math.
   - **Database (pgTAP)**: RLS isolation across customers/sellers/roles, privilege escalation denial, `anon` write denial, transactional RPCs, 50-buyer concurrency test, idempotency.
   - **Integration (Vitest)**: Server Actions, Route Handlers, webhook signature & replay verification.
   - **E2E & A11y (Playwright + axe-core)**: Automated Section 17 journeys at `360px` and `1440px` viewports.
2. **Honesty Gate**: Never claim a test, build, or check passes unless you executed it after your latest edit and observed all assertions pass. Report failures plainly.
3. **Phase Gate**: Before marking a phase complete, run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, database/RLS checks, and Playwright browser verification at `360px` and `1440px`.
