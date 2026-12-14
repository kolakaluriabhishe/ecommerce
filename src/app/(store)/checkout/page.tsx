import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { quoteCartAction } from "@/features/cart/actions";
import { CheckoutClient } from "@/features/checkout/components/CheckoutClient";
import { requirePageAuth } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function CheckoutContent() {
  const ctx = await requirePageAuth("/checkout");
  const supabase = await createClient();

  const [{ data: addresses }, { data: cart }] = await Promise.all([
    supabase
      .from("addresses")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("is_default", { ascending: false }),
    supabase
      .from("carts")
      .select("id")
      .eq("user_id", ctx.userId)
      .maybeSingle(),
  ]);

  const { data: cartItems } = cart
    ? await supabase
        .from("cart_items")
        .select("listing_id, qty")
        .eq("cart_id", cart.id)
    : { data: [] };

  if (!cartItems || cartItems.length === 0) {
    return (
      <EmptyState
        title="Nothing to checkout"
        description="Your cart is currently empty."
        action={
          <Link
            href="/search"
            className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg"
          >
            Browse Products
          </Link>
        }
      />
    );
  }

  const quote = await quoteCartAction({
    items: cartItems.map((i) => ({ listingId: i.listing_id, qty: i.qty })),
    pincode: addresses?.[0]?.pincode,
  });

  return (
    <CheckoutClient
      addresses={addresses ?? []}
      initialGrandTotalPaise={quote.grand_total_paise}
    />
  );
}

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold text-fg">Checkout</h1>
      <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-surface" />}>
        <CheckoutContent />
      </Suspense>
    </div>
  );
}
