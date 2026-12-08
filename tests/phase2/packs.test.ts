import { describe, expect, it } from "vitest";
import {
  confirmCustomPackDraft,
  generateCustomPackDraft,
  getBusinessPack,
  hasEmphasisedModule,
  listBusinessPacks,
  resolveEffectivePack,
} from "../../src/packs";
import { BUSINESS_PACK_IDS } from "../../src/types/domain";
import { ValidationError } from "../../src/types/errors";

describe("Phase 2: Business Packs Registry & Custom 'other' Pack AI", () => {
  it("provides complete, valid configurations for all 8 business types", () => {
    const packs = listBusinessPacks();
    expect(packs).toHaveLength(8);
    expect(packs.map((p) => p.id)).toEqual([...BUSINESS_PACK_IDS]);

    for (const pack of packs) {
      expect(pack.labels.displayName.length).toBeGreaterThan(2);
      expect(pack.labels.itemSingular.length).toBeGreaterThan(1);
      expect(pack.defaultCategories.length).toBeGreaterThanOrEqual(2);
      expect(pack.sampleProducts.length).toBeGreaterThanOrEqual(3);
      for (const product of pack.sampleProducts) {
        expect(product.price).toBeGreaterThan(0);
        expect(product.costPrice).toBeLessThanOrEqual(product.price);
      }
      expect(pack.suggestedOfferTypes.length).toBeGreaterThanOrEqual(2);
      expect(pack.bestPostingTimes.length).toBeGreaterThanOrEqual(2);
      expect(pack.relevantFestivals.length).toBeGreaterThanOrEqual(2);
      expect(pack.exampleVoiceCommands.length).toBeGreaterThanOrEqual(3);
      expect(pack.defaultChannels.length).toBeGreaterThanOrEqual(2);
      expect(pack.toneDefaults.primary.length).toBeGreaterThan(2);
      expect(pack.emphasisedModules.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("encodes domain-specific emphasised modules inside packs rather than code branches", () => {
    expect(hasEmphasisedModule(getBusinessPack("home_kitchen"), "subscriptions")).toBe(true);
    expect(hasEmphasisedModule(getBusinessPack("bakery"), "pre_orders")).toBe(true);
    expect(hasEmphasisedModule(getBusinessPack("flowers"), "pre_orders")).toBe(true);
    expect(hasEmphasisedModule(getBusinessPack("pan_tea"), "loyalty_stamps")).toBe(true);
    expect(hasEmphasisedModule(getBusinessPack("grocery"), "whatsapp_reorder")).toBe(true);
    expect(getBusinessPack("other").requiresCustomGeneration).toBe(true);
  });

  it("generates and validates an AI custom pack draft for 'other' businesses and resolves it after confirmation", async () => {
    const fakeAiJson = JSON.stringify({
      businessTypeName: "Ladies Tailoring Boutique",
      labels: {
        displayName: "Tailoring Boutique",
        tagline: "Fill stitching slots and festive blouse pre-bookings",
        itemSingular: "outfit",
        itemPlural: "outfits",
        catalogTitle: "Stitching & Alteration Rates",
        orderActionLabel: "Book Fitting",
        customerSingular: "client",
        dailySpecialLabel: "Express Slot Open",
        soldOutLabel: "Slots Full",
      },
      defaultCategories: ["Blouse Stitching", "Salwar Suits", "Alterations"],
      defaultMinMarginPercent: 40,
      sampleProducts: [
        {
          name: "Designer Lining Blouse",
          category: "Blouse Stitching",
          price: 850,
          costPrice: 280,
          description: "Custom-fitted festive blouse with tassels and piping.",
          iconKey: "scissors",
          isBestSeller: true,
        },
        {
          name: "Salwar Suit Stitching",
          category: "Salwar Suits",
          price: 950,
          costPrice: 300,
          description: "Complete kurta and bottom tailored to measurements.",
          iconKey: "sparkles",
          isBestSeller: false,
        },
        {
          name: "Same-Day Saree Fall & Pico",
          category: "Alterations",
          price: 150,
          costPrice: 40,
          description: "Neat matching cotton fall and pico finished same day.",
          iconKey: "star",
          isBestSeller: false,
        },
      ],
      suggestedOfferTypes: [
        {
          type: "festival",
          titleTemplate: "Book Festive Blouses 15 Days Early — Free Pico",
          description: "Beat wedding and Diwali rush with early slots.",
          recommendedDiscountPercent: 10,
        },
        {
          type: "referral",
          titleTemplate: "Refer a Friend — ₹100 Off Next Stitching",
          description: "Grow word-of-mouth within nearby housing societies.",
        },
      ],
      bestPostingTimes: [
        {
          slot: "mid_morning",
          windowLabel: "10:30 AM – 12:00 PM",
          reason: "Homemakers and shoppers plan boutique visits.",
          channels: ["whatsapp_status", "instagram"],
        },
        {
          slot: "evening",
          windowLabel: "6:00 PM – 8:00 PM",
          reason: "Working women browse festive designs after office.",
          channels: ["instagram", "whatsapp_broadcast"],
        },
      ],
      relevantFestivals: [
        { name: "Diwali & Karwa Chauth", timingHint: "Oct–Nov", promoAngle: "Early festive blouse slots before tailor rush" },
        { name: "Wedding Season", timingHint: "Nov–Feb", promoAngle: "Bridal family stitching packages" },
      ],
      exampleVoiceCommands: [
        "Announce 5 festive blouse stitching slots left before Diwali",
        "Make a WhatsApp status for same-day saree fall and pico",
        "Create a referral offer for our boutique regulars",
      ],
      defaultChannels: ["whatsapp_status", "instagram", "public_shop"],
      toneDefaults: {
        primary: "Warm & Stylish",
        alternatives: ["Festive", "Boutique Elegant"],
        sampleGreeting: "Custom-fitted with care!",
        writingGuidance: "Highlight neat finishing, on-time delivery dates, and early festival slot booking.",
      },
      emphasisedModules: ["pre_orders", "quick_catalog", "festival_hampers"],
    });

    const result = await generateCustomPackDraft(
      {
        description: "Ladies tailoring and designer blouse stitching boutique in Indiranagar.",
        city: "Bengaluru",
        language: "English",
      },
      {
        rawGenerator: async () => fakeAiJson,
        now: () => new Date("2026-12-07T10:00:00.000Z"),
      }
    );

    expect(result.warnings).toHaveLength(0);
    expect(result.draft.generatedByAI).toBe(true);
    expect(result.draft.confirmedByOwner).toBe(false);
    expect(result.draft.businessTypeName).toBe("Ladies Tailoring Boutique");

    const confirmed = confirmCustomPackDraft(result.draft);
    expect(confirmed.confirmedByOwner).toBe(true);

    const effective = resolveEffectivePack({
      packId: "other",
      customPack: confirmed,
    });
    expect(effective.requiresCustomGeneration).toBe(false);
    expect(effective.labels.displayName).toBe("Tailoring Boutique");
    expect(hasEmphasisedModule(effective, "pre_orders")).toBe(true);
  });

  it("falls back safely with warning when AI returns invalid JSON or is unavailable", async () => {
    const malformedResult = await generateCustomPackDraft(
      { description: "Neighbourhood pet grooming and dog bath service at home." },
      { rawGenerator: async () => "{not valid json" }
    );
    expect(malformedResult.draft.generatedByAI).toBe(false);
    expect(malformedResult.draft.confirmedByOwner).toBe(false);
    expect(malformedResult.warnings).toHaveLength(1);
    expect(malformedResult.draft.sampleProducts.length).toBeGreaterThanOrEqual(3);

    const noKeyResult = await generateCustomPackDraft({
      description: "Mobile screen repair and phone accessories kiosk near metro.",
    });
    expect(noKeyResult.draft.generatedByAI).toBe(false);
    expect(noKeyResult.warnings[0]?.code).toBe("AI_FALLBACK_USED");
  });

  it("rejects too-short descriptions when generating an 'other' pack draft", async () => {
    await expect(
      generateCustomPackDraft({ description: "shop" })
    ).rejects.toThrow(ValidationError);
  });
});
