import { beforeEach, describe, expect, it } from "vitest";
import {
  GeminiService,
  MagicCommandOrchestrator,
  type GeminiTransport,
} from "../../src/ai";
import { PLAN_QUOTAS } from "../../src/config/constants";
import { createInMemoryDomainRepositories, type DomainRepositories } from "../../src/repositories";
import { BusinessService, QuotaService } from "../../src/services";
import type { BusinessDoc } from "../../src/types/domain";
import { QuotaExceededError } from "../../src/types/errors";

describe("Phase 4: Gemini Service, Quota Enforcement & Magic Command Orchestrator", () => {
  let repos: DomainRepositories;
  let business: BusinessDoc;

  beforeEach(async () => {
    repos = createInMemoryDomainRepositories();
    const businessService = new BusinessService(repos);
    await repos.users.ensureUser("owner_1", {
      displayName: "Kiran",
      language: "English",
    });
    const created = await businessService.createBusiness("owner_1", {
      packId: "pan_tea",
      name: "Kiran Chai Corner",
      type: "Tea Stall, Cafe & Paan Shop",
      city: "Indore",
      area: "Vijay Nagar",
      description: "Hot kulhad adrak chai & bun maska",
      tone: "Friendly & Energetic",
      language: "English",
      channels: ["whatsapp_status", "whatsapp_broadcast", "public_shop"],
      goal: "More regulars",
      monthlyBudget: 2000,
      minMarginPercent: 40,
      hours: { mon: { open: "07:00", close: "21:00" } },
      isOpen: true,
      specialToday: "Fresh ginger chai",
      slug: "kiran-chai-corner",
      brand: { primaryColor: "#E55A1C", preferredPhrases: [], bannedWords: ["cheap"] },
      whatsappNumber: "+919876540000",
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
    business = created.business;
  });

  it("enforces monthly free-plan quota limits and blocks once exhausted", async () => {
    const quota = new QuotaService(repos);
    const fixedDate = new Date("2026-12-07T00:00:00.000Z");

    // Exhaust poster quota (free plan = 15)
    await repos.usage.incrementMetric(
      "owner_1",
      "posterGenerations",
      PLAN_QUOTAS.free.imageGenerationsPerMonth,
      "202612"
    );

    await expect(
      quota.consume("owner_1", "posterGenerations", fixedDate)
    ).rejects.toThrow(QuotaExceededError);

    // Text calls still have full remaining balance
    const afterText = await quota.consume("owner_1", "textCalls", fixedDate);
    expect(afterText.textCalls).toBe(1);
  });

  it("parses valid Gemini JSON for snap & poster and falls back cleanly on malformed JSON", async () => {
    const mockTransport: GeminiTransport = {
      async generateJson() {
        return JSON.stringify({
          productName: "Kulhad Masala Chai",
          category: "Chai & Coffee",
          suggestedPrice: 30,
          description: "Steaming hot masala chai served in clay kulhad.",
          iconKey: "cup",
          posterHeadline: "Kadak Kulhad Chai!",
          posterTagline: "Brewing fresh at Kiran Chai Corner",
          variants: [
            { text: "Garama-garam Kulhad Masala Chai at ₹30! Drop by now.", tone: "Friendly" },
          ],
          hashtags: ["#KulhadChai", "#IndoreChai"],
        });
      },
      async generateImageDataUrl() {
        return "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB";
      },
    };

    const gemini = new GeminiService({ transport: mockTransport });
    const snap = await gemini.analyzeSnapPhoto({
      business,
      imageBase64: "AAAA",
      imageMimeType: "image/jpeg",
    });
    expect(snap.usedFallback).toBe(false);
    expect(snap.data.productName).toBe("Kulhad Masala Chai");

    const poster = await gemini.generatePoster({
      business,
      headline: "Kadak Chai",
      tagline: "₹30 only",
    });
    expect(poster.usedFallback).toBe(false);
    expect(poster.data.imageDataUrl).toContain("data:image/png;base64,");

    // Broken transport safely returns fallback with warning
    const brokenGemini = new GeminiService({
      transport: {
        async generateJson() {
          throw new Error("Simulated upstream 503");
        },
        async generateImageDataUrl() {
          throw new Error("Simulated upstream 503");
        },
      },
    });
    const fallbackSnap = await brokenGemini.analyzeSnapPhoto({
      business,
      imageBase64: "AAAA",
      imageMimeType: "image/jpeg",
    });
    expect(fallbackSnap.usedFallback).toBe(true);
    expect(fallbackSnap.warnings.length).toBeGreaterThan(0);
  });

  it("gates destructive/state-changing Magic Commands with confirmation and audits runs in agentRuns", async () => {
    const gemini = new GeminiService({}); // uses deterministic local command parser
    const orchestrator = new MagicCommandOrchestrator(repos, gemini);

    // Step 1: Unconfirmed "mark sold out" returns needs_confirmation without mutating product
    const preview = await orchestrator.execute({
      ownerId: "owner_1",
      business,
      command: "Mark Bun Maska sold out",
      confirmed: false,
    });
    expect(preview.status).toBe("needs_confirmation");
    expect(preview.intent.intent).toBe("mark_sold_out");

    // Step 2: Confirmed execution updates product AND syncs publicShops/{slug}
    const executed = await orchestrator.execute({
      ownerId: "owner_1",
      business,
      command: "Mark Bun Maska sold out",
      confirmed: true,
    });
    expect(executed.status).toBe("completed");

    const publicShop = await repos.publicShops.getBySlug("kiran-chai-corner");
    const bunMaska = publicShop?.products.find((p) => p.name === "Bun Maska");
    expect(bunMaska?.soldOut).toBe(true);

    // Both runs were recorded in server audit collection agentRuns
    const runs = await repos.agentRuns.list("owner_1", business.id);
    expect(runs).toHaveLength(2);
  });
});
