import { beforeEach, describe, expect, it } from "vitest";
import {
  buildPublicShopSnapshot,
  createInMemoryDomainRepositories,
  type DomainRepositories,
} from "../../src/repositories";
import { ConflictError, ForbiddenError } from "../../src/types/errors";

describe("Phase 2: Domain Repositories, Ownership Isolation, Slugs & Usage Ledger", () => {
  let repos: DomainRepositories;

  beforeEach(() => {
    repos = createInMemoryDomainRepositories();
  });

  it("manages user profile and blocks self-upgrading plan via updateProfile", async () => {
    const user = await repos.users.ensureUser("owner_1", {
      displayName: "Meena Sharma",
      language: "Hindi",
    });
    expect(user.plan).toBe("free");
    expect(user.onboardingDone).toBe(false);

    const updated = await repos.users.updateProfile("owner_1", {
      displayName: "Meena S.",
      onboardingDone: true,
      simpleMode: true,
      ...({ plan: "growth" } as unknown as Record<string, never>),
    });
    expect(updated.displayName).toBe("Meena S.");
    expect(updated.onboardingDone).toBe(true);
    expect(updated.plan).toBe("free"); // plan unchanged by client profile patch

    const upgraded = await repos.users.setPlanServerOnly("owner_1", "starter");
    expect(upgraded.plan).toBe("starter");
  });

  it("enforces unique slugs and owner isolation on businesses and all subcollections", async () => {
    const biz = await repos.businesses.create("owner_a", {
      packId: "snacks",
      name: "Gupta Samosa Corner",
      type: "Snacks, Chaat & Mithai",
      city: "Jaipur",
      area: "Malviya Nagar",
      description: "Hot samosas and kesar jalebi",
      tone: "Lively & Local",
      language: "Hindi",
      channels: ["whatsapp_status", "public_shop"],
      goal: "More evening family boxes",
      monthlyBudget: 5000,
      minMarginPercent: 32,
      hours: { mon: { open: "09:00", close: "21:30" } },
      isOpen: true,
      specialToday: "Hot jalebi ready!",
      slug: "gupta-samosa",
      brand: {
        primaryColor: "#E55A1C",
        preferredPhrases: ["Garama-garam"],
        bannedWords: [],
      },
      whatsappNumber: "+919876500001",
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
    });

    // Duplicate slug rejected across owners
    await expect(
      repos.businesses.create("owner_b", {
        ...biz,
        name: "Copycat Shop",
        slug: "gupta-samosa",
      })
    ).rejects.toThrow(ConflictError);

    // Owner creates product, customer, order, loyalty, subscription, sale, offer, campaign, contentItem, segment
    const product = await repos.products.create("owner_a", biz.id, {
      name: "Punjabi Samosa Plate",
      category: "Hot Fried Snacks",
      price: 40,
      costPrice: 16,
      description: "2 crisp samosas with chutney",
      iconKey: "flame",
      isBestSeller: true,
      soldOut: false,
      active: true,
    });

    const customer = await repos.customers.create("owner_a", biz.id, {
      name: "Rahul Verma",
      whatsapp: "+919900011111",
      consent: { given: true, givenAt: "2026-12-07T08:00:00.000Z", source: "in_store_qr" },
      tags: ["Regular"],
      firstSeen: "2026-11-01T08:00:00.000Z",
      lastSeen: "2026-12-07T08:00:00.000Z",
      totalOrders: 5,
      totalSpend: 450,
    });

    const order = await repos.orders.create("owner_a", biz.id, {
      customerId: customer.id,
      customerName: customer.name,
      items: [{ productId: product.id, name: product.name, qty: 2, price: 40 }],
      total: 80,
      channel: "whatsapp",
      status: "new",
      date: "2026-12-07T11:00:00.000Z",
    });
    expect(order.ownerId).toBe("owner_a");

    const loyalty = await repos.loyalty.create(
      "owner_a",
      biz.id,
      {
        customerId: customer.id,
        stamps: 4,
        target: 8,
        reward: "1 Free Samosa Plate",
        redeemedCount: 0,
      },
      customer.id
    );
    expect(loyalty.id).toBe(customer.id);

    const sub = await repos.subscriptions.create("owner_a", biz.id, {
      customerId: customer.id,
      items: [{ productId: product.id, name: product.name, qty: 1, price: 40 }],
      schedule: "weekly",
      days: ["sat", "sun"],
      cutoffTime: "16:00",
      status: "active",
      area: "Malviya Nagar",
    });
    expect(sub.schedule).toBe("weekly");

    // Cross-owner access to subcollections MUST be blocked with ForbiddenError
    await expect(repos.products.list("owner_b", biz.id)).rejects.toThrow(ForbiddenError);
    await expect(repos.products.getById("owner_b", biz.id, product.id)).rejects.toThrow(
      ForbiddenError
    );
    await expect(
      repos.orders.update("owner_b", biz.id, order.id, { status: "cancelled" })
    ).rejects.toThrow(ForbiddenError);
    await expect(
      repos.customers.delete("owner_b", biz.id, customer.id)
    ).rejects.toThrow(ForbiddenError);

    // Publish sanitised snapshot to publicShops/{slug}
    const products = await repos.products.list("owner_a", biz.id);
    const snapshot = buildPublicShopSnapshot(biz, products);
    await repos.publicShops.publishSnapshot(snapshot);

    const publicView = await repos.publicShops.getBySlug("gupta-samosa");
    expect(publicView).not.toBeNull();
    expect(publicView?.name).toBe("Gupta Samosa Corner");
    expect(publicView?.products).toHaveLength(1);
    expect("costPrice" in (publicView?.products[0] ?? {})).toBe(false);
  });

  it("tracks monthly AI quota counters per user and monthKey", async () => {
    const initial = await repos.usage.getMonthlyUsage("owner_a", "202612");
    expect(initial.id).toBe("owner_a_202612");
    expect(initial.textCalls).toBe(0);
    expect(initial.posterGenerations).toBe(0);

    await repos.usage.incrementMetric("owner_a", "textCalls", 2, "202612");
    const updated = await repos.usage.incrementMetric(
      "owner_a",
      "posterGenerations",
      1,
      "202612"
    );
    expect(updated.textCalls).toBe(2);
    expect(updated.posterGenerations).toBe(1);

    // Isolated per owner and month
    const otherOwner = await repos.usage.getMonthlyUsage("owner_b", "202612");
    expect(otherOwner.textCalls).toBe(0);
  });
});
