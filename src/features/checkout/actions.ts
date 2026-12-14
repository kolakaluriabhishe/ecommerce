"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getClaimsContext } from "@/lib/auth/guards";
import { getPaymentProvider, signMockPayment } from "@/lib/payments/provider";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const placeOrderSchema = z.object({
  addressId: z.string().uuid("Select a valid delivery address"),
  paymentMethod: z.enum(["upi", "card", "netbanking", "cod"]),
  couponCode: z.string().trim().max(40).optional(),
  idempotencyKey: z.string().min(8).max(80),
});

export async function placeOrderAction(input: {
  addressId: string;
  paymentMethod: "upi" | "card" | "netbanking" | "cod";
  couponCode?: string;
  idempotencyKey: string;
}): Promise<{
  ok: boolean;
  message: string;
  orderId?: string;
  orderNo?: string;
  paymentMethod?: string;
  gatewayOrder?: {
    provider: "razorpay" | "mock";
    providerOrderId: string;
    keyId: string;
    amountPaise: number;
    mockSignature?: string;
    mockPaymentId?: string;
  };
}> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in required." };

  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid checkout request.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("place_order", {
    p_address_id: parsed.data.addressId,
    p_payment_method: parsed.data.paymentMethod,
    p_coupon_code: parsed.data.couponCode || null,
    p_idempotency_key: parsed.data.idempotencyKey,
  });

  if (error || !data) {
    return {
      ok: false,
      message: error?.message ?? "Unable to place order.",
    };
  }

  const res = data as {
    order_id: string;
    order_no: string;
    status: string;
    grand_total_paise: number;
  };

  if (parsed.data.paymentMethod === "cod") {
    updateTag("catalog:home");
    revalidatePath("/cart");
    revalidatePath("/account/orders");
    return {
      ok: true,
      message: "COD order placed.",
      orderId: res.order_id,
      orderNo: res.order_no,
      paymentMethod: "cod",
    };
  }

  const provider = getPaymentProvider();
  const gwOrder = await provider.createOrder({
    orderId: res.order_id,
    orderNo: res.order_no,
    amountPaise: res.grand_total_paise,
  });

  const admin = createAdminClient();
  await admin
    .from("payments")
    .update({
      provider: gwOrder.provider,
      provider_order_id: gwOrder.providerOrderId,
    })
    .eq("order_id", res.order_id);

  const mockPayId =
    gwOrder.provider === "mock" ? `mock_pay_${res.order_no}` : undefined;
  const mockSignature =
    gwOrder.provider === "mock" && mockPayId
      ? signMockPayment(gwOrder.providerOrderId, mockPayId)
      : undefined;

  return {
    ok: true,
    message: "Order reserved for 15 minutes. Complete payment.",
    orderId: res.order_id,
    orderNo: res.order_no,
    paymentMethod: parsed.data.paymentMethod,
    gatewayOrder: {
      provider: gwOrder.provider,
      providerOrderId: gwOrder.providerOrderId,
      keyId: gwOrder.keyId,
      amountPaise: gwOrder.amountPaise,
      mockPaymentId: mockPayId,
      mockSignature,
    },
  };
}

export async function verifyCheckoutPaymentAction(input: {
  orderId: string;
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}): Promise<{ ok: boolean; message: string }> {
  const ctx = await getClaimsContext();
  if (!ctx) return { ok: false, message: "Sign in required." };

  const provider = getPaymentProvider();
  const valid = provider.verifyCheckoutSignature({
    providerOrderId: input.providerOrderId,
    providerPaymentId: input.providerPaymentId,
    signature: input.signature,
  });

  if (!valid) {
    return { ok: false, message: "Payment signature verification failed." };
  }

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("id, user_id, grand_total_paise")
    .eq("id", input.orderId)
    .single();

  if (!order || order.user_id !== ctx.userId) {
    return { ok: false, message: "Order not found." };
  }

  const { data, error } = await admin.rpc("confirm_payment", {
    p_provider: provider.name,
    p_provider_order_id: input.providerOrderId,
    p_provider_payment_id: input.providerPaymentId,
    p_provider_event_id: `checkout_${input.providerPaymentId}`,
    p_amount_paise: order.grand_total_paise,
    p_payload: { source: "checkout_verify" },
  });

  if (error) return { ok: false, message: error.message };

  const res = data as { status?: string } | null;
  if (res?.status === "refund_required") {
    await provider.refundPayment({
      providerPaymentId: input.providerPaymentId,
      amountPaise: order.grand_total_paise,
    });
    return {
      ok: false,
      message:
        "Reservation expired before payment completed and stock sold out. Automatic refund initiated.",
    };
  }

  updateTag("catalog:home");
  revalidatePath("/account/orders");
  revalidatePath("/cart");
  return { ok: true, message: "Payment confirmed!" };
}
