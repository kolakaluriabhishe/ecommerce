import { Suspense } from "react";
import { CartView } from "@/features/cart/components/CartView";
import { getClaimsContext } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

async function CartContent() {
  const ctx = await getClaimsContext();
  if (!ctx) {
    return <CartView isAuthenticated={false} initialServerItems={[]} />;
  }

  const supabase = await createClient();
  const { data: cart } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", ctx.userId)
    .maybeSingle();

  const { data: items } = cart
    ? await supabase
        .from("cart_items")
        .select("listing_id, qty")
        .eq("cart_id", cart.id)
    : { data: [] };

  return (
    <CartView
      isAuthenticated
      initialServerItems={(items ?? []).map((i) => ({
        listingId: i.listing_id,
        qty: i.qty,
      }))}
    />
  );
}

export default function CartPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Suspense
        fallback={<div className="bg-surface h-64 animate-pulse rounded-xl" />}
      >
        <CartContent />
      </Suspense>
    </div>
  );
}
