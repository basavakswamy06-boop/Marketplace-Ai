import { describe, expect, it } from "vitest";
import {
  buildPublicShopSnapshot,
  normalizeFirestoreValue,
  stripUndefinedDeep,
} from "../../src/repositories";
import type { BusinessDoc, ProductDoc } from "../../src/types/domain";

function makeSampleBusiness(overrides?: Partial<BusinessDoc>): BusinessDoc {
  return {
    id: "biz_1",
    ownerId: "owner_secret_uid",
    packId: "bakery",
    name: "Asha's Fresh Bakes",
    type: "Bakery & Cake Shop",
    city: "Pune",
    area: "Kothrud",
    description: "Eggless cakes and warm puffs baked daily.",
    tone: "Warm & Celebratory",
    language: "English",
    channels: ["whatsapp_status", "instagram", "public_shop"],
    goal: "More cake pre-orders",
    monthlyBudget: 15000,
    minMarginPercent: 38,
    hours: {
      mon: { open: "08:30", close: "21:00" },
    },
    isOpen: true,
    specialToday: "Fresh Dutch Truffle Pastries out at 4 PM",
    slug: "ashas-fresh-bakes",
    brand: {
      primaryColor: "#E55A1C",
      logoUrl: "https://storage.googleapis.com/marketmate/logo.png",
      preferredPhrases: ["100% Eggless"],
      bannedWords: ["cheap", "freebie"],
    },
    whatsappNumber: "+919876543210",
    publicFields: {
      showHours: true,
      showWhatsapp: true,
      showArea: true,
      showCity: true,
      showSpecialToday: true,
      showPrices: true,
      showLogo: true,
      showDescription: true,
    },
    createdAt: "2026-12-01T08:00:00.000Z",
    updatedAt: "2026-12-07T08:00:00.000Z",
    ...overrides,
  };
}

function makeSampleProducts(): ProductDoc[] {
  return [
    {
      id: "prod_1",
      ownerId: "owner_secret_uid",
      name: "Dutch Truffle Cake (500g)",
      category: "Celebration Cakes",
      price: 550,
      costPrice: 240,
      description: "Rich chocolate sponge.",
      iconKey: "cake",
      isBestSeller: true,
      soldOut: false,
      active: true,
      createdAt: "2026-12-01T08:00:00.000Z",
      updatedAt: "2026-12-07T08:00:00.000Z",
    },
    {
      id: "prod_2",
      ownerId: "owner_secret_uid",
      name: "Veg Masala Puff",
      category: "Savory Puffs",
      price: 35,
      costPrice: 12,
      description: "Crispy golden puff.",
      iconKey: "flame",
      isBestSeller: false,
      soldOut: true,
      active: true,
      createdAt: "2026-12-01T08:00:00.000Z",
      updatedAt: "2026-12-07T08:00:00.000Z",
    },
    {
      id: "prod_hidden",
      ownerId: "owner_secret_uid",
      name: "Draft Secret Cake",
      category: "Celebration Cakes",
      price: 999,
      costPrice: 300,
      description: "Internal test item.",
      iconKey: "cake",
      isBestSeller: false,
      soldOut: false,
      active: false,
      createdAt: "2026-12-01T08:00:00.000Z",
      updatedAt: "2026-12-07T08:00:00.000Z",
    },
  ];
}

describe("Phase 2: Sanitised PublicShopSnapshot Projection & Converters", () => {
  it("excludes all private business and product fields and filters inactive products", () => {
    const business = makeSampleBusiness();
    const products = makeSampleProducts();

    const snapshot = buildPublicShopSnapshot(
      business,
      products,
      new Date("2026-12-07T12:00:00.000Z")
    );

    expect(snapshot.slug).toBe("ashas-fresh-bakes");
    expect(snapshot.name).toBe("Asha's Fresh Bakes");
    expect(snapshot.isOpen).toBe(true);
    expect(snapshot.products).toHaveLength(2);
    expect(snapshot.products.map((p) => p.id)).toEqual(["prod_1", "prod_2"]);
    expect(snapshot.products[0].price).toBe(550);
    expect(snapshot.products[1].soldOut).toBe(true);

    // Ensure ZERO private fields ever appear in serialized public snapshot
    const serialized = JSON.stringify(snapshot);
    expect(serialized).not.toContain("owner_secret_uid");
    expect(serialized).not.toContain("costPrice");
    expect(serialized).not.toContain("monthlyBudget");
    expect(serialized).not.toContain("minMarginPercent");
    expect(serialized).not.toContain("bannedWords");
    expect(serialized).not.toContain("Draft Secret Cake");
  });

  it("strictly respects publicFields visibility flags", () => {
    const business = makeSampleBusiness({
      publicFields: {
        showHours: false,
        showWhatsapp: false,
        showArea: false,
        showCity: false,
        showSpecialToday: false,
        showPrices: false,
        showLogo: false,
        showDescription: false,
      },
    });

    const snapshot = buildPublicShopSnapshot(business, makeSampleProducts());

    expect(snapshot.hours).toBeUndefined();
    expect(snapshot.whatsappNumber).toBeUndefined();
    expect(snapshot.area).toBeUndefined();
    expect(snapshot.city).toBeUndefined();
    expect(snapshot.specialToday).toBeUndefined();
    expect(snapshot.logoUrl).toBeUndefined();
    expect(snapshot.description).toBeUndefined();
    expect(snapshot.products[0].price).toBeUndefined();
  });

  it("normalizes Firestore Timestamp-like values and strips undefined keys recursively", () => {
    const fakeTimestamp = {
      toDate: () => new Date("2026-12-07T09:30:00.000Z"),
    };

    const normalized = normalizeFirestoreValue({
      createdAt: fakeTimestamp,
      nested: { updatedAt: fakeTimestamp, missing: undefined },
    }) as Record<string, unknown>;

    expect(normalized).toEqual({
      createdAt: "2026-12-07T09:30:00.000Z",
      nested: { updatedAt: "2026-12-07T09:30:00.000Z" },
    });

    const stripped = stripUndefinedDeep({
      a: 1,
      b: undefined,
      c: { d: "ok", e: undefined },
    });
    expect(stripped).toEqual({ a: 1, c: { d: "ok" } });
  });
});
