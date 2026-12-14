"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getClaimsContext } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

const cartItemSchema = z.object({
  listingId: z.string().uuid(),
  qty: z.number().int().min(1).max(20),
});

export interface QuoteResponse {
  items: {
    listing_id: string;
    seller_id: string;
    seller_name: string;
    title: string;
    slug: string;
    sku: string;
    qty: number;
    available_stock: number;
    mrp_paise: number;
    unit_price_paise: number;
    line_total_paise: number;
  }[];
  mrp_total_paise: number;
  seller_discount_paise: number;
  subtotal_paise: number;
  coupon_discount_paise: number;
  delivery_fee_paise: number;
  tax_total_paise: number;
  grand_total_paise: number;
  serviceable: boolean;
  cod_available: boolean;
  coupon_error: string | null;
}

export async function quoteCartAction(params: {
  items: { listingId: string; qty: number }[];
  pincode?: string;
  couponCode?: string;
}): Promise<QuoteResponse> {
  const validItems = z.array(cartItemSchema).safeParse(params.items);
  const payload = validItems.success
    ? validItems.data.map((i) => ({ listing_id: i.listingId, qty: i.qty }))
    : [];

  const supabase = await createClient();
  const { data } = await supabase.rpc("quote_cart", {
    p_items: payload,
    p_pincode: params.pincode?.trim() || null,
    p_coupon_code: params.couponCode?.trim() || null,
  });

  return (
    (data as unknown as QuoteResponse) ?? {
      items: [],
      mrp_total_paise: 0,
      seller_discount_paise: 0,
      subtotal_paise: 0,
      coupon_discount_paise: 0,
      delivery_fee_paise: 0,
      tax_total_paise: 0,
      grand_total_paise: 0,
      serviceable: true,
      cod_available: true,
      coupon_error: null,
    }
  );
}

export async function addToServerCartAction(
  listingId: string,
  qty = 1,
): Promise<{ ok: boolean; isGuest?: boolean; message: string }> {
  const parsed = cartItemSchema.safeParse({ listingId, qty });
  if (!parsed.success) {
    return { ok: false, message: "Invalid cart item." };
  }

  const ctx = await getClaimsContext();
  if (!ctx) {
    return { ok: true, isGuest: true, message: "Added to guest cart." };
  }

  const supabase = await createClient();
  await supabase.rpc("merge_guest_cart", {
    p_items: [{ listing_id: parsed.data.listingId, qty: parsed.data.qty }],
  });

  revalidatePath("/cart");
  return { ok: true, isGuest: false, message: "Added to cart." };
}

export async function mergeGuestCartAction(
  items: { listingId: string; qty: number }[],
): Promise<void> {
  const ctx = await getClaimsContext();
  if (!ctx || items.length === 0) return;

  const valid = z.array(cartItemSchema).safeParse(items);
  if (!valid.success) return;

  const supabase = await createClient();
  await supabase.rpc("merge_guest_cart", {
    p_items: valid.data.map((i) => ({ listing_id: i.listingId, qty: i.qty })),
  });
  revalidatePath("/cart");
}

export async function updateServerCartQtyAction(
  listingId: string,
  qty: number,
): Promise<void> {
  const ctx = await getClaimsContext();
  if (!ctx) return;

  const supabase = await createClient();
  const { data: cart } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (!cart) return;

  if (qty <= 0) {
    await supabase
      .from("cart_items")
      .delete()
      .eq("cart_id", cart.id)
      .eq("listing_id", listingId);
  } else {
    await supabase
      .from("cart_items")
      .update({ qty: Math.min(20, qty) })
      .eq("cart_id", cart.id)
      .eq("listing_id", listingId);
  }
  revalidatePath("/cart");
}

export async function saveForLaterAction(listingId: string): Promise<void> {
  const ctx = await getClaimsContext();
  if (!ctx) return;

  const supabase = await createClient();
  await supabase
    .from("saved_items")
    .upsert(
      { user_id: ctx.userId, listing_id: listingId },
      { onConflict: "user_id,listing_id" },
    );
  await updateServerCartQtyAction(listingId, 0);
  revalidatePath("/cart");
}

export async function toggleWishlistAction(
  listingId: string,
): Promise<{ ok: boolean; message: string }> {
  const ctx = await getClaimsContext();
  if (!ctx) {
    return { ok: false, message: "Sign in to save items to your wishlist." };
  }

  const supabase = await createClient();
  let { data: wl } = await supabase
    .from("wishlists")
    .select("id")
    .eq("user_id", ctx.userId)
    .eq("is_default", true)
    .maybeSingle();

  if (!wl) {
    const { data: created } = await supabase
      .from("wishlists")
      .insert({
        user_id: ctx.userId,
        name: "Saved Favorites",
        is_default: true,
      })
      .select("id")
      .single();
    wl = created;
  }

  if (!wl) return { ok: false, message: "Could not access wishlist." };

  const { data: existing } = await supabase
    .from("wishlist_items")
    .select("id")
    .eq("wishlist_id", wl.id)
    .eq("listing_id", listingId)
    .maybeSingle();

  if (existing) {
    await supabase.from("wishlist_items").delete().eq("id", existing.id);
    revalidatePath("/account/wishlists");
    return { ok: true, message: "Removed from wishlist." };
  }

  await supabase
    .from("wishlist_items")
    .insert({ wishlist_id: wl.id, listing_id: listingId });
  revalidatePath("/account/wishlists");
  return { ok: true, message: "Added to wishlist." };
}
