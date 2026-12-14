"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/features/auth/actions";
import { getClaimsContext, requireDbRoles } from "@/lib/auth/guards";
import { getCourierProvider } from "@/lib/courier/provider";
import { createClient } from "@/lib/supabase/server";

export async function advanceShipmentAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in required." };

  const shipmentId = String(formData.get("shipmentId") ?? "");
  const toStatus = String(formData.get("toStatus") ?? "");
  const otp = String(formData.get("otp") ?? "").trim() || null;
  const reason = String(formData.get("reason") ?? "").trim() || null;

  if (!z.string().uuid().safeParse(shipmentId).success) {
    return { ok: false, message: "Invalid shipment ID." };
  }

  let courier: string | null = null;
  let awb: string | null = null;
  if (toStatus === "shipped") {
    const provider = getCourierProvider();
    const booked = await provider.createShipment({
      shipmentId,
      orderNo: String(formData.get("orderNo") ?? shipmentId.slice(0, 8)),
      pickupPincode: "560001",
      deliveryPincode: "400001",
      weightGrams: 500,
    });
    courier = booked.courier;
    awb = booked.awb;
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("advance_shipment_status", {
    p_shipment_id: shipmentId,
    p_to_status: toStatus,
    p_courier: courier,
    p_awb: awb,
    p_otp: otp,
    p_reason: reason,
  });

  if (error) return { ok: false, message: error.message };

  revalidatePath("/seller/orders");
  revalidatePath("/account/orders");
  revalidatePath("/delivery");
  return { ok: true, message: `Shipment updated to ${toStatus}.` };
}

export async function cancelOrderItemAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in required." };

  const itemId = String(formData.get("orderItemId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!z.string().uuid().safeParse(itemId).success || reason.length < 3) {
    return { ok: false, message: "Provide a valid cancellation reason." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_order_item", {
    p_order_item_id: itemId,
    p_reason: reason,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/account/orders");
  return { ok: true, message: "Order item cancelled." };
}

export async function requestReturnAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in required." };

  const parsed = z
    .object({
      orderItemId: z.string().uuid(),
      type: z.enum(["return", "replace", "exchange"]),
      reason: z.string().trim().min(5, "Describe the return reason"),
    })
    .safeParse({
      orderItemId: formData.get("orderItemId"),
      type: formData.get("type") ?? "return",
      reason: formData.get("reason"),
    });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid return request.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("request_return", {
    p_order_item_id: parsed.data.orderItemId,
    p_type: parsed.data.type,
    p_reason: parsed.data.reason,
    p_photos: [],
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/account/orders");
  revalidatePath("/seller/returns");
  return { ok: true, message: "Return request submitted." };
}

export async function adminCreateRefundAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireDbRoles(["super_admin", "admin_finance"], {
    requireAal2: true,
    freshUser: true,
  });

  const parsed = z
    .object({
      orderId: z.string().uuid(),
      orderItemId: z.string().uuid().optional().or(z.literal("")),
      amountPaise: z.coerce.number().int().positive(),
      reason: z.string().trim().min(3),
    })
    .safeParse({
      orderId: formData.get("orderId"),
      orderItemId: formData.get("orderItemId") ?? "",
      amountPaise: formData.get("amountPaise"),
      reason: formData.get("reason"),
    });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid refund request.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_refund", {
    p_order_id: parsed.data.orderId,
    p_order_item_id: parsed.data.orderItemId || null,
    p_amount_paise: parsed.data.amountPaise,
    p_reason: parsed.data.reason,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/finance");
  revalidatePath("/account/orders");
  return { ok: true, message: "Refund processed and ledger balanced." };
}

export async function adminGenerateSettlementAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireDbRoles(["super_admin", "admin_finance"], {
    requireAal2: true,
    freshUser: true,
  });

  const sellerId = String(formData.get("sellerId") ?? "");
  if (!z.string().uuid().safeParse(sellerId).success) {
    return { ok: false, message: "Select a valid seller ID." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("generate_settlement", {
    p_seller_id: sellerId,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/finance");
  revalidatePath("/seller/settlements");
  return { ok: true, message: "Seller settlement generated and balanced." };
}

export async function submitVerifiedReviewAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in required." };

  const parsed = z
    .object({
      orderItemId: z.string().uuid(),
      productId: z.string().uuid(),
      rating: z.coerce.number().int().min(1).max(5),
      title: z.string().trim().min(2).max(120),
      body: z.string().trim().max(2000).default(""),
    })
    .safeParse({
      orderItemId: formData.get("orderItemId"),
      productId: formData.get("productId"),
      rating: formData.get("rating"),
      title: formData.get("title"),
      body: formData.get("body") ?? "",
    });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid review.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("reviews").insert({
    order_item_id: parsed.data.orderItemId,
    product_id: parsed.data.productId,
    user_id: ctx.userId,
    rating: parsed.data.rating,
    title: parsed.data.title,
    body: parsed.data.body,
  });

  if (error) return { ok: false, message: error.message };
  updateTag("catalog:home");
  revalidatePath("/account/orders");
  return { ok: true, message: "Verified purchase review published!" };
}

export async function createTicketAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in required." };

  const parsed = z
    .object({
      subject: z.string().trim().min(4).max(150),
      category: z.string().trim().min(2),
      message: z.string().trim().min(5).max(2000),
    })
    .safeParse({
      subject: formData.get("subject"),
      category: formData.get("category"),
      message: formData.get("message"),
    });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid support ticket.",
    };
  }

  const supabase = await createClient();
  const ticketNo = `TKT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const { data: ticket, error } = await supabase
    .from("tickets")
    .insert({
      ticket_no: ticketNo,
      user_id: ctx.userId,
      subject: parsed.data.subject,
      category: parsed.data.category,
    })
    .select("id")
    .single();

  if (error || !ticket) {
    return { ok: false, message: error?.message ?? "Failed to open ticket." };
  }

  await supabase.from("ticket_messages").insert({
    ticket_id: ticket.id,
    sender_id: ctx.userId,
    body: parsed.data.message,
  });

  revalidatePath("/account/support");
  return { ok: true, message: `Support ticket ${ticketNo} created.` };
}

export async function fileGrievanceAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in required." };

  const parsed = z
    .object({
      subject: z.string().trim().min(4).max(160),
      details: z.string().trim().min(10).max(2000),
      nchReference: z.string().trim().max(80).optional(),
    })
    .safeParse({
      subject: formData.get("subject"),
      details: formData.get("details"),
      nchReference: formData.get("nchReference") || undefined,
    });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid grievance details.",
    };
  }

  const supabase = await createClient();
  const complaintNo = `GRV-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

  const { error } = await supabase.from("grievances").insert({
    complaint_no: complaintNo,
    user_id: ctx.userId,
    subject: parsed.data.subject,
    details: parsed.data.details,
    nch_reference: parsed.data.nchReference ?? null,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/account/support");
  return {
    ok: true,
    message: `Grievance registered under Complaint No: ${complaintNo}. Acknowledgement SLA: 48h, Resolution SLA: 30 days.`,
  };
}
