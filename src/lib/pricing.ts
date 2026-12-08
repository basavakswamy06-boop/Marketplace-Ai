import type { OfferType } from "../types/domain";
import { BadRequestError } from "../types/errors";

export interface OfferPricingInput {
  sellingPrice: number;
  costPrice?: number;
  offerType: OfferType;
  /** Percentage (0-100) for percent/first_order/festival, or flat currency amount when discountMode === "flat". */
  discountValue: number;
  discountMode?: "percent" | "flat";
  minMarginPercent: number;
}

export interface OfferPricingResult {
  originalPrice: number;
  discountAmount: number;
  discountedPrice: number;
  unitProfitAfterDiscount: number | null;
  marginAfterDiscount: number | null;
  isMarginSafe: boolean;
  isLossMaking: boolean;
  maxSafeDiscountPercent: number | null;
  marginWarning?: string;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundPercent(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Pure deterministic Margin Guard for all shop offers.
 * Prevents shop owners from accidentally running loss-making discounts and recommends
 * the highest discount that still protects `minMarginPercent`.
 */
export function calculateOfferPricing(input: OfferPricingInput): OfferPricingResult {
  const { sellingPrice, costPrice, discountValue, minMarginPercent } = input;
  const mode = input.discountMode ?? "percent";

  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) {
    throw new BadRequestError("Selling price must be greater than zero.");
  }
  if (!Number.isFinite(discountValue) || discountValue < 0) {
    throw new BadRequestError("Discount value cannot be negative.");
  }
  if (costPrice !== undefined && (!Number.isFinite(costPrice) || costPrice < 0)) {
    throw new BadRequestError("Cost price cannot be negative.");
  }

  let discountAmount: number;
  if (mode === "percent") {
    if (discountValue > 95) {
      throw new BadRequestError("Percentage discount cannot exceed 95%.");
    }
    discountAmount = roundCurrency((sellingPrice * discountValue) / 100);
  } else {
    if (discountValue >= sellingPrice) {
      throw new BadRequestError("Flat discount must be smaller than the selling price.");
    }
    discountAmount = roundCurrency(discountValue);
  }

  const discountedPrice = roundCurrency(Math.max(0, sellingPrice - discountAmount));

  if (costPrice === undefined) {
    return {
      originalPrice: sellingPrice,
      discountAmount,
      discountedPrice,
      unitProfitAfterDiscount: null,
      marginAfterDiscount: null,
      isMarginSafe: true,
      isLossMaking: false,
      maxSafeDiscountPercent: null,
      marginWarning:
        "Add a cost price for this product to verify your profit margin before sharing.",
    };
  }

  const unitProfitAfterDiscount = roundCurrency(discountedPrice - costPrice);
  const marginAfterDiscount =
    discountedPrice > 0
      ? roundPercent((unitProfitAfterDiscount / discountedPrice) * 100)
      : -100;

  // Solve for minimum price P such that (P - cost) / P >= minMargin / 100
  // => P >= cost / (1 - minMargin/100)
  let maxSafeDiscountPercent: number | null = null;
  if (minMarginPercent < 100) {
    const minSafePrice = costPrice / (1 - minMarginPercent / 100);
    if (minSafePrice >= sellingPrice) {
      maxSafeDiscountPercent = 0;
    } else {
      maxSafeDiscountPercent = roundPercent(
        Math.max(0, ((sellingPrice - minSafePrice) / sellingPrice) * 100)
      );
    }
  }

  const isLossMaking = unitProfitAfterDiscount < 0;
  const isMarginSafe = !isLossMaking && marginAfterDiscount >= minMarginPercent;

  let marginWarning: string | undefined;
  if (isLossMaking) {
    const loss = Math.abs(unitProfitAfterDiscount);
    marginWarning = `Warning: This offer loses ₹${loss} per unit (cost ₹${costPrice} > offer price ₹${discountedPrice}).${
      maxSafeDiscountPercent !== null
        ? ` Maximum safe discount is ${maxSafeDiscountPercent}%.`
        : ""
    }`;
  } else if (!isMarginSafe) {
    marginWarning = `Margin drops to ${marginAfterDiscount}%, below your ${minMarginPercent}% safety target.${
      maxSafeDiscountPercent !== null
        ? ` Try up to ${maxSafeDiscountPercent}% off to protect profits.`
        : ""
    }`;
  }

  return {
    originalPrice: sellingPrice,
    discountAmount,
    discountedPrice,
    unitProfitAfterDiscount,
    marginAfterDiscount,
    isMarginSafe,
    isLossMaking,
    maxSafeDiscountPercent,
    marginWarning,
  };
}
