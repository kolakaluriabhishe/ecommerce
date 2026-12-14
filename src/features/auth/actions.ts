"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  addressSchema,
  dataRequestSchema,
  loginSchema,
  magicLinkSchema,
  profileUpdateSchema,
  signupSchema,
} from "@/features/auth/schemas";
import { getClaimsContext } from "@/lib/auth/guards";
import { sanitizeNextUrl } from "@/lib/auth/redirect";
import { getPublicEnv } from "@/lib/env";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  ok: boolean;
  message: string;
}

async function getClientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function signInWithPasswordAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ip = await getClientIp();
  const rl = checkRateLimit({
    key: `login:${ip}`,
    limit: 15,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      message: `Too many login attempts. Retry in ${rl.retryAfterSec}s.`,
    };
  }

  const turnstileOk = await verifyTurnstileToken(
    formData.get("cf-turnstile-response") as string | null,
    ip,
  );
  if (!turnstileOk) {
    return { ok: false, message: "CAPTCHA verification failed." };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid credentials.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  const nextUrl = sanitizeNextUrl(parsed.data.next, "/account");
  revalidatePath("/", "layout");
  redirect(nextUrl);
}

export async function signUpAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ip = await getClientIp();
  const rl = checkRateLimit({
    key: `signup:${ip}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      message: `Too many sign-up attempts. Retry in ${rl.retryAfterSec}s.`,
    };
  }

  const turnstileOk = await verifyTurnstileToken(
    formData.get("cf-turnstile-response") as string | null,
    ip,
  );
  if (!turnstileOk) {
    return { ok: false, message: "CAPTCHA verification failed." };
  }

  const parsed = signupSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    acceptTerms: formData.get("acceptTerms") === "on",
    marketingConsent: formData.get("marketingConsent") === "on",
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ?? "Invalid registration details.",
    };
  }

  const env = getPublicEnv();
  const supabase = await createClient();
  const nextUrl = sanitizeNextUrl(parsed.data.next, "/account");

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/confirm?next=${encodeURIComponent(nextUrl)}`,
    },
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  if (data.user && data.session) {
    await supabase.from("consents").upsert([
      {
        user_id: data.user.id,
        purpose: "terms_privacy",
        granted: true,
        version: "v1",
      },
      {
        user_id: data.user.id,
        purpose: "marketing_email",
        granted: parsed.data.marketingConsent,
        version: "v1",
      },
    ]);
    revalidatePath("/", "layout");
    redirect(nextUrl);
  }

  return {
    ok: true,
    message:
      "Check your email inbox for a verification link to activate your DesiCart account.",
  };
}

export async function sendMagicLinkAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ip = await getClientIp();
  const rl = checkRateLimit({
    key: `magic:${ip}`,
    limit: 5,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      message: `Please wait ${rl.retryAfterSec}s before requesting another link.`,
    };
  }

  const parsed = magicLinkSchema.safeParse({
    email: formData.get("email"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid email.",
    };
  }

  const env = getPublicEnv();
  const nextUrl = sanitizeNextUrl(parsed.data.next, "/account");
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/confirm?next=${encodeURIComponent(nextUrl)}`,
    },
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message: "Magic sign-in link sent. Check your inbox.",
  };
}

export async function requestPasswordResetAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = magicLinkSchema.safeParse({ email });
  if (!parsed.success) {
    return { ok: false, message: "Enter a valid email address." };
  }

  const env = getPublicEnv();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${env.NEXT_PUBLIC_APP_URL}/reset-password`,
    },
  );

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message: "If an account exists, a password reset email has been sent.",
  };
}

export async function updatePasswordAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8 || password.length > 128) {
    return {
      ok: false,
      message: "Password must be between 8 and 128 characters.",
    };
  }

  const supabase = await createClient();
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    return {
      ok: false,
      message: "Please sign in again before changing password.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { ok: false, message: error.message };
  }

  return { ok: true, message: "Password updated successfully." };
}

export async function updateProfileAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const claims = await getClaimsContext();
  if (!claims) {
    return { ok: false, message: "Sign in required." };
  }

  const parsed = profileUpdateSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone") ?? "",
    locale: formData.get("locale") ?? "en-IN",
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid profile data.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone || null,
      locale: parsed.data.locale,
    })
    .eq("id", claims.userId);

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/account");
  return { ok: true, message: "Profile saved." };
}

export async function saveAddressAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const claims = await getClaimsContext();
  if (!claims) {
    return { ok: false, message: "Sign in required." };
  }

  const parsed = addressSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone"),
    line1: formData.get("line1"),
    line2: formData.get("line2") ?? "",
    landmark: formData.get("landmark") ?? "",
    city: formData.get("city"),
    stateCode: formData.get("stateCode"),
    pincode: formData.get("pincode"),
    type: formData.get("type") ?? "home",
    isDefault: formData.get("isDefault") === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid address.",
    };
  }

  const supabase = await createClient();
  const addressId = String(formData.get("addressId") ?? "").trim();

  if (parsed.data.isDefault) {
    await supabase
      .from("addresses")
      .update({ is_default: false })
      .eq("user_id", claims.userId)
      .eq("is_default", true);
  }

  const payload = {
    user_id: claims.userId,
    name: parsed.data.name,
    phone: parsed.data.phone,
    line1: parsed.data.line1,
    line2: parsed.data.line2 || null,
    landmark: parsed.data.landmark || null,
    city: parsed.data.city,
    state_code: parsed.data.stateCode,
    pincode: parsed.data.pincode,
    type: parsed.data.type,
    is_default: parsed.data.isDefault,
  };

  const { error } = addressId
    ? await supabase
        .from("addresses")
        .update(payload)
        .eq("id", addressId)
        .eq("user_id", claims.userId)
    : await supabase.from("addresses").insert(payload);

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/account/addresses");
  return { ok: true, message: "Address saved." };
}

export async function deleteAddressAction(
  addressId: string,
): Promise<ActionResult> {
  const claims = await getClaimsContext();
  if (!claims) return { ok: false, message: "Sign in required." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", addressId)
    .eq("user_id", claims.userId);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/account/addresses");
  return { ok: true, message: "Address deleted." };
}

export async function updateConsentAction(
  purpose:
    "marketing_email" | "marketing_sms" | "abandoned_cart" | "own_brand_promo",
  granted: boolean,
): Promise<ActionResult> {
  const claims = await getClaimsContext();
  if (!claims) return { ok: false, message: "Sign in required." };

  const supabase = await createClient();
  const { error } = await supabase.from("consents").upsert(
    {
      user_id: claims.userId,
      purpose,
      granted,
      version: "v1",
      at: new Date().toISOString(),
    },
    { onConflict: "user_id,purpose" },
  );

  if (error) return { ok: false, message: error.message };
  revalidatePath("/account/privacy");
  return { ok: true, message: "Consent preference updated." };
}

export async function submitDataRequestAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    return { ok: false, message: "Please sign in again." };
  }

  const parsed = dataRequestSchema.safeParse({
    type: formData.get("type"),
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid request.",
    };
  }

  const { error } = await supabase.from("data_requests").insert({
    user_id: userData.user.id,
    type: parsed.data.type,
    notes: parsed.data.notes ?? null,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/account/privacy");
  return {
    ok: true,
    message:
      "Data request recorded. Legal invoice/tax records remain retained as required by Indian law.",
  };
}

export async function signOutAllDevicesAction(): Promise<void> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    await supabase.auth.signOut({ scope: "global" });
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
