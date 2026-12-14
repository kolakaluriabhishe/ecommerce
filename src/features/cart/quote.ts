import {
  allocateDiscountProportionally,
  roundHalfUp,
  splitInclusiveGst,
  type Paise,
} from "@/lib/money";

export interface QuoteLineInput {
  listingId: string;
  sellerId: string;
  sellerStateCode: string;
  qty: number;
  mrpPaise: Paise;
  unitPricePaise: Paise;
  gstRateBps: number;
}

export interface CouponInput {
  type: "percent_bps" | "fixed_paise";
  value: number;
  minOrderPaise: Paise;
  maxDiscountPaise: Paise | null;
}

export interface ComputedQuoteLine extends QuoteLineInput {
  lineNetPaise: Paise;
  couponDiscountPaise: Paise;
  coinDiscountPaise: Paise;
  finalNetPaise: Paise;
  taxablePaise: Paise;
  cgstPaise: Paise;
  sgstPaise: Paise;
  igstPaise: Paise;
}

export interface AuthoritativeQuote {
  lines: ComputedQuoteLine[];
  mrpTotalPaise: Paise;
  sellerDiscountPaise: Paise;
  subtotalPaise: Paise;
  couponDiscountPaise: Paise;
  coinDiscountPaise: Paise;
  deliveryFeePaise: Paise;
  taxTotalPaise: Paise;
  grandTotalPaise: Paise;
}

export function computeOrderQuote(params: {
  items: QuoteLineInput[];
  buyerStateCode: string;
  coupon?: CouponInput | null;
  coinDiscountPaise?: Paise;
  deliveryFeePaise?: Paise;
}): AuthoritativeQuote {
  const {
    items,
    buyerStateCode,
    coupon = null,
    coinDiscountPaise = 0n,
    deliveryFeePaise = 0n,
  } = params;

  const mrpTotalPaise = items.reduce(
    (s, i) => s + i.mrpPaise * BigInt(i.qty),
    0n,
  );
  const subtotalPaise = items.reduce(
    (s, i) => s + i.unitPricePaise * BigInt(i.qty),
    0n,
  );
  const sellerDiscountPaise = mrpTotalPaise - subtotalPaise;

  let couponDiscountPaise = 0n;
  if (coupon && subtotalPaise >= coupon.minOrderPaise) {
    if (coupon.type === "percent_bps") {
      couponDiscountPaise = roundHalfUp(
        subtotalPaise * BigInt(coupon.value),
        10000n,
      );
    } else {
      couponDiscountPaise = BigInt(coupon.value);
    }
    if (coupon.maxDiscountPaise !== null) {
      couponDiscountPaise =
        couponDiscountPaise > coupon.maxDiscountPaise
          ? coupon.maxDiscountPaise
          : couponDiscountPaise;
    }
    if (couponDiscountPaise > subtotalPaise) {
      couponDiscountPaise = subtotalPaise;
    }
  }

  const lineNetAmounts = items.map((i) => i.unitPricePaise * BigInt(i.qty));
  const couponAllocations = allocateDiscountProportionally(
    lineNetAmounts,
    couponDiscountPaise,
  );

  const afterCouponAmounts = lineNetAmounts.map(
    (amt, idx) => amt - (couponAllocations[idx] ?? 0n),
  );
  const afterCouponTotal = afterCouponAmounts.reduce((a, b) => a + b, 0n);
  const cappedCoinDiscount =
    coinDiscountPaise > afterCouponTotal ? afterCouponTotal : coinDiscountPaise;
  const coinAllocations = allocateDiscountProportionally(
    afterCouponAmounts,
    cappedCoinDiscount,
  );

  let taxTotalPaise = 0n;
  const lines: ComputedQuoteLine[] = items.map((item, idx) => {
    const lineNetPaise = lineNetAmounts[idx] ?? 0n;
    const cDisc = couponAllocations[idx] ?? 0n;
    const coinDisc = coinAllocations[idx] ?? 0n;
    const finalNetPaise = lineNetPaise - cDisc - coinDisc;
    const gst = splitInclusiveGst({
      inclusiveNetPaise: finalNetPaise,
      gstRateBps: item.gstRateBps,
      sellerStateCode: item.sellerStateCode,
      buyerStateCode,
    });
    taxTotalPaise += gst.gstTotalPaise;

    return {
      ...item,
      lineNetPaise,
      couponDiscountPaise: cDisc,
      coinDiscountPaise: coinDisc,
      finalNetPaise,
      taxablePaise: gst.taxablePaise,
      cgstPaise: gst.cgstPaise,
      sgstPaise: gst.sgstPaise,
      igstPaise: gst.igstPaise,
    };
  });

  const grandTotalPaise =
    subtotalPaise - couponDiscountPaise - cappedCoinDiscount + deliveryFeePaise;

  return {
    lines,
    mrpTotalPaise,
    sellerDiscountPaise,
    subtotalPaise,
    couponDiscountPaise,
    coinDiscountPaise: cappedCoinDiscount,
    deliveryFeePaise,
    taxTotalPaise,
    grandTotalPaise,
  };
}
