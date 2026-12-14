"use server";

import { revalidatePath, updateTag } from "next/cache";
import type { ActionResult } from "@/features/auth/actions";
import {
  createBrandSchema,
  createCategorySchema,
  moderateListingSchema,
  reviewSellerSchema,
} from "@/features/admin/schemas";
import { requireDbRoles } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export async function reviewSellerKycAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireDbRoles(["super_admin", "admin_finance"], {
    requireAal2: true,
    freshUser: true,
  });

  const parsed = reviewSellerSchema.safeParse({
    sellerId: formData.get("sellerId"),
    kycStatus: formData.get("kycStatus"),
    status: formData.get("status"),
    reason: formData.get("reason") ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ?? "Invalid seller review input.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_review_seller", {
    p_seller_id: parsed.data.sellerId,
    p_kyc_status: parsed.data.kycStatus,
    p_status: parsed.data.status,
    p_reason: parsed.data.reason ?? null,
  });

  if (error) return { ok: false, message: error.message };

  updateTag("catalog:home");
  revalidatePath("/admin/sellers");
  return { ok: true, message: "Seller KYC decision recorded." };
}

export async function moderateListingAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireDbRoles(["super_admin", "admin_catalog"], {
    requireAal2: true,
    freshUser: true,
  });

  const parsed = moderateListingSchema.safeParse({
    listingId: formData.get("listingId"),
    listingStatus: formData.get("listingStatus"),
    productStatus: formData.get("productStatus") || undefined,
    reason: formData.get("reason") ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid moderation input.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_moderate_listing", {
    p_listing_id: parsed.data.listingId,
    p_listing_status: parsed.data.listingStatus,
    p_product_status: parsed.data.productStatus ?? null,
    p_reason: parsed.data.reason ?? null,
  });

  if (error) return { ok: false, message: error.message };

  updateTag("catalog:home");
  revalidatePath("/admin/catalog");
  return { ok: true, message: "Listing moderation status updated." };
}

export async function createCategoryAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireDbRoles(["super_admin", "admin_catalog"], {
    requireAal2: true,
    freshUser: true,
  });

  const parsed = createCategorySchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    parentId: formData.get("parentId") ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid category.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("categories").insert({
    name: parsed.data.name,
    slug: parsed.data.slug,
    parent_id: parsed.data.parentId || null,
    path: parsed.data.slug,
  });

  if (error) return { ok: false, message: error.message };

  updateTag("catalog:home");
  revalidatePath("/admin/catalog");
  return { ok: true, message: "Category created." };
}

export async function createBrandAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireDbRoles(["super_admin", "admin_catalog"], {
    requireAal2: true,
    freshUser: true,
  });

  const parsed = createBrandSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid brand.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("brands").insert({
    name: parsed.data.name,
    slug: parsed.data.slug,
    is_verified: true,
  });

  if (error) return { ok: false, message: error.message };

  updateTag("catalog:home");
  revalidatePath("/admin/catalog");
  return { ok: true, message: "Brand created." };
}
