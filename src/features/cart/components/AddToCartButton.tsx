"use client";

import { Heart, ShoppingCart, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  addToServerCartAction,
  toggleWishlistAction,
} from "@/features/cart/actions";
import { useGuestCartStore } from "@/features/cart/store";

export function AddToCartButton({
  listingId,
  disabled = false,
}: {
  listingId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const addGuestItem = useGuestCartStore((s) => s.addItem);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, startAction] = useTransition();

  function handleAdd(goToCheckout: boolean) {
    startAction(async () => {
      const res = await addToServerCartAction(listingId, 1);
      if (res.isGuest) {
        addGuestItem(listingId, 1);
      }
      setMessage(res.message);
      if (goToCheckout) {
        router.push("/checkout");
      }
    });
  }

  function handleWishlist() {
    startAction(async () => {
      const res = await toggleWishlistAction(listingId);
      setMessage(res.message);
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => handleAdd(false)}
          disabled={disabled || busy}
          size="lg"
          className="flex-1"
        >
          <ShoppingCart className="h-4 w-4" />
          Add to Cart
        </Button>
        <Button
          onClick={() => handleAdd(true)}
          disabled={disabled || busy}
          variant="secondary"
          size="lg"
          className="flex-1"
        >
          <Zap className="h-4 w-4" />
          Buy Now
        </Button>
        <Button
          onClick={handleWishlist}
          disabled={busy}
          variant="outline"
          size="lg"
          aria-label="Save to wishlist"
        >
          <Heart className="h-4 w-4" />
        </Button>
      </div>
      {message ? (
        <p role="status" className="text-accent text-xs font-medium">
          {message}
        </p>
      ) : null}
    </div>
  );
}
