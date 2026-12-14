/**
 * One-off server script to promote an existing verified user (or create one) as `super_admin`.
 * Usage:
 *   SUPABASE_SECRET_KEY=... SUPER_ADMIN_EMAIL=... node scripts/bootstrap-super-admin.mjs
 */
import { createClient } from "@supabase/supabase-js";

const url =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "https://octvwrprspfzpjprojnm.supabase.co";
const secretKey = process.env.SUPABASE_SECRET_KEY;
const email = process.env.SUPER_ADMIN_EMAIL;

if (!secretKey || !email) {
  console.error(
    "Missing required env vars: SUPABASE_SECRET_KEY and SUPER_ADMIN_EMAIL",
  );
  process.exit(1);
}

const admin = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: listData, error: listError } = await admin.auth.admin.listUsers();
if (listError) {
  console.error("Failed to list users:", listError.message);
  process.exit(1);
}

const targetUser = listData.users.find(
  (u) => u.email?.toLowerCase() === email.toLowerCase(),
);
if (!targetUser) {
  console.error(
    `User with email "${email}" not found. Sign up first, then run this script.`,
  );
  process.exit(1);
}

const { error: roleError } = await admin.from("user_roles").upsert(
  {
    user_id: targetUser.id,
    role: "super_admin",
    granted_by: targetUser.id,
  },
  { onConflict: "user_id,role" },
);

if (roleError) {
  console.error("Failed to grant super_admin:", roleError.message);
  process.exit(1);
}

await admin.from("audit_logs").insert({
  actor_id: targetUser.id,
  actor_role: "system_bootstrap",
  action: "grant_super_admin",
  entity_type: "user_roles",
  entity_id: targetUser.id,
  reason: "Initial super_admin bootstrap script",
});

console.log(
  `Granted super_admin to ${email} (${targetUser.id}). Enroll TOTP MFA on next login.`,
);
