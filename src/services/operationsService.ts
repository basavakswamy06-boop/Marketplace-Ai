import {
  buildDataBackedInsights,
  computeCampaignPerformance,
  computeSalesSummary,
  type CampaignPerformanceSummary,
  type SalesAnalyticsSummary,
} from "../lib/analytics";
import { calculateOfferPricing, type OfferPricingResult } from "../lib/pricing";
import { buildCustomerSegments } from "../lib/segmentation";
import { evaluateContentTrust } from "../lib/trustGuard";
import { resolveEffectivePack } from "../packs/registry";
import type { DomainRepositories } from "../repositories";
import type { ApiWarning } from "../types/api";
import type {
  CampaignDoc,
  CampaignResultDoc,
  ContentItemDoc,
  CustomerDoc,
  InsightDoc,
  LoyaltyDoc,
  OfferDoc,
  OfferType,
  OrderDoc,
  ProductDoc,
  SaleDoc,
  SegmentDoc,
  SubscriptionDoc,
} from "../types/domain";
import { BadRequestError } from "../types/errors";
import type { BusinessService } from "./businessService";

/**
 * Coordinates day-to-day shop operations: products, offers (with Margin Guard),
 * content (with Trust Guard), campaigns, customers, orders->sales sync,
 * loyalty stamps, subscriptions, segments, and data-backed insights.
 */
export class OperationsService {
  constructor(
    private readonly repos: DomainRepositories,
    private readonly businessService: BusinessService
  ) {}

  // ---- Products (auto-syncs publicShops/{slug}) ----
  async listProducts(ownerId: string, businessId: string): Promise<ProductDoc[]> {
    return this.repos.products.list(ownerId, businessId);
  }

  async createProduct(
    ownerId: string,
    businessId: string,
    payload: Omit<ProductDoc, "id" | "ownerId" | "createdAt" | "updatedAt">
  ): Promise<ProductDoc> {
    const created = await this.repos.products.create(ownerId, businessId, payload);
    await this.businessService.syncPublicShop(ownerId, businessId);
    return created;
  }

  async updateProduct(
    ownerId: string,
    businessId: string,
    productId: string,
    patch: Partial<Omit<ProductDoc, "id" | "ownerId" | "createdAt" | "updatedAt">>
  ): Promise<ProductDoc> {
    const updated = await this.repos.products.update(ownerId, businessId, productId, patch);
    await this.businessService.syncPublicShop(ownerId, businessId);
    return updated;
  }

  async deleteProduct(ownerId: string, businessId: string, productId: string): Promise<void> {
    await this.repos.products.delete(ownerId, businessId, productId);
    await this.businessService.syncPublicShop(ownerId, businessId);
  }

  // ---- Offers with Margin Guard ----
  async previewOffer(
    ownerId: string,
    businessId: string,
    input: {
      productId: string;
      offerType: OfferType;
      discountValue: number;
      discountMode?: "percent" | "flat";
    }
  ): Promise<{ product: ProductDoc; pricing: OfferPricingResult }> {
    const [business, product] = await Promise.all([
      this.repos.businesses.getById(ownerId, businessId),
      this.repos.products.getById(ownerId, businessId, input.productId),
    ]);
    const pricing = calculateOfferPricing({
      sellingPrice: product.price,
      costPrice: product.costPrice,
      offerType: input.offerType,
      discountValue: input.discountValue,
      discountMode: input.discountMode,
      minMarginPercent: business.minMarginPercent,
    });
    return { product, pricing };
  }

  async createOffer(
    ownerId: string,
    businessId: string,
    input: {
      productId: string;
      segmentId?: string;
      type: OfferType;
      title?: string;
      discountValue: number;
      discountMode?: "percent" | "flat";
      validFrom: string;
      validTo: string;
      status?: OfferDoc["status"];
    }
  ): Promise<{ offer: OfferDoc; pricing: OfferPricingResult; warnings: ApiWarning[] }> {
    const { pricing } = await this.previewOffer(ownerId, businessId, {
      productId: input.productId,
      offerType: input.type,
      discountValue: input.discountValue,
      discountMode: input.discountMode,
    });

    const warnings: ApiWarning[] = [];
    if (pricing.marginWarning) {
      warnings.push({ code: "MARGIN_GUARD", message: pricing.marginWarning });
    }

    const offer = await this.repos.offers.create(ownerId, businessId, {
      productId: input.productId,
      segmentId: input.segmentId,
      type: input.type,
      title: input.title,
      discountValue: input.discountValue,
      discountedPrice: pricing.discountedPrice,
      marginAfterDiscount: pricing.marginAfterDiscount,
      marginWarning: pricing.marginWarning,
      validFrom: input.validFrom,
      validTo: input.validTo,
      status: input.status ?? (pricing.isLossMaking ? "draft" : "active"),
    });

    return { offer, pricing, warnings };
  }

  // ---- Content with Trust Guard ----
  async createContentItem(
    ownerId: string,
    businessId: string,
    payload: Omit<ContentItemDoc, "id" | "ownerId" | "createdAt" | "updatedAt">
  ): Promise<{ content: ContentItemDoc; warnings: ApiWarning[] }> {
    const [business, products] = await Promise.all([
      this.repos.businesses.getById(ownerId, businessId),
      this.repos.products.list(ownerId, businessId),
    ]);
    const combinedText = payload.variants.map((v) => v.text).join("\n");
    const trust = evaluateContentTrust({
      text: combinedText,
      bannedWords: business.brand.bannedWords,
      knownProductPrices: products.map((p) => p.price),
    });

    const mergedWarnings = [...payload.warnings, ...trust.warnings];
    const content = await this.repos.contentItems.create(ownerId, businessId, {
      ...payload,
      warnings: mergedWarnings,
    });
    return { content, warnings: mergedWarnings };
  }

  // ---- Orders (auto-updates customer stats & records sale on completion) ----
  async createOrder(
    ownerId: string,
    businessId: string,
    payload: Omit<OrderDoc, "id" | "ownerId" | "createdAt" | "updatedAt">
  ): Promise<OrderDoc> {
    const order = await this.repos.orders.create(ownerId, businessId, payload);

    if (order.customerId) {
      try {
        const customer = await this.repos.customers.getById(
          ownerId,
          businessId,
          order.customerId
        );
        await this.repos.customers.update(ownerId, businessId, customer.id, {
          totalOrders: customer.totalOrders + 1,
          totalSpend: customer.totalSpend + order.total,
          lastSeen: new Date().toISOString(),
        });
      } catch {
        // Optional customer link; order still persists
      }
    }

    if (order.status === "done") {
      await this.recordSalesFromOrder(ownerId, businessId, order);
    }

    return order;
  }

  async updateOrderStatus(
    ownerId: string,
    businessId: string,
    orderId: string,
    status: OrderDoc["status"]
  ): Promise<OrderDoc> {
    const existing = await this.repos.orders.getById(ownerId, businessId, orderId);
    const updated = await this.repos.orders.update(ownerId, businessId, orderId, {
      status,
    });
    if (existing.status !== "done" && status === "done") {
      await this.recordSalesFromOrder(ownerId, businessId, updated);
    }
    return updated;
  }

  private async recordSalesFromOrder(
    ownerId: string,
    businessId: string,
    order: OrderDoc
  ): Promise<void> {
    const saleDate = order.date.slice(0, 10);
    for (const item of order.items) {
      await this.repos.sales.create(ownerId, businessId, {
        date: saleDate,
        productName: item.name,
        productId: item.productId,
        quantity: item.qty,
        amount: item.qty * item.price,
        channel: order.channel,
        source: "order",
      });
    }
  }

  // ---- Loyalty Stamps ----
  async addLoyaltyStamp(
    ownerId: string,
    businessId: string,
    customerId: string,
    opts?: { stampsToAdd?: number; target?: number; reward?: string }
  ): Promise<LoyaltyDoc> {
    const stampsToAdd = opts?.stampsToAdd ?? 1;
    if (!Number.isInteger(stampsToAdd) || stampsToAdd < 1 || stampsToAdd > 20) {
      throw new BadRequestError("stampsToAdd must be between 1 and 20.");
    }

    // Verify customer exists & belongs to owner
    await this.repos.customers.getById(ownerId, businessId, customerId);
    const business = await this.repos.businesses.getById(ownerId, businessId);
    const pack = resolveEffectivePack(business);

    try {
      const existing = await this.repos.loyalty.getById(ownerId, businessId, customerId);
      return this.repos.loyalty.update(ownerId, businessId, customerId, {
        stamps: existing.stamps + stampsToAdd,
      });
    } catch {
      return this.repos.loyalty.create(
        ownerId,
        businessId,
        {
          customerId,
          stamps: stampsToAdd,
          target: opts?.target ?? 8,
          reward: opts?.reward ?? `Free ${pack.labels.itemSingular}`,
          redeemedCount: 0,
        },
        customerId
      );
    }
  }

  async redeemLoyaltyReward(
    ownerId: string,
    businessId: string,
    customerId: string
  ): Promise<LoyaltyDoc> {
    const existing = await this.repos.loyalty.getById(ownerId, businessId, customerId);
    if (existing.stamps < existing.target) {
      throw new BadRequestError(
        `Customer needs ${existing.target - existing.stamps} more stamp(s) to redeem "${existing.reward}".`
      );
    }
    return this.repos.loyalty.update(ownerId, businessId, customerId, {
      stamps: existing.stamps - existing.target,
      redeemedCount: existing.redeemedCount + 1,
    });
  }

  // ---- Deterministic Segments ----
  async refreshSegments(ownerId: string, businessId: string): Promise<SegmentDoc[]> {
    const [business, customers, existing] = await Promise.all([
      this.repos.businesses.getById(ownerId, businessId),
      this.repos.customers.list(ownerId, businessId),
      this.repos.segments.list(ownerId, businessId),
    ]);
    const pack = resolveEffectivePack(business);
    const candidates = buildCustomerSegments({ customers, pack });

    // Replace previous generated segments cleanly
    for (const old of existing) {
      await this.repos.segments.delete(ownerId, businessId, old.id);
    }

    const saved: SegmentDoc[] = [];
    for (const seg of candidates) {
      saved.push(await this.repos.segments.create(ownerId, businessId, seg));
    }
    return saved;
  }

  // ---- Analytics & Data-Backed Insights ----
  async getInsightsAndSummary(
    ownerId: string,
    businessId: string
  ): Promise<{
    summary: SalesAnalyticsSummary;
    insights: InsightDoc[];
  }> {
    const [business, sales, orders, products] = await Promise.all([
      this.repos.businesses.getById(ownerId, businessId),
      this.repos.sales.list(ownerId, businessId),
      this.repos.orders.list(ownerId, businessId),
      this.repos.products.list(ownerId, businessId),
    ]);

    const summary = computeSalesSummary(sales, orders);
    const period = new Date().toISOString().slice(0, 7);
    const candidates = buildDataBackedInsights({
      ownerId,
      period,
      sales,
      orders,
      products,
      minMarginPercent: business.minMarginPercent,
    });

    const savedInsights: InsightDoc[] = [];
    for (const c of candidates) {
      const { ownerId: _o, ...payload } = c;
      savedInsights.push(await this.repos.insights.create(ownerId, businessId, payload));
    }

    return { summary, insights: savedInsights };
  }

  async getCampaignPerformance(
    ownerId: string,
    businessId: string,
    campaignId: string
  ): Promise<{
    campaign: CampaignDoc;
    results: CampaignResultDoc[];
    performance: CampaignPerformanceSummary;
  }> {
    const [campaign, allResults] = await Promise.all([
      this.repos.campaigns.getById(ownerId, businessId, campaignId),
      this.repos.campaignResults.list(ownerId, businessId),
    ]);
    const results = allResults.filter((r) => r.campaignId === campaignId);
    const performance = computeCampaignPerformance(campaignId, results);
    return { campaign, results, performance };
  }

  // Pass-through convenience helpers for subscriptions, sales, customers
  listCustomers(ownerId: string, businessId: string): Promise<CustomerDoc[]> {
    return this.repos.customers.list(ownerId, businessId);
  }

  listSubscriptions(ownerId: string, businessId: string): Promise<SubscriptionDoc[]> {
    return this.repos.subscriptions.list(ownerId, businessId);
  }

  listSales(ownerId: string, businessId: string): Promise<SaleDoc[]> {
    return this.repos.sales.list(ownerId, businessId);
  }
}
