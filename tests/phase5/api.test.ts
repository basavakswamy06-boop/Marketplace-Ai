import request from "supertest";
import { describe, expect, it } from "vitest";
import { loadEnv } from "../../src/config/env";
import type { IdTokenVerifier } from "../../src/middleware/auth";
import { createInMemoryDomainRepositories } from "../../src/repositories";
import { createApp } from "../../src/server/createApp";

const testVerifier: IdTokenVerifier = async (token) => {
  if (token === "token-owner-a") {
    return { uid: "owner_a", email: "asha@example.com", emailVerified: true };
  }
  if (token === "token-owner-b") {
    return { uid: "owner_b", email: "other@example.com", emailVerified: true };
  }
  throw new Error("Invalid token");
};

function createTestServer() {
  const config = loadEnv({ NODE_ENV: "test", PORT: "3000", LOG_LEVEL: "silent" });
  const repos = createInMemoryDomainRepositories();
  return createApp({
    config,
    repos,
    tokenVerifier: testVerifier,
    includeLegacyFrontendRoutes: false,
    globalRateLimitMax: 500,
    userRateLimitMax: 500,
    aiRateLimitMax: 100,
  });
}

describe("Phase 5: Full End-to-End MarketMate AI REST API", () => {
  it("runs complete shop lifecycle: packs -> onboarding -> public shop privacy -> margin guard -> orders -> loyalty -> AI -> isolation", async () => {
    const app = createTestServer();

    // 1. Public business pack catalog returns all 8 packs
    const packsRes = await request(app).get("/api/v1/packs");
    expect(packsRes.status).toBe(200);
    expect(packsRes.body.data.packs).toHaveLength(8);

    // 2. Owner A onboards a bakery shop (auto-seeds products + publishes public shop)
    const createBiz = await request(app)
      .post("/api/v1/businesses")
      .set("Authorization", "Bearer token-owner-a")
      .send({
        packId: "bakery",
        name: "Asha Cake Studio",
        type: "Bakery & Cake Shop",
        city: "Bengaluru",
        area: "Indiranagar",
        description: "Fresh eggless cakes baked daily",
        slug: "asha-cake-studio",
        minMarginPercent: 35,
        whatsappNumber: "+919876543210",
        brand: {
          primaryColor: "#E55A1C",
          preferredPhrases: ["100% Eggless"],
          bannedWords: ["stale"],
        },
      });
    expect(createBiz.status).toBe(201);
    const bid = createBiz.body.data.business.id as string;
    const seededProductId = createBiz.body.data.seededProducts[0].id as string;
    expect(createBiz.body.data.seededProducts.length).toBeGreaterThanOrEqual(4);

    // 3. Public shop page returns sanitised snapshot (zero private fields)
    const pubRes = await request(app).get("/api/v1/public/shops/asha-cake-studio");
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.shop.name).toBe("Asha Cake Studio");
    expect(pubRes.body.data.shop.products.length).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(pubRes.body)).not.toContain("costPrice");
    expect(JSON.stringify(pubRes.body)).not.toContain("owner_a");
    expect(JSON.stringify(pubRes.body)).not.toContain("bannedWords");

    // 4. Cross-owner access by Owner B is strictly rejected with 403
    const hijackRes = await request(app)
      .get(`/api/v1/businesses/${bid}/products`)
      .set("Authorization", "Bearer token-owner-b");
    expect(hijackRes.status).toBe(403);
    expect(hijackRes.body.error.code).toBe("FORBIDDEN");

    // 5. Offer preview & create triggers Margin Guard warning on deep discount
    const riskyOffer = await request(app)
      .post(`/api/v1/businesses/${bid}/offers`)
      .set("Authorization", "Bearer token-owner-a")
      .send({
        productId: seededProductId,
        type: "percent",
        discountValue: 60,
        validFrom: "2026-12-07",
        validTo: "2026-12-14",
      });
    expect(riskyOffer.status).toBe(201);
    expect(riskyOffer.body.data.pricing.isLossMaking).toBe(true);
    expect(riskyOffer.body.data.offer.status).toBe("draft");
    expect(riskyOffer.body.warnings[0].code).toBe("MARGIN_GUARD");

    // 6. Customer + Order -> Marking Order Done logs sale -> Insights computes revenue
    const custRes = await request(app)
      .post(`/api/v1/businesses/${bid}/customers`)
      .set("Authorization", "Bearer token-owner-a")
      .send({
        name: "Neha Rao",
        whatsapp: "+919900055555",
        consent: {
          given: true,
          givenAt: "2026-12-07T08:00:00.000Z",
          source: "whatsapp_optin",
        },
        firstSeen: "2026-12-07T08:00:00.000Z",
        lastSeen: "2026-12-07T08:00:00.000Z",
      });
    expect(custRes.status).toBe(201);
    const customerId = custRes.body.data.customer.id as string;

    const orderRes = await request(app)
      .post(`/api/v1/businesses/${bid}/orders`)
      .set("Authorization", "Bearer token-owner-a")
      .send({
        customerId,
        customerName: "Neha Rao",
        items: [{ productId: seededProductId, name: "Dutch Truffle Cake (500g)", qty: 2, price: 550 }],
        total: 1100,
        channel: "whatsapp",
        status: "new",
        date: "2026-12-07T10:00:00.000Z",
      });
    expect(orderRes.status).toBe(201);
    const orderId = orderRes.body.data.order.id as string;

    const doneRes = await request(app)
      .patch(`/api/v1/businesses/${bid}/orders/${orderId}`)
      .set("Authorization", "Bearer token-owner-a")
      .send({ status: "done" });
    expect(doneRes.status).toBe(200);

    const insightsRes = await request(app)
      .get(`/api/v1/businesses/${bid}/insights`)
      .set("Authorization", "Bearer token-owner-a");
    expect(insightsRes.status).toBe(200);
    expect(insightsRes.body.data.summary.totalRevenue).toBe(1100);

    // 7. Loyalty stamp & redeem
    const stampRes = await request(app)
      .post(`/api/v1/businesses/${bid}/loyalty/${customerId}/stamp`)
      .set("Authorization", "Bearer token-owner-a")
      .send({ stampsToAdd: 5, target: 5, reward: "Free Pastry" });
    expect(stampRes.status).toBe(200);
    expect(stampRes.body.data.loyalty.stamps).toBe(5);

    const redeemRes = await request(app)
      .post(`/api/v1/businesses/${bid}/loyalty/${customerId}/redeem`)
      .set("Authorization", "Bearer token-owner-a");
    expect(redeemRes.status).toBe(200);
    expect(redeemRes.body.data.loyalty.stamps).toBe(0);
    expect(redeemRes.body.data.loyalty.redeemedCount).toBe(1);

    // 8. Subscriptions creation
    const subRes = await request(app)
      .post(`/api/v1/businesses/${bid}/subscriptions`)
      .set("Authorization", "Bearer token-owner-a")
      .send({
        customerId,
        items: [{ name: "Fresh Butter Croissant", qty: 2, price: 90 }],
        schedule: "weekly",
        days: ["sat", "sun"],
        cutoffTime: "08:00",
        area: "Indiranagar",
      });
    expect(subRes.status).toBe(201);

    // 9. AI Magic Command + Campaign Plan + Usage Quota Ledger
    const cmdRes = await request(app)
      .post(`/api/v1/businesses/${bid}/ai/command`)
      .set("Authorization", "Bearer token-owner-a")
      .send({ command: "Post fresh Dutch Truffle Cake on WhatsApp status" });
    expect(cmdRes.status).toBe(200);
    expect(cmdRes.body.data.status).toBe("completed");
    expect(cmdRes.body.data.actionResult.contentItem).toBeDefined();

    const campRes = await request(app)
      .post(`/api/v1/businesses/${bid}/ai/campaign-plan`)
      .set("Authorization", "Bearer token-owner-a")
      .send({ objective: "Christmas plum cake pre-orders", days: 4 });
    expect(campRes.status).toBe(201);
    expect(campRes.body.data.campaign.calendar).toHaveLength(4);

    const usageRes = await request(app)
      .get("/api/v1/users/me/usage")
      .set("Authorization", "Bearer token-owner-a");
    expect(usageRes.status).toBe(200);
    expect(usageRes.body.data.usage.voiceCommands).toBe(1);
    expect(usageRes.body.data.usage.textCalls).toBe(1);
  });

  it("supports plan upgrades and SSRF-safe n8n WhatsApp AI agent dispatch", async () => {
    const app = createTestServer();

    // 1. Upgrade plan to growth via server-only plan endpoint
    const planRes = await request(app)
      .post("/api/v1/users/me/plan")
      .set("Authorization", "Bearer token-owner-a")
      .send({ plan: "growth", billingCycle: "monthly" });
    expect(planRes.status).toBe(200);
    expect(planRes.body.data.user.plan).toBe("growth");

    const usageAfter = await request(app)
      .get("/api/v1/users/me/usage")
      .set("Authorization", "Bearer token-owner-a");
    expect(usageAfter.status).toBe(200);
    expect(usageAfter.body.data.plan).toBe("growth");
    expect(usageAfter.body.data.limits.aiCallsPerMonth).toBe(1500);

    // 2. Dry-run n8n dispatch when webhookUrl is omitted
    const dryRunRes = await request(app)
      .post("/api/v1/automations/n8n/dispatch")
      .set("Authorization", "Bearer token-owner-a")
      .send({
        agentId: "agent-daily-special",
        agentName: "Daily Special Agent",
        shopName: "Asha Cake Studio",
        shopHandle: "asha-cake-studio",
        generatedMessage: "Fresh cake ready today at Asha Cake Studio!",
        audience: "All Consented",
        recipients: [{ name: "Meera", phone: "+919876543210" }],
      });
    expect(dryRunRes.status).toBe(200);
    expect(dryRunRes.body.data.mode).toBe("dry_run");
    expect(dryRunRes.body.data.recipientCount).toBe(1);

    // 3. Rejects SSRF metadata & private IP webhook URLs
    const ssrfRes = await request(app)
      .post("/api/v1/automations/n8n/dispatch")
      .set("Authorization", "Bearer token-owner-a")
      .send({
        agentId: "agent-ssrf",
        agentName: "SSRF Test",
        shopName: "Asha Cake Studio",
        shopHandle: "asha-cake-studio",
        generatedMessage: "Hello",
        audience: "All Consented",
        webhookUrl: "http://169.254.169.254/latest/meta-data",
      });
    expect(ssrfRes.status).toBe(400);
    expect(ssrfRes.body.error.code).toBe("BAD_REQUEST");
  });

  it("syncs live public storefront and records QR orders with dynamic UPI URI while blocking fraud and bots", async () => {
    const app = createTestServer();

    // Unauthenticated sync must fail (blocks storefront/UPI hijacking)
    const unauthSync = await request(app)
      .post("/api/v1/public/shops/swamy-qr-cafe/sync")
      .send({ slug: "swamy-qr-cafe", name: "Hijack", type: "Cafe", isOpen: true, products: [] });
    expect(unauthSync.status).toBe(401);

    const syncRes = await request(app)
      .post("/api/v1/public/shops/swamy-qr-cafe/sync")
      .set("Authorization", "Bearer token-owner-a")
      .send({
        slug: "swamy-qr-cafe",
        name: "Swamy QR Cafe",
        type: "Bakery & Sweets",
        area: "Bengaluru",
        isOpen: true,
        upiId: "swamy@ybl",
        customUpiQrUrl: "data:image/png;base64," + "A".repeat(64),
        products: [
          {
            id: "prod-latte",
            name: "Filter Coffee",
            description: "Fresh south Indian brew",
            price: 60,
            emoji: "☕",
            inStock: true,
          },
        ],
      });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.shop.upiId).toBe("swamy@ybl");

    // Another user trying to claim/overwrite owner-a's slug is blocked
    const hijackRes = await request(app)
      .post("/api/v1/public/shops/swamy-qr-cafe/sync")
      .set("Authorization", "Bearer token-owner-b")
      .send({
        slug: "swamy-qr-cafe",
        name: "Evil Shop",
        type: "Cafe",
        isOpen: true,
        upiId: "attacker@ybl",
        products: [],
      });
    expect(hijackRes.status).toBe(403);

    const fetchRes = await request(app).get("/api/v1/public/shops/swamy-qr-cafe");
    expect(fetchRes.status).toBe(200);
    expect(fetchRes.body.data.shop.products).toHaveLength(1);

    // Valid human customer checkout succeeds
    const orderRes = await request(app)
      .post("/api/v1/public/shops/swamy-qr-cafe/orders")
      .send({
        customerName: "Aarav",
        customerPhone: "+919876543210",
        summary: "2x Filter Coffee (₹120)",
        totalInr: 120,
        paymentMethod: "UPI",
        items: [{ productId: "prod-latte", qty: 2 }],
        website: "",
        clientRenderedAt: Date.now() - 3000,
      });
    expect(orderRes.status).toBe(201);
    expect(orderRes.body.data.order.source).toBe("qr_storefront");
    expect(orderRes.body.data.order.status).toBe("New");
    expect(orderRes.body.data.upiPaymentUri).toContain("upi://pay?");
    expect(orderRes.body.data.upiPaymentUri).toContain("pa=swamy%40ybl");
    expect(orderRes.body.data.upiPaymentUri).toContain("am=120.00");
  });

  it("blocks price tampering, honeypot/scanner bots, prototype pollution, and repeat offenders", async () => {
    const app = createTestServer();

    await request(app)
      .post("/api/v1/public/shops/shield-cafe/sync")
      .set("Authorization", "Bearer token-owner-a")
      .send({
        slug: "shield-cafe",
        name: "Shield Cafe",
        type: "Cafe",
        isOpen: true,
        upiId: "shield@ybl",
        products: [
          {
            id: "prod-1",
            name: "Masala Chai",
            description: "Hot chai",
            price: 60,
            emoji: "☕",
            inStock: true,
          },
        ],
      });

    // Prototype pollution / NoSQL operator keys rejected immediately
    const protoRes = await request(app)
      .post("/api/v1/public/shops/shield-cafe/orders")
      .send({
        customerName: "Attacker",
        summary: "Test",
        totalInr: 60,
        paymentMethod: "UPI",
        extra: { $ne: 1 },
      });
    expect(protoRes.status).toBe(400);

    // Price tampering attempt (2 x 60 = 120, attacker sends totalInr: 1) -> 400 + 3 strikes
    const tamperRes = await request(app)
      .post("/api/v1/public/shops/shield-cafe/orders")
      .send({
        customerName: "Fraudster",
        summary: "2x Masala Chai",
        totalInr: 1,
        paymentMethod: "UPI",
        items: [{ productId: "prod-1", qty: 2 }],
        website: "",
        clientRenderedAt: Date.now() - 3000,
      });
    expect(tamperRes.status).toBe(400);
    expect(tamperRes.body.error.message).toMatch(/mismatch/i);

    // Automated scanner UA -> 403 + 2 strikes (total 7 strikes -> quarantined)
    const botUaRes = await request(app)
      .get("/api/v1/public/shops/shield-cafe")
      .set("User-Agent", "sqlmap/1.7");
    expect(botUaRes.status).toBe(403);

    // Subsequent requests from quarantined client are rejected with 429
    const quarantinedRes = await request(app).get("/api/v1/public/shops/shield-cafe");
    expect(quarantinedRes.status).toBe(429);

    // Separate instance verifies honeypot bot trap -> 403
    const app2 = createTestServer();
    const honeypotRes = await request(app2)
      .post("/api/v1/public/shops/shield-cafe/orders")
      .send({
        customerName: "BotUser",
        summary: "1x Chai",
        totalInr: 60,
        paymentMethod: "UPI",
        website: "https://spam-bot.example",
        clientRenderedAt: Date.now() - 3000,
      });
    expect(honeypotRes.status).toBe(403);

    // Unauthenticated n8n webhook dispatch on alias route is rejected with 401
    const unauthN8n = await request(app2)
      .post("/api/automations/n8n/dispatch")
      .send({
        agentId: "a1",
        agentName: "Bot",
        shopName: "Shop",
        shopHandle: "shop",
        generatedMessage: "Hi",
        audience: "VIP",
      });
    expect(unauthN8n.status).toBe(401);
  });
});
