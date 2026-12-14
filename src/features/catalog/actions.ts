"use server";

import { z } from "zod";
import { getClaimsContext } from "@/lib/auth/guards";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/);

export interface PincodeCheckResult {
  ok: boolean;
  serviceable: boolean;
  codAvailable: boolean;
  city?: string;
  stateCode?: string;
  etaText?: string;
  message: string;
}

export async function checkPincodeServiceabilityAction(
  pincode: string,
): Promise<PincodeCheckResult> {
  const parsed = pincodeSchema.safeParse(pincode);
  if (!parsed.success) {
    return {
      ok: false,
      serviceable: false,
      codAvailable: false,
      message: "Enter a valid 6-digit Indian PIN code.",
    };
  }

  const supabase = createPublicClient();
  const { data } = await supabase
    .from("serviceable_pincodes")
    .select("*")
    .eq("pincode", parsed.data)
    .maybeSingle();

  if (!data || !data.is_serviceable) {
    return {
      ok: true,
      serviceable: false,
      codAvailable: false,
      message: `Delivery not yet serviceable at PIN ${parsed.data}.`,
    };
  }

  return {
    ok: true,
    serviceable: true,
    codAvailable: data.cod_available,
    city: data.city,
    stateCode: data.state_code,
    etaText: `Delivery in ${data.delivery_days_min}–${data.delivery_days_max} days`,
    message: `Deliverable to ${data.city}, ${data.state_code} in ${data.delivery_days_min}–${data.delivery_days_max} days${
      data.cod_available ? " • Cash on Delivery available" : " • Prepaid only"
    }.`,
  };
}

export async function toggleStockAlertAction(
  listingId: string,
): Promise<{ ok: boolean; message: string }> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in to set a stock alert." };

  const supabase = await createClient();
  const { error } = await supabase.from("stock_alerts").upsert(
    {
      user_id: ctx.userId,
      listing_id: listingId,
      is_active: true,
    },
    { onConflict: "user_id,listing_id" },
  );

  if (error) return { ok: false, message: error.message };
  return { ok: true, message: "We will notify you when back in stock." };
}

export async function setPriceAlertAction(
  listingId: string,
  targetPricePaise: number,
): Promise<{ ok: boolean; message: string }> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in to set a price-drop alert." };
  if (!Number.isInteger(targetPricePaise) || targetPricePaise <= 0) {
    return { ok: false, message: "Enter a valid target price." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("price_alerts").upsert(
    {
      user_id: ctx.userId,
      listing_id: listingId,
      target_price_paise: targetPricePaise,
      is_active: true,
    },
    { onConflict: "user_id,listing_id" },
  );

  if (error) return { ok: false, message: error.message };
  return { ok: true, message: "Price-drop alert saved." };
}
