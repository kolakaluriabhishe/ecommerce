import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AppRole =
  | "guest"
  | "customer"
  | "seller_owner"
  | "seller_ops"
  | "seller_catalog"
  | "super_admin"
  | "admin_catalog"
  | "admin_finance"
  | "admin_marketing"
  | "admin_support"
  | "delivery_partner"
  | "hub_staff";

export interface AuthClaimsContext {
  userId: string;
  email: string | null;
  aal: "aal1" | "aal2" | null;
  jwtRoles: AppRole[];
}

export class AuthorizationError extends Error {
  constructor(
    message: string,
    public readonly code: "UNAUTHENTICATED" | "FORBIDDEN" | "MFA_REQUIRED",
  ) {
    super(message);
    this.name = "AuthorizationError";
  }
}

export async function getClaimsContext(): Promise<AuthClaimsContext | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) {
    return null;
  }

  const claims = data.claims as {
    sub: string;
    email?: string;
    aal?: "aal1" | "aal2";
    app_metadata?: { app_roles?: AppRole[] };
  };

  return {
    userId: claims.sub,
    email: claims.email ?? null,
    aal: claims.aal ?? null,
    jwtRoles: claims.app_metadata?.app_roles ?? [],
  };
}

/**
 * Page guard using getClaims(). Redirects unauthenticated visitors to /login.
 */
export async function requirePageAuth(
  nextPath: string,
): Promise<AuthClaimsContext> {
  const ctx = await getClaimsContext();
  if (!ctx) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return ctx;
}

/**
 * Server Action / Route Handler guard: verifies fresh Auth user via getUser() for sensitive operations
 * and re-checks user_roles directly in Postgres so role revocation is immediate.
 */
export async function requireDbRoles(
  allowedRoles: readonly AppRole[],
  options?: { requireAal2?: boolean; freshUser?: boolean },
): Promise<{ userId: string; email: string | null; roles: AppRole[] }> {
  const supabase = await createClient();
  const claimsCtx = await getClaimsContext();
  if (!claimsCtx) {
    throw new AuthorizationError("Authentication required.", "UNAUTHENTICATED");
  }

  if (options?.freshUser) {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      throw new AuthorizationError(
        "Active session could not be confirmed.",
        "UNAUTHENTICATED",
      );
    }
  }

  if (options?.requireAal2 && claimsCtx.aal !== "aal2") {
    throw new AuthorizationError(
      "Two-factor authentication (TOTP) is required.",
      "MFA_REQUIRED",
    );
  }

  const { data: roleRows, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", claimsCtx.userId);

  if (roleError) {
    throw new AuthorizationError("Unable to verify permissions.", "FORBIDDEN");
  }

  const dbRoles = (roleRows ?? []).map((r: { role: AppRole }) => r.role);
  const authorized = dbRoles.some((role) => allowedRoles.includes(role));

  if (!authorized) {
    throw new AuthorizationError(
      "You do not have permission to perform this action.",
      "FORBIDDEN",
    );
  }

  return {
    userId: claimsCtx.userId,
    email: claimsCtx.email,
    roles: dbRoles,
  };
}

/**
 * Page guard for /admin/** enforcing both admin role (DB-verified) and aal2 MFA.
 */
export async function requireAdminPage(
  allowedRoles: readonly AppRole[],
  currentPath: string,
): Promise<{ userId: string; email: string | null; roles: AppRole[] }> {
  const ctx = await requirePageAuth(currentPath);
  if (ctx.aal !== "aal2") {
    redirect(`/mfa-verify?next=${encodeURIComponent(currentPath)}`);
  }

  try {
    return await requireDbRoles(allowedRoles, {
      requireAal2: true,
      freshUser: false,
    });
  } catch (err) {
    if (err instanceof AuthorizationError && err.code === "MFA_REQUIRED") {
      redirect(`/mfa-verify?next=${encodeURIComponent(currentPath)}`);
    }
    redirect("/");
  }
}
