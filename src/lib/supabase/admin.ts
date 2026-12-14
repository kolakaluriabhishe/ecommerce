import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv, requireSupabaseSecretKey } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Privileged server-only Supabase admin client (bypasses RLS).
 * Import ONLY inside verified webhooks, cron/workers, and explicit admin scripts.
 */
export function createAdminClient() {
  const env = getPublicEnv();
  const secretKey = requireSupabaseSecretKey();

  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
