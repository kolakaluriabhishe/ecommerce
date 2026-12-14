"use server";

import { revalidatePath, updateTag } from "next/cache";
import type { ActionResult } from "@/features/auth/actions";
import {
  createListingSchema,
  inventoryAdjustSchema,
  parseCsvListings,
  sellerOnboardingSchema,
} from "@/features/seller/schemas";
import { getClaimsContext } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export async function submitSellerOnboardingAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    return { ok: false, message: "Please sign in first." };
  }

  const parsed = sellerOnboardingSchema.safeParse({
    legalName: formData.get("legalName"),
    displayName: formData.get("displayName"),
    slug: formData.get("slug"),
    gstin: formData.get("gstin"),
    msmeNo: formData.get("msmeNo") ?? "",
    panMasked: formData.get("panMasked"),
    supportEmail: formData.get("supportEmail"),
    supportWebsite: formData.get("supportWebsite") ?? "",
    accountHolder: formData.get("accountHolder"),
    accountNoMasked: formData.get("accountNoMasked"),
    ifsc: formData.get("ifsc"),
    pickupLabel: formData.get("pickupLabel") || "Primary Warehouse",
    contactName: formData.get("contactName"),
    phone: formData.get("phone"),
    line1: formData.get("line1"),
    city: formData.get("city"),
    stateCode: formData.get("stateCode"),
    pincode: formData.get("pincode"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid onboarding details.",
    };
  }

  const d = parsed.data;
  const { data: seller, error: sellerErr } = await supabase
    .from("sellers")
    .insert({
      owner_id: userData.user.id,
      legal_name: d.legalName,
      display_name: d.displayName,
      slug: d.slug,
      gstin: d.gstin,
      msme_no: d.msmeNo || null,
      pan_masked: d.panMasked,
    })
    .select("id")
    .single();

  if (sellerErr || !seller) {
    return {
      ok: false,
      message: sellerErr?.message ?? "Could not create seller application.",
    };
  }

  await supabase
    .from("seller_public_profiles")
    .update({
      support_email: d.supportEmail,
      support_website: d.supportWebsite || null,
    })
    .eq("seller_id", seller.id);

  const { error: bankErr } = await supabase
    .from("seller_bank_accounts")
    .insert({
      seller_id: seller.id,
      account_holder: d.accountHolder,
      account_no_masked: d.accountNoMasked,
      ifsc: d.ifsc,
      is_primary: true,
    });

  if (bankErr) {
    return { ok: false, message: bankErr.message };
  }

  const { error: locErr } = await supabase.from("pickup_locations").insert({
    seller_id: seller.id,
    label: d.pickupLabel,
    contact_name: d.contactName,
    phone: d.phone,
    line1: d.line1,
    city: d.city,
    state_code: d.stateCode,
    pincode: d.pincode,
    is_default: true,
  });

  if (locErr) {
    return { ok: false, message: locErr.message };
  }

  const docPath = String(formData.get("gstDocPath") ?? "").trim();
  if (docPath) {
    await supabase.from("seller_documents").insert({
      seller_id: seller.id,
      doc_type: "gstin",
      storage_path: docPath,
    });
  }

  revalidatePath("/seller");
  return {
    ok: true,
    message:
      "Seller application submitted. An admin with MFA will review your KYC.",
  };
}

export async function createListingAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in required." };

  const parsed = createListingSchema.safeParse({
    sellerId: formData.get("sellerId"),
    existingVariantId: formData.get("existingVariantId") ?? "",
    categoryId: formData.get("categoryId") || undefined,
    brandId: formData.get("brandId") || undefined,
    title: formData.get("title") || undefined,
    description: formData.get("description") || undefined,
    countryOfOrigin: formData.get("countryOfOrigin") || "IN",
    importerDetails: formData.get("importerDetails") ?? "",
    warranty: formData.get("warranty") ?? "",
    variantOptionsJson: formData.get("variantOptionsJson") || "{}",
    sku: formData.get("sku"),
    mrpPaise: formData.get("mrpPaise"),
    pricePaise: formData.get("pricePaise"),
    gstRateBps: formData.get("gstRateBps"),
    hsn: formData.get("hsn"),
    dispatchDays: formData.get("dispatchDays") ?? 2,
    initialStock: formData.get("initialStock") ?? 0,
    locationId: formData.get("locationId"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid listing fields.",
    };
  }

  const d = parsed.data;
  const supabase = await createClient();

  let variantId = d.existingVariantId || "";

  if (!variantId) {
    if (!d.categoryId || !d.brandId || !d.title) {
      return {
        ok: false,
        message:
          "Category, brand, and product title are required for a new product.",
      };
    }

    let optionsObj: Record<string, string> = {};
    try {
      optionsObj = JSON.parse(d.variantOptionsJson) as Record<string, string>;
    } catch {
      return { ok: false, message: "Variant options must be valid JSON." };
    }

    const slug = `${toSlug(d.title)}-${crypto.randomUUID().slice(0, 6)}`;
    const { data: prod, error: prodErr } = await supabase
      .from("products")
      .insert({
        category_id: d.categoryId,
        brand_id: d.brandId,
        proposed_by_seller_id: d.sellerId,
        title: d.title,
        slug,
        description: d.description ?? "",
        country_of_origin: d.countryOfOrigin,
        importer_details: d.importerDetails || null,
        warranty: d.warranty || null,
      })
      .select("id")
      .single();

    if (prodErr || !prod) {
      return {
        ok: false,
        message: prodErr?.message ?? "Failed to create product.",
      };
    }

    const { data: variant, error: varErr } = await supabase
      .from("product_variants")
      .insert({
        product_id: prod.id,
        options: optionsObj,
      })
      .select("id")
      .single();

    if (varErr || !variant) {
      return {
        ok: false,
        message: varErr?.message ?? "Failed to create variant.",
      };
    }
    variantId = variant.id;
  }

  const { data: listing, error: listErr } = await supabase
    .from("listings")
    .insert({
      seller_id: d.sellerId,
      variant_id: variantId,
      sku: d.sku,
      mrp_paise: d.mrpPaise,
      price_paise: d.pricePaise,
      gst_rate_bps: d.gstRateBps,
      hsn: d.hsn,
      dispatch_days: d.dispatchDays,
    })
    .select("id")
    .single();

  if (listErr || !listing) {
    return {
      ok: false,
      message: listErr?.message ?? "Failed to create listing.",
    };
  }

  const { data: inv, error: invErr } = await supabase
    .from("inventory")
    .insert({
      listing_id: listing.id,
      location_id: d.locationId,
      on_hand: d.initialStock,
    })
    .select("id")
    .single();

  if (!invErr && inv && d.initialStock > 0) {
    await supabase.from("inventory_movements").insert({
      inventory_id: inv.id,
      delta_on_hand: d.initialStock,
      reason: "initial_listing_stock",
      actor_id: ctx.userId,
    });
  }

  updateTag("catalog:home");
  revalidatePath("/seller/catalog");
  return {
    ok: true,
    message: "Listing submitted for admin moderation.",
  };
}

export async function adjustInventoryAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in required." };

  const parsed = inventoryAdjustSchema.safeParse({
    inventoryId: formData.get("inventoryId"),
    onHand: formData.get("onHand"),
    lowStockAt: formData.get("lowStockAt"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid stock values.",
    };
  }

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("inventory")
    .select("on_hand, reserved")
    .eq("id", parsed.data.inventoryId)
    .single();

  if (!current) return { ok: false, message: "Inventory record not found." };
  if (parsed.data.onHand < current.reserved) {
    return {
      ok: false,
      message: `On-hand stock cannot be lower than reserved (${current.reserved}).`,
    };
  }

  const { error } = await supabase
    .from("inventory")
    .update({
      on_hand: parsed.data.onHand,
      low_stock_at: parsed.data.lowStockAt,
    })
    .eq("id", parsed.data.inventoryId);

  if (error) return { ok: false, message: error.message };

  await supabase.from("inventory_movements").insert({
    inventory_id: parsed.data.inventoryId,
    delta_on_hand: parsed.data.onHand - current.on_hand,
    reason: parsed.data.reason,
    actor_id: ctx.userId,
  });

  updateTag("catalog:home");
  revalidatePath("/seller/inventory");
  return { ok: true, message: "Inventory updated." };
}

export async function bulkUploadListingsAction(
  sellerId: string,
  locationId: string,
  csvText: string,
): Promise<{
  createdCount: number;
  errors: { row: number; message: string }[];
}> {
  const ctx = await getClaimsContext();
  if (!ctx) {
    return {
      createdCount: 0,
      errors: [{ row: 0, message: "Sign in required." }],
    };
  }

  const parsed = parseCsvListings(csvText);
  const supabase = await createClient();
  const errors = [...parsed.errors];
  let createdCount = 0;

  for (let idx = 0; idx < parsed.rows.length; idx++) {
    const row = parsed.rows[idx];
    const [{ data: cat }, { data: brand }] = await Promise.all([
      supabase
        .from("categories")
        .select("id")
        .eq("slug", row.categorySlug)
        .maybeSingle(),
      supabase
        .from("brands")
        .select("id")
        .eq("slug", row.brandSlug)
        .maybeSingle(),
    ]);

    if (!cat || !brand) {
      errors.push({
        row: idx + 2,
        message: `Unknown category "${row.categorySlug}" or brand "${row.brandSlug}".`,
      });
      continue;
    }

    const { data: prod, error: prodErr } = await supabase
      .from("products")
      .insert({
        category_id: cat.id,
        brand_id: brand.id,
        proposed_by_seller_id: sellerId,
        title: row.title,
        slug: `${toSlug(row.title)}-${crypto.randomUUID().slice(0, 6)}`,
        country_of_origin: row.countryOfOrigin,
        importer_details: row.importerDetails || null,
      })
      .select("id")
      .single();

    if (prodErr || !prod) {
      errors.push({
        row: idx + 2,
        message: prodErr?.message ?? "Product insert failed.",
      });
      continue;
    }

    const { data: variant } = await supabase
      .from("product_variants")
      .insert({ product_id: prod.id, options: {} })
      .select("id")
      .single();

    if (!variant) continue;

    const { data: listing, error: listErr } = await supabase
      .from("listings")
      .insert({
        seller_id: sellerId,
        variant_id: variant.id,
        sku: row.sku,
        mrp_paise: row.mrpPaise,
        price_paise: row.pricePaise,
        gst_rate_bps: row.gstRateBps,
        hsn: row.hsn,
      })
      .select("id")
      .single();

    if (listErr || !listing) {
      errors.push({
        row: idx + 2,
        message: listErr?.message ?? "Listing insert failed.",
      });
      continue;
    }

    await supabase.from("inventory").insert({
      listing_id: listing.id,
      location_id: locationId,
      on_hand: row.stock,
    });
    createdCount += 1;
  }

  updateTag("catalog:home");
  revalidatePath("/seller/catalog");
  return { createdCount, errors };
}
