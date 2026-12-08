import { describe, expect, it } from "vitest";
import {
  INITIAL_CUSTOMERS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_SHOP,
} from "../../src/data/sampleData";
import {
  COMPETITOR_COMPARISON,
  EXPANSION_ROADMAP,
  SMB_BENEFITS,
  TARGET_CUSTOMER_SEGMENTS_B2B,
  buildTailoredCampaignPlan,
  deriveCustomerGroupInsights,
  recommendSafePromotionalOffers,
  suggestCampaignImprovements,
  summarizeCampaignResults,
} from "../../src/utils/marketingAdvisor";
import {
  detectBusinessTypeFromText,
  parseOnboardingTranscriptLocally,
} from "../../src/utils/onboardingVoiceParser";

describe("Phase 6: MarketMate AI Marketing Advisor & Problem Statement Alignment", () => {
  it("generates multi-day campaigns tailored to a specific product and target audience", () => {
    const product = INITIAL_PRODUCTS[0];
    const posts = buildTailoredCampaignPlan({
      shop: INITIAL_SHOP,
      product,
      targetAudience: "Nearby Walk-In Neighbours",
      goal: "Boost Weekend Sales",
      channelFocus: "Omnichannel",
      days: 4,
    });

    expect(posts).toHaveLength(4);
    for (const post of posts) {
      expect(post.targetAudience).toBe("Nearby Walk-In Neighbours");
      expect(post.productName).toBe(product.name);
      expect(post.caption).toContain(INITIAL_SHOP.shopName);
      expect(post.caption).toContain("₹");
    }

    const waOnly = buildTailoredCampaignPlan({
      shop: INITIAL_SHOP,
      product,
      targetAudience: "Repeat Regulars",
      goal: "Win Back Quiet Regulars",
      channelFocus: "WhatsApp",
      days: 3,
    });
    expect(waOnly).toHaveLength(3);
    expect(waOnly.every((p) => p.channel === "WhatsApp")).toBe(true);
  });

  it("identifies potential customer groups with channels, timing, and revenue potential", () => {
    const segments = deriveCustomerGroupInsights({
      shop: INITIAL_SHOP,
      customers: INITIAL_CUSTOMERS,
      orders: INITIAL_ORDERS,
      products: INITIAL_PRODUCTS,
    });

    expect(segments.length).toBeGreaterThanOrEqual(4);
    const names = segments.map((s) => s.name);
    expect(names).toContain("Repeat Regulars");
    expect(names).toContain("Nearby Walk-In Neighbours");
    expect(names).toContain("WhatsApp Broadcast Ready");
    for (const seg of segments) {
      expect(seg.estimatedRevenueInr).toBeGreaterThan(0);
      expect(seg.recommendedOffer.length).toBeGreaterThan(5);
      expect(seg.bestTime.length).toBeGreaterThan(3);
    }
  });

  it("recommends promotional offers and discounts while strictly protecting profit margins", () => {
    const recommendations = recommendSafePromotionalOffers({
      shop: INITIAL_SHOP,
      products: INITIAL_PRODUCTS,
      minMarginPct: 18,
    });

    expect(recommendations.length).toBeGreaterThanOrEqual(2);
    for (const rec of recommendations) {
      expect(rec.offerPrice).toBeLessThan(rec.originalPrice);
      expect(rec.offerPrice).toBeGreaterThan(rec.costPrice);
      expect(rec.profitPerUnit).toBe(rec.offerPrice - rec.costPrice);
      expect(rec.profitPerUnit).toBeGreaterThan(0);
      expect(rec.shareCaption).toContain(INITIAL_SHOP.shopName);
    }
  });

  it("summarizes campaign results and suggests actionable improvements for weak metrics", () => {
    const results = [
      {
        id: "r1",
        campaignTitle: "Cold Coffee Reel",
        channel: "Instagram" as const,
        targetAudience: "Nearby Walk-In Neighbours",
        impressions: 1000,
        enquiries: 20, // 2% CTR -> triggers low CTR fix
        orders: 3, // 15% conv -> triggers conversion fix
        revenueInr: 540,
        spendInr: 400, // 1.35x ROAS -> triggers low ROAS fix
        recordedAt: "2026-12-07",
      },
    ];

    const overview = summarizeCampaignResults(results);
    expect(overview.ctrPct).toBe(2);
    expect(overview.conversionRatePct).toBe(15);
    expect(overview.roas).toBe(1.4);
    expect(overview.netProfitContributionInr).toBe(140);

    const suggestions = suggestCampaignImprovements(results);
    const ids = suggestions.map((s) => s.id);
    expect(ids).toContain("imp-low-ctr");
    expect(ids).toContain("imp-low-conv");
    expect(ids).toContain("imp-low-roas");
    expect(ids).toContain("imp-scale-winner");
  });

  it("provides empty-state improvement guidance when no campaign results exist yet", () => {
    const emptySuggestions = suggestCampaignImprovements([]);
    expect(emptySuggestions).toHaveLength(1);
    expect(emptySuggestions[0].id).toBe("imp-log-first");
  });

  it("parses spoken business onboarding transcripts cleanly into shop profiles and products", () => {
    const parsed = parseOnboardingTranscriptLocally(
      "My name is Ramesh, my shop is Sunrise Bakery in Jayanagar Bengaluru, we sell chocolate cake ₹350, butter puffs ₹45"
    );
    expect(parsed.ownerName).toBe("Ramesh");
    expect(parsed.shopName).toContain("Sunrise Bakery");
    expect(parsed.businessType).toBe("Bakery & Sweets");
    expect(parsed.products.length).toBeGreaterThanOrEqual(1);
    expect(detectBusinessTypeFromText("south indian dosa cafe")).toBe("Restaurant");
  });

  it("exposes complete business requirements data for target customers, benefits, competitors, and expansion", () => {
    expect(TARGET_CUSTOMER_SEGMENTS_B2B.length).toBeGreaterThanOrEqual(3);
    expect(SMB_BENEFITS.length).toBeGreaterThanOrEqual(4);
    expect(COMPETITOR_COMPARISON.length).toBeGreaterThanOrEqual(5);
    expect(EXPANSION_ROADMAP.length).toBeGreaterThanOrEqual(4);
  });
});
