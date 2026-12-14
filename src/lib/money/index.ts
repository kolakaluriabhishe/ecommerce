/**
 * Authoritative integer-paise money & Indian GST math for DesiCart.
 * All amounts are bigint paise (INR 1.00 = 100n paise).
 * All tax/commission rates are integer basis points (18% = 1800 bps).
 */

export type Paise = bigint;

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrWholeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function toBigIntPaise(value: bigint | number | string): Paise {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new Error(`Unsafe integer paise value: ${value}`);
    }
    return BigInt(value);
  }
  return BigInt(value);
}

export function formatPaise(
  paise: bigint | number | string,
  options?: { omitZeroDecimals?: boolean },
): string {
  const amount = toBigIntPaise(paise);
  const rupees = Number(amount) / 100;
  if (options?.omitZeroDecimals && amount % 100n === 0n) {
    return inrWholeFormatter.format(rupees);
  }
  return inrFormatter.format(rupees);
}

/**
 * Deterministic HALF_UP integer division for non-negative numerators and positive denominators.
 */
export function roundHalfUp(numerator: Paise, denominator: Paise): Paise {
  if (denominator <= 0n) {
    throw new Error("Denominator must be positive.");
  }
  if (numerator < 0n) {
    return -roundHalfUp(-numerator, denominator);
  }
  return (numerator * 2n + denominator) / (2n * denominator);
}

export interface GstBreakup {
  taxablePaise: Paise;
  gstTotalPaise: Paise;
  cgstPaise: Paise;
  sgstPaise: Paise;
  igstPaise: Paise;
  isIntraState: boolean;
}

/**
 * Splits a tax-inclusive net line amount into taxable base + CGST/SGST (intra-state) or IGST (inter-state).
 */
export function splitInclusiveGst(params: {
  inclusiveNetPaise: Paise;
  gstRateBps: number;
  sellerStateCode: string;
  buyerStateCode: string;
}): GstBreakup {
  const { inclusiveNetPaise, gstRateBps, sellerStateCode, buyerStateCode } =
    params;

  if (inclusiveNetPaise < 0n) {
    throw new Error("inclusiveNetPaise cannot be negative.");
  }
  if (!Number.isInteger(gstRateBps) || gstRateBps < 0 || gstRateBps > 10000) {
    throw new Error(`Invalid gstRateBps: ${gstRateBps}`);
  }

  const rate = BigInt(gstRateBps);
  const taxablePaise = roundHalfUp(inclusiveNetPaise * 10000n, 10000n + rate);
  const gstTotalPaise = inclusiveNetPaise - taxablePaise;
  const isIntraState =
    sellerStateCode.trim().toUpperCase() ===
    buyerStateCode.trim().toUpperCase();

  if (isIntraState) {
    const cgstPaise = gstTotalPaise / 2n;
    const sgstPaise = gstTotalPaise - cgstPaise;
    return {
      taxablePaise,
      gstTotalPaise,
      cgstPaise,
      sgstPaise,
      igstPaise: 0n,
      isIntraState: true,
    };
  }

  return {
    taxablePaise,
    gstTotalPaise,
    cgstPaise: 0n,
    sgstPaise: 0n,
    igstPaise: gstTotalPaise,
    isIntraState: false,
  };
}

/**
 * Proportionally splits an order-level discount across items so the sum equals `totalDiscountPaise` to the exact paisa.
 */
export function allocateDiscountProportionally(
  itemAmountsPaise: readonly Paise[],
  totalDiscountPaise: Paise,
): Paise[] {
  if (itemAmountsPaise.length === 0) return [];
  if (totalDiscountPaise < 0n) {
    throw new Error("totalDiscountPaise cannot be negative.");
  }

  const sum = itemAmountsPaise.reduce((acc, v) => {
    if (v < 0n) throw new Error("Item amount cannot be negative.");
    return acc + v;
  }, 0n);

  if (sum === 0n || totalDiscountPaise === 0n) {
    return itemAmountsPaise.map(() => 0n);
  }

  const cappedTotal = totalDiscountPaise > sum ? sum : totalDiscountPaise;
  const allocations: Paise[] = [];
  let allocatedSoFar = 0n;

  for (let i = 0; i < itemAmountsPaise.length; i++) {
    if (i === itemAmountsPaise.length - 1) {
      const remainder = cappedTotal - allocatedSoFar;
      allocations.push(
        remainder > itemAmountsPaise[i] ? itemAmountsPaise[i] : remainder,
      );
    } else {
      const share = roundHalfUp(itemAmountsPaise[i] * cappedTotal, sum);
      const bounded = share > itemAmountsPaise[i] ? itemAmountsPaise[i] : share;
      allocations.push(bounded);
      allocatedSoFar += bounded;
    }
  }

  return allocations;
}

export function calculateDiscountPercent(
  mrpPaise: Paise,
  pricePaise: Paise,
): number {
  if (mrpPaise <= 0n || pricePaise >= mrpPaise) return 0;
  return Number(((mrpPaise - pricePaise) * 100n) / mrpPaise);
}
