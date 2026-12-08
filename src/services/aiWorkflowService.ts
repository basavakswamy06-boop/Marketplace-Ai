import {
  MagicCommandOrchestrator,
  type GeminiService,
  type MagicCommandExecutionResult,
} from "../ai";
import { evaluateContentTrust } from "../lib/trustGuard";
import { resolveEffectivePack } from "../packs/registry";
import type { DomainRepositories } from "../repositories";
import type { ApiWarning } from "../types/api";
import type {
  CampaignDoc,
  ContentItemDoc,
  ContentType,
  LocalEventDoc,
  MarketingChannel,
  ProductDoc,
  SaleDoc,
} from "../types/domain";
import type { BusinessService } from "./businessService";
import type { QuotaService } from "./quotaService";

/**
 * Coordinates quota-checked, trust-guarded Gemini AI workflows for a business.
 */
export class AiWorkflowService {
  private readonly orchestrator: MagicCommandOrchestrator;

  constructor(
    private readonly repos: DomainRepositories,
    private readonly gemini: GeminiService,
    private readonly quotaService: QuotaService,
    private readonly businessService: BusinessService
  ) {
    this.orchestrator = new MagicCommandOrchestrator(repos, gemini);
  }

  async runMagicCommand(input: {
    ownerId: string;
    businessId: string;
    command: string;
    confirmed?: boolean;
  }): Promise<MagicCommandExecutionResult> {
    const business = await this.repos.businesses.getById(
      input.ownerId,
      input.businessId
    );
    await this.quotaService.consume(input.ownerId, "voiceCommands");
    return this.orchestrator.execute({
      ownerId: input.ownerId,
      business,
      command: input.command,
      confirmed: input.confirmed,
    });
  }

  async runSnapToMarketing(input: {
    ownerId: string;
    businessId: string;
    imageBase64: string;
    imageMimeType: string;
    ownerHint?: string;
    saveProduct?: boolean;
    generatePoster?: boolean;
  }): Promise<{
    extraction: {
      productName: string;
      category: string;
      suggestedPrice: number;
      description: string;
      posterHeadline: string;
      posterTagline: string;
    };
    product?: ProductDoc;
    contentItem: ContentItemDoc;
    posterDataUrl: string | null;
    warnings: ApiWarning[];
  }> {
    const business = await this.repos.businesses.getById(
      input.ownerId,
      input.businessId
    );
    await this.quotaService.consume(input.ownerId, "visionExtractions");

    const snap = await this.gemini.analyzeSnapPhoto({
      business,
      imageBase64: input.imageBase64,
      imageMimeType: input.imageMimeType,
      ownerHint: input.ownerHint,
    });

    const warnings: ApiWarning[] = [...snap.warnings];
    const trust = evaluateContentTrust({
      text: [
        snap.data.posterHeadline,
        snap.data.posterTagline,
        ...snap.data.variants.map((v) => v.text),
      ].join("\n"),
      bannedWords: business.brand.bannedWords,
    });
    warnings.push(...trust.warnings);

    let product: ProductDoc | undefined;
    if (input.saveProduct) {
      product = await this.repos.products.create(input.ownerId, business.id, {
        name: snap.data.productName,
        category: snap.data.category,
        price: snap.data.suggestedPrice,
        description: snap.data.description,
        iconKey: snap.data.iconKey,
        isBestSeller: false,
        soldOut: false,
        active: true,
      });
      await this.businessService.syncPublicShop(input.ownerId, business.id);
    }

    let posterDataUrl: string | null = null;
    if (input.generatePoster) {
      await this.quotaService.consume(input.ownerId, "posterGenerations");
      const poster = await this.gemini.generatePoster({
        business,
        headline: snap.data.posterHeadline,
        tagline: snap.data.posterTagline,
        productName: snap.data.productName,
        priceInr: snap.data.suggestedPrice,
      });
      posterDataUrl = poster.data.imageDataUrl;
      warnings.push(...poster.warnings);
    }

    const pack = resolveEffectivePack(business);
    const contentItem = await this.repos.contentItems.create(
      input.ownerId,
      business.id,
      {
        productId: product?.id,
        platform: pack.defaultChannels[0] ?? "whatsapp_status",
        type: posterDataUrl ? "poster" : "status",
        variants: snap.data.variants,
        hashtags: snap.data.hashtags,
        altText: `${snap.data.posterHeadline} — ${snap.data.posterTagline}`,
        status: "draft",
        source: "snap",
        editedFromAI: false,
        warnings: trust.warnings,
      }
    );

    return {
      extraction: {
        productName: snap.data.productName,
        category: snap.data.category,
        suggestedPrice: snap.data.suggestedPrice,
        description: snap.data.description,
        posterHeadline: snap.data.posterHeadline,
        posterTagline: snap.data.posterTagline,
      },
      product,
      contentItem,
      posterDataUrl,
      warnings,
    };
  }

  async generateContent(input: {
    ownerId: string;
    businessId: string;
    productId?: string;
    platform: MarketingChannel;
    type: ContentType;
    topic: string;
  }): Promise<{ contentItem: ContentItemDoc; warnings: ApiWarning[] }> {
    const business = await this.repos.businesses.getById(
      input.ownerId,
      input.businessId
    );
    await this.quotaService.consume(input.ownerId, "textCalls");

    const product = input.productId
      ? await this.repos.products.getById(input.ownerId, business.id, input.productId)
      : undefined;

    const gen = await this.gemini.generateContent({
      business,
      product,
      platform: input.platform,
      type: input.type,
      topic: input.topic,
    });

    const trust = evaluateContentTrust({
      text: gen.data.variants.map((v) => v.text).join("\n"),
      bannedWords: business.brand.bannedWords,
      knownProductPrices: product ? [product.price] : undefined,
    });

    const warnings = [...gen.warnings, ...trust.warnings];
    const contentItem = await this.repos.contentItems.create(
      input.ownerId,
      business.id,
      {
        productId: product?.id,
        platform: input.platform,
        type: input.type,
        variants: gen.data.variants,
        hashtags: gen.data.hashtags,
        altText: gen.data.altText,
        status: "draft",
        source: "command",
        editedFromAI: false,
        warnings: trust.warnings,
      }
    );

    return { contentItem, warnings };
  }

  async generatePoster(input: {
    ownerId: string;
    businessId: string;
    headline: string;
    tagline: string;
    productId?: string;
  }): Promise<{ imageDataUrl: string | null; warnings: ApiWarning[] }> {
    const business = await this.repos.businesses.getById(
      input.ownerId,
      input.businessId
    );
    await this.quotaService.consume(input.ownerId, "posterGenerations");

    const product = input.productId
      ? await this.repos.products.getById(input.ownerId, business.id, input.productId)
      : undefined;

    const res = await this.gemini.generatePoster({
      business,
      headline: input.headline,
      tagline: input.tagline,
      productName: product?.name,
      priceInr: product?.price,
    });

    return { imageDataUrl: res.data.imageDataUrl, warnings: res.warnings };
  }

  async generateCampaignPlan(input: {
    ownerId: string;
    businessId: string;
    objective: string;
    days: number;
    channels?: MarketingChannel[];
  }): Promise<{ campaign: CampaignDoc; warnings: ApiWarning[] }> {
    const [business, products] = await Promise.all([
      this.repos.businesses.getById(input.ownerId, input.businessId),
      this.repos.products.list(input.ownerId, input.businessId),
    ]);
    await this.quotaService.consume(input.ownerId, "textCalls");

    const pack = resolveEffectivePack(business);
    const channels =
      input.channels && input.channels.length > 0
        ? input.channels
        : business.channels.length > 0
          ? business.channels
          : pack.defaultChannels.slice(0, 2);

    const plan = await this.gemini.planCampaign({
      business,
      products,
      objective: input.objective,
      days: input.days,
      channels,
    });

    const start = new Date();
    const end = new Date(start.getTime() + input.days * 86_400_000);
    const campaign = await this.repos.campaigns.create(input.ownerId, business.id, {
      name: plan.data.name,
      objective: plan.data.objective,
      productIds: products.filter((p) => p.active).slice(0, 5).map((p) => p.id),
      segmentIds: [],
      channels: plan.data.channels,
      budget: business.monthlyBudget,
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      status: "draft",
      calendar: plan.data.calendar.map((entry) => {
        const dt = new Date(start.getTime() + entry.dayOffset * 86_400_000);
        return {
          date: dt.toISOString().slice(0, 10),
          channel: entry.channel,
          status: "planned" as const,
          title: entry.title,
        };
      }),
      aiGenerated: true,
    });

    return { campaign, warnings: plan.warnings };
  }

  async scanLedgerAndSaveSales(input: {
    ownerId: string;
    businessId: string;
    imageBase64: string;
    imageMimeType: string;
    saveEntries?: boolean;
  }): Promise<{
    extractedEntries: Array<{
      date: string;
      productName: string;
      quantity: number;
      amount: number;
    }>;
    savedSales: SaleDoc[];
    warnings: ApiWarning[];
  }> {
    const business = await this.repos.businesses.getById(
      input.ownerId,
      input.businessId
    );
    await this.quotaService.consume(input.ownerId, "visionExtractions");

    const today = new Date().toISOString().slice(0, 10);
    const res = await this.gemini.scanLedgerPhoto({
      business,
      imageBase64: input.imageBase64,
      imageMimeType: input.imageMimeType,
      defaultDate: today,
    });

    const savedSales: SaleDoc[] = [];
    if (input.saveEntries) {
      for (const row of res.data.entries) {
        savedSales.push(
          await this.repos.sales.create(input.ownerId, business.id, {
            date: row.date,
            productName: row.productName,
            quantity: row.quantity,
            amount: row.amount,
            channel: "walkin",
            source: "ledger_scan",
          })
        );
      }
    }

    return {
      extractedEntries: res.data.entries,
      savedSales,
      warnings: res.warnings,
    };
  }

  async discoverAndSaveLocalEvents(input: {
    ownerId: string;
    businessId: string;
  }): Promise<{ events: LocalEventDoc[]; warnings: ApiWarning[] }> {
    const business = await this.repos.businesses.getById(
      input.ownerId,
      input.businessId
    );
    await this.quotaService.consume(input.ownerId, "textCalls");

    const todayIso = new Date().toISOString().slice(0, 10);
    const res = await this.gemini.discoverLocalEvents({ business, todayIso });

    const saved: LocalEventDoc[] = [];
    for (const ev of res.data.events) {
      saved.push(
        await this.repos.events.create(input.ownerId, business.id, {
          name: ev.name,
          date: ev.date,
          city: business.city || "Local",
          category: ev.category,
          relevanceScore: ev.relevanceScore,
          suggestedAngle: ev.suggestedAngle,
        })
      );
    }

    return { events: saved, warnings: res.warnings };
  }
}
