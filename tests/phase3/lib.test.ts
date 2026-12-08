import { describe, expect, it } from "vitest";
import {
  buildCustomerSegments,
  buildDataBackedInsights,
  calculateOfferPricing,
  computeCampaignPerformance,
  computeSalesSummary,
  evaluateContentTrust,
  filterConsentedBroadcastRecipients,
} from "../../src/lib";
import { getBusinessPack } from "../../src/packs";
import type { CustomerDoc, ProductDoc, SaleDoc } from "../../src/types/domain";

describe("Phase 3: Pure Business Logic (Pricing, Trust, Analytics, Segmentation)", () => {
  it("calculates safe, below-target, and loss-making offers via Margin Guard", () => {
    const safe = calculateOfferPricing({
      sellingPrice: 500,
      costPrice: 200,
      offerType: "percent",
      discountValue: 10,
      minMarginPercent: 30,
    });
    expect(safe.discountedPrice).toBe(450);
    expect(safe.isMarginSafe).toBe(true);
    expect(safe.isLossMaking).toBe(false);
    expect(safe.marginWarning).toBeUndefined();

    const belowTarget = calculateOfferPricing({
      sellingPrice: 100,
      costPrice: 70,
      offerType: "percent",
      discountValue: 15,
      minMarginPercent: 25,
    });
    expect(belowTarget.discountedPrice).toBe(85);
    expect(belowTarget.isMarginSafe).toBe(false);
    expect(belowTarget.isLossMaking).toBe(false);
    expect(belowTarget.maxSafeDiscountPercent).toBeCloseTo(6.7, 1);
    expect(belowTarget.marginWarning).toContain("below your 25% safety target");

    const lossMaking = calculateOfferPricing({
      sellingPrice: 100,
      costPrice: 75,
      offerType: "percent",
      discountValue: 40,
      minMarginPercent: 20,
    });
    expect(lossMaking.discountedPrice).toBe(60);
    expect(lossMaking.isLossMaking).toBe(true);
    expect(lossMaking.unitProfitAfterDiscount).toBe(-15);
    expect(lossMaking.marginWarning).toContain("loses ₹15 per unit");
  });

  it("flags banned words, medical claims, fake urgency, excessive caps, and filters non-consented broadcast recipients", () => {
    const flagged = evaluateContentTrust({
      text: "LAST CHANCE EVER! OUR TEA CURES DIABETES AND IS CHEAP!",
      bannedWords: ["cheap"],
    });
    expect(flagged.passed).toBe(false);
    expect(flagged.warnings.map((w) => w.code)).toEqual(
      expect.arrayContaining([
        "BANNED_WORD",
        "UNSAFE_HEALTH_CLAIM",
        "FAKE_URGENCY",
        "EXCESSIVE_CAPS",
      ])
    );

    const clean = evaluateContentTrust({
      text: "Fresh hot kulhad adrak chai brewed at 4 PM. Drop by Sharma Tea Stall!",
      bannedWords: ["cheap"],
    });
    expect(clean.passed).toBe(true);
    expect(clean.warnings).toHaveLength(0);

    const customers: CustomerDoc[] = [
      {
        id: "c1",
        ownerId: "o1",
        name: "Asha",
        whatsapp: "+919800011111",
        consent: { given: true, givenAt: "2026-12-01T00:00:00.000Z", source: "in_store_qr" },
        tags: [],
        firstSeen: "2026-11-01T00:00:00.000Z",
        lastSeen: "2026-12-06T00:00:00.000Z",
        totalOrders: 5,
        totalSpend: 1600,
        createdAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-12-06T00:00:00.000Z",
      },
      {
        id: "c2",
        ownerId: "o1",
        name: "Ravi",
        whatsapp: "+919800022222",
        consent: { given: false, source: "manual_recorded" },
        tags: [],
        firstSeen: "2026-11-01T00:00:00.000Z",
        lastSeen: "2026-11-10T00:00:00.000Z",
        totalOrders: 2,
        totalSpend: 400,
        createdAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-11-10T00:00:00.000Z",
      },
    ];

    const broadcast = filterConsentedBroadcastRecipients(customers);
    expect(broadcast.eligible).toHaveLength(1);
    expect(broadcast.excludedCount).toBe(1);
    expect(broadcast.warnings[0]?.code).toBe("CONSENT_FILTER_APPLIED");
  });

  it("computes honest sales analytics, campaign ROAS, and data-backed insights", () => {
    const sales: SaleDoc[] = [
      { id: "s1", ownerId: "o1", date: "2026-12-01", productName: "Veg Thali", quantity: 5, amount: 900, channel: "walkin", source: "manual", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" },
      { id: "s2", ownerId: "o1", date: "2026-12-02", productName: "Veg Thali", quantity: 3, amount: 540, channel: "whatsapp", source: "order", createdAt: "2026-12-02T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z" },
      { id: "s3", ownerId: "o1", date: "2026-12-03", productName: "Lassi", quantity: 2, amount: 120, channel: "walkin", source: "manual", createdAt: "2026-12-03T00:00:00.000Z", updatedAt: "2026-12-03T00:00:00.000Z" },
      { id: "s4", ownerId: "o1", date: "2026-12-05", productName: "Veg Thali", quantity: 10, amount: 1800, channel: "whatsapp", source: "order", createdAt: "2026-12-05T00:00:00.000Z", updatedAt: "2026-12-05T00:00:00.000Z" },
      { id: "s5", ownerId: "o1", date: "2026-12-06", productName: "Paneer", quantity: 4, amount: 880, channel: "walkin", source: "manual", createdAt: "2026-12-06T00:00:00.000Z", updatedAt: "2026-12-06T00:00:00.000Z" },
    ];

    const summary = computeSalesSummary(sales);
    expect(summary.hasEnoughData).toBe(true);
    expect(summary.totalRevenue).toBe(4240);
    expect(summary.topProducts[0]?.productName).toBe("Veg Thali");
    expect(summary.busiestDay).toBe("Sat");
    expect(summary.quietestDay).toBe("Thu");

    const products: ProductDoc[] = [
      { id: "p1", ownerId: "o1", name: "Thin Margin Lassi", category: "Drinks", price: 50, costPrice: 45, description: "", iconKey: "cup", isBestSeller: false, soldOut: false, active: true, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" },
    ];
    const insights = buildDataBackedInsights({
      ownerId: "o1",
      period: "2026-12",
      sales,
      orders: [],
      products,
      minMarginPercent: 25,
    });
    expect(insights.some((i) => i.kind === "best_seller" && i.dataBacked)).toBe(true);
    expect(insights.some((i) => i.kind === "margin_alert")).toBe(true);

    const perf = computeCampaignPerformance("camp_1", [
      { id: "r1", ownerId: "o1", campaignId: "camp_1", date: "2026-12-05", enquiries: 20, orders: 10, revenue: 2500, spend: 500, createdAt: "2026-12-05T00:00:00.000Z", updatedAt: "2026-12-05T00:00:00.000Z" },
    ]);
    expect(perf.conversionRatePercent).toBe(50);
    expect(perf.roas).toBe(5);
  });

  it("derives real data segments from CRM history and honest ai_hypothesis segments when empty", () => {
    const pack = getBusinessPack("home_kitchen");
    const emptySegments = buildCustomerSegments({ customers: [], pack });
    expect(emptySegments.length).toBeGreaterThanOrEqual(2);
    expect(emptySegments.every((s) => s.basis === "ai_hypothesis")).toBe(true);

    const customers: CustomerDoc[] = [
      {
        id: "c1",
        ownerId: "o1",
        name: "Priya",
        whatsapp: "+919800033333",
        consent: { given: true, givenAt: "2026-11-01T00:00:00.000Z", source: "whatsapp_optin" },
        tags: ["Regular"],
        firstSeen: "2026-10-01T00:00:00.000Z",
        lastSeen: "2026-12-06T00:00:00.000Z",
        totalOrders: 6,
        totalSpend: 2100,
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-12-06T00:00:00.000Z",
      },
      {
        id: "c2",
        ownerId: "o1",
        name: "Suresh",
        whatsapp: "+919800044444",
        consent: { given: true, givenAt: "2026-10-01T00:00:00.000Z", source: "whatsapp_optin" },
        tags: [],
        firstSeen: "2026-09-01T00:00:00.000Z",
        lastSeen: "2026-10-15T00:00:00.000Z",
        totalOrders: 3,
        totalSpend: 600,
        createdAt: "2026-09-01T00:00:00.000Z",
        updatedAt: "2026-10-15T00:00:00.000Z",
      },
    ];
    const dataSegments = buildCustomerSegments({
      customers,
      pack,
      now: new Date("2026-12-07T00:00:00.000Z"),
    });
    expect(dataSegments.some((s) => s.name === "VIP Regulars" && s.basis === "data")).toBe(true);
    expect(dataSegments.some((s) => s.name === "Quiet Regulars (21+ days)" && s.basis === "data")).toBe(true);
  });
});
