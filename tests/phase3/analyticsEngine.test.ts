import { describe, expect, it } from "vitest";
import { buildAnalyticsCsv, computeShopAnalytics } from "../../src/utils/analyticsEngine";
import type { ShopProfile } from "../../src/types";

const BASE_SHOP: ShopProfile = {
  ownerName: "Meera",
  shopName: "Meera Spice Kitchen",
  businessType: "Bakery & Sweets",
  location: "Jaipur",
  whatYouSell: "Snacks and chai",
  timings: "9 AM - 9 PM",
  phone: "+919876543210",
  slug: "meera-spice",
  avatarUrl: "",
  loyaltyRule: "Buy 5 get 1 free",
  specialText: "Masala Chai & Samosa",
};

describe("computeShopAnalytics & buildAnalyticsCsv", () => {
  it("computes revenue, conversion, margin quadrants, and prioritized recommendations", () => {
    const snapshot = computeShopAnalytics({
      shop: BASE_SHOP,
      products: [
        {
          id: "p1",
          name: "Masala Chai",
          description: "Spiced tea",
          price: 50,
          costPrice: 15,
          emoji: "☕",
          inStock: true,
          enquiries: 20,
        },
        {
          id: "p2",
          name: "Saffron Barfi Box",
          description: "Festive box",
          price: 500,
          costPrice: 150,
          emoji: "🍮",
          inStock: true,
          enquiries: 3,
        },
        {
          id: "p3",
          name: "Butter Croissant",
          description: "Flaky pastry",
          price: 120,
          costPrice: 70,
          emoji: "🥐",
          inStock: false,
          enquiries: 10,
        },
      ],
      orders: [
        { id: "o1", customerName: "Asha", summary: "2x Chai", totalInr: 100, status: "Done" },
        { id: "o2", customerName: "Ravi", summary: "1x Barfi", totalInr: 500, status: "New" },
      ],
      customers: [
        { id: "c1", name: "Asha", tag: "VIP", whatsappOk: true, phone: "+919800000001" },
        { id: "c2", name: "Ravi", tag: "Regular", whatsappOk: false, phone: "+919800000002" },
      ],
      offers: [
        {
          id: "off1",
          title: "Croissant 50% Off",
          subtitle: "Flash",
          originalPrice: 120,
          offerPrice: 60,
          costPrice: 70,
          isSafe: false,
          lossPerUnit: 10,
          shareCaption: "Offer",
        },
      ],
      campaignPosts: [
        { id: "cp1", dayLabel: "Mon", channel: "Instagram", title: "Chai", bgClass: "bg-peach" },
      ],
      feedPosts: [],
      weekStrip: [
        { day: "Mon", status: "done", count: 1 },
        { day: "Tue", status: "today", count: 1 },
        { day: "Wed", status: "empty" },
      ],
    });

    expect(snapshot.totalEnquiries).toBe(33);
    expect(snapshot.totalOrders).toBe(2);
    expect(snapshot.totalRevenueInr).toBe(600);
    expect(snapshot.completedRevenueInr).toBe(100);
    expect(snapshot.avgOrderValueInr).toBe(300);
    expect(snapshot.conversionRatePct).toBe(6);
    expect(snapshot.whatsappOptedInCount).toBe(1);
    expect(snapshot.whatsappOptInRatePct).toBe(50);
    expect(snapshot.unsafeOfferCount).toBe(1);

    const p1 = snapshot.productRows.find((r) => r.id === "p1");
    const p2 = snapshot.productRows.find((r) => r.id === "p2");
    const p3 = snapshot.productRows.find((r) => r.id === "p3");
    expect(p1?.quadrant).toBe("Star");
    expect(p2?.quadrant).toBe("Hidden Gem");
    expect(p3?.quadrant).toBe("Needs Attention");

    expect(snapshot.hiddenGem?.id).toBe("p2");
    expect(snapshot.recommendations.map((r) => r.priority)).toContain("Margin Guard");
    expect(snapshot.recommendations.some((r) => r.targetRoute === "offers")).toBe(true);
    expect(snapshot.recommendations.some((r) => r.promoteProductName === "Saffron Barfi Box")).toBe(true);

    const csv = buildAnalyticsCsv(snapshot);
    expect(csv).toContain("Meera Spice Kitchen");
    expect(csv).toContain("Saffron Barfi Box");
    expect(csv).toContain("Hidden Gem");
  });

  it("handles empty catalogs and zero-priced items without NaN", () => {
    const emptySnapshot = computeShopAnalytics({
      shop: BASE_SHOP,
      products: [{ id: "z1", name: "Free Sample", description: "", price: 0, costPrice: 0, emoji: "✨", inStock: true, enquiries: 0 }],
      orders: [],
      customers: [],
      offers: [],
      campaignPosts: [],
      feedPosts: [],
      weekStrip: [],
    });

    expect(Number.isNaN(emptySnapshot.avgMarginPct)).toBe(false);
    expect(Number.isNaN(emptySnapshot.conversionRatePct)).toBe(false);
    expect(emptySnapshot.healthScore).toBeGreaterThanOrEqual(15);
    expect(emptySnapshot.recommendations.some((r) => r.targetRoute === "templates")).toBe(true);
  });
});
