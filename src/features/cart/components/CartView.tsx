"use client";

import { Bookmark, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  mergeGuestCartAction,
  quoteCartAction,
  saveForLaterAction,
  updateServerCartQtyAction,
  type QuoteResponse,
} from "@/features/cart/actions";
import { useGuestCartStore } from "@/features/cart/store";
import { formatPaise } from "@/lib/money";

export function CartView({
  isAuthenticated,
  initialServerItems,
}: {
  isAuthenticated: boolean;
  initialServerItems: { listingId: string; qty: number }[];
}) {
  const guestItems = useGuestCartStore((s) => s.items);
  const setGuestQty = useGuestCartStore((s) => s.setQty);
  const removeGuestItem = useGuestCartStore((s) => s.removeItem);
  const clearGuestCart = useGuestCartStore((s) => s.clear);

  const [serverItems, setServerItems] = useState(initialServerItems);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | undefined>();
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [busy, startTransition] = useTransition();

  const activeItems = isAuthenticated ? serverItems : guestItems;

  useEffect(() => {
    if (isAuthenticated && guestItems.length > 0) {
      startTransition(async () => {
        await mergeGuestCartAction(guestItems);
        clearGuestCart();
        window.location.reload();
      });
    }
  }, [isAuthenticated, guestItems, clearGuestCart]);

  useEffect(() => {
    let cancelled = false;
    async function loadQuote() {
      const q = await quoteCartAction({
        items: activeItems,
        couponCode: appliedCoupon,
      });
      if (!cancelled) setQuote(q);
    }
    loadQuote();
    return () => {
      cancelled = true;
    };
  }, [activeItems, appliedCoupon]);

  function handleQtyChange(listingId: string, nextQty: number) {
    if (!isAuthenticated) {
      setGuestQty(listingId, nextQty);
      return;
    }
    setServerItems((prev) =>
      nextQty <= 0
        ? prev.filter((i) => i.listingId !== listingId)
        : prev.map((i) =>
            i.listingId === listingId ? { ...i, qty: nextQty } : i,
          ),
    );
    startTransition(async () => {
      await updateServerCartQtyAction(listingId, nextQty);
    });
  }

  if (activeItems.length === 0) {
    return (
      <EmptyState
        title="Your DesiCart bag is empty"
        description="Explore verified Indian sellers and add items to your cart."
        icon={<ShoppingBag className="h-6 w-6" />}
        action={
          <Link
            href="/search"
            className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg"
          >
            Start Shopping
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-fg">
          Shopping Cart ({activeItems.length})
        </h1>

        {quote?.items.map((item) => (
          <Card
            key={item.listing_id}
            className="flex flex-wrap items-center justify-between gap-4 p-4"
          >
            <div className="space-y-1">
              <Link
                href={`/p/${item.slug}`}
                className="text-sm font-bold text-fg hover:text-primary"
              >
                {item.title}
              </Link>
              <p className="text-xs text-fg-muted">
                Seller: {item.seller_name} • SKU: {item.sku}
              </p>
              {item.available_stock < item.qty ? (
                <Badge variant="danger">
                  Only {item.available_stock} available
                </Badge>
              ) : null}
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center rounded-lg border border-border">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Decrease quantity"
                  disabled={busy}
                  onClick={() => handleQtyChange(item.listing_id, item.qty - 1)}
                >
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <span className="w-8 text-center text-xs font-bold">
                  {item.qty}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Increase quantity"
                  disabled={busy || item.qty >= 20}
                  onClick={() => handleQtyChange(item.listing_id, item.qty + 1)}
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="text-right font-mono text-sm font-bold text-fg">
                {formatPaise(item.line_total_paise)}
              </div>

              {isAuthenticated ? (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Save for later"
                  onClick={() =>
                    startTransition(() => saveForLaterAction(item.listing_id))
                  }
                >
                  <Bookmark className="h-4 w-4" />
                </Button>
              ) : null}

              <Button
                size="icon"
                variant="ghost"
                aria-label="Remove item"
                onClick={() =>
                  isAuthenticated
                    ? handleQtyChange(item.listing_id, 0)
                    : removeGuestItem(item.listing_id)
                }
              >
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Card className="h-fit space-y-4 p-5">
        <h2 className="text-lg font-bold text-fg">Price Summary</h2>
        <div className="flex gap-2">
          <Input
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            placeholder="Coupon code"
            aria-label="Coupon code"
          />
          <Button
            variant="outline"
            onClick={() => setAppliedCoupon(couponInput.trim() || undefined)}
          >
            Apply
          </Button>
        </div>
        {quote?.coupon_error ? (
          <p className="text-xs text-danger">{quote.coupon_error}</p>
        ) : null}

        <dl className="space-y-2 border-t border-border pt-3 text-xs">
          <div className="flex justify-between">
            <dt className="text-fg-muted">Total MRP</dt>
            <dd className="font-mono">
              {formatPaise(quote?.mrp_total_paise ?? 0)}
            </dd>
          </div>
          <div className="flex justify-between text-success">
            <dt>Seller Discount</dt>
            <dd className="font-mono">
              −{formatPaise(quote?.seller_discount_paise ?? 0)}
            </dd>
          </div>
          {(quote?.coupon_discount_paise ?? 0) > 0 ? (
            <div className="flex justify-between text-success">
              <dt>Coupon Discount</dt>
              <dd className="font-mono">
                −{formatPaise(quote?.coupon_discount_paise ?? 0)}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt className="text-fg-muted">Delivery Fee</dt>
            <dd className="font-mono">
              {quote?.delivery_fee_paise === 0
                ? "FREE"
                : formatPaise(quote?.delivery_fee_paise ?? 0)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-border pt-2 text-sm font-extrabold text-fg">
            <dt>Total Payable (incl. GST)</dt>
            <dd className="font-mono">
              {formatPaise(quote?.grand_total_paise ?? 0)}
            </dd>
          </div>
        </dl>

        <Link
          href={isAuthenticated ? "/checkout" : "/login?next=%2Fcheckout"}
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
        >
          {isAuthenticated ? "Proceed to Checkout" : "Sign in to Checkout"}
        </Link>
      </Card>
    </div>
  );
}
