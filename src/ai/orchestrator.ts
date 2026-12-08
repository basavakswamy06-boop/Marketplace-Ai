import { computeSalesSummary } from "../lib/analytics";
import { calculateOfferPricing } from "../lib/pricing";
import {
  evaluateContentTrust,
  filterConsentedBroadcastRecipients,
} from "../lib/trustGuard";
import { resolveEffectivePack } from "../packs/registry";
import {
  buildPublicShopSnapshot,
  type DomainRepositories,
} from "../repositories";
import type { ApiWarning } from "../types/api";
import type {
  AgentRunDoc,
  AgentRunStep,
  BusinessDoc,
  ProductDoc,
} from "../types/domain";
import type { GeminiService } from "./geminiClient";
import type { MagicCommandIntent } from "./schemas";

export interface MagicCommandExecutionInput {
  ownerId: string;
  business: BusinessDoc;
  command: string;
  confirmed?: boolean;
}

export interface MagicCommandExecutionResult {
  run: AgentRunDoc;
  intent: MagicCommandIntent;
  status: "completed" | "needs_confirmation";
  actionResult: Record<string, unknown>;
  warnings: ApiWarning[];
}

/**
 * Orchestrates natural-language / voice commands for non-technical shop owners.
 * - Routes intent via Gemini (with deterministic fallback).
 * - Requires explicit owner confirmation for broadcasts and state-changing actions.
 * - Enforces Margin Guard, Trust Guard, Consent Filter, and PublicShopSnapshot sync.
 * - Writes an immutable server audit entry to `businesses/{bid}/agentRuns/{id}`.
 */
export class MagicCommandOrchestrator {
  constructor(
    private readonly repos: DomainRepositories,
    private readonly gemini: GeminiService
  ) {}

  async execute(input: MagicCommandExecutionInput): Promise<MagicCommandExecutionResult> {
    const startedAt = Date.now();
    const { ownerId, business, command, confirmed = false } = input;
    const products = await this.repos.products.list(ownerId, business.id);
    const steps: AgentRunStep[] = [];
    const warnings: ApiWarning[] = [];

    const classification = await this.gemini.classifyMagicCommand({
      business,
      products,
      command,
    });
    warnings.push(...classification.warnings);
    const intent = classification.data;
    steps.push({
      tool: "classify_intent",
      status: "ok",
      summary: `Detected intent "${intent.intent}": ${intent.summary}`,
    });

    if (intent.requiresConfirmation && !confirmed) {
      steps.push({
        tool: "confirmation_gate",
        status: "skipped",
        summary: "Awaiting explicit owner confirmation before executing.",
      });
      const run = await this.repos.agentRuns.create(ownerId, business.id, {
        businessId: business.id,
        command,
        intent: intent.intent,
        status: "needs_confirmation",
        model: classification.model,
        steps,
        warnings,
        durationMs: Date.now() - startedAt,
      });

      return {
        run,
        intent,
        status: "needs_confirmation",
        actionResult: {
          confirmationPrompt: `Confirm action: ${intent.summary}?`,
          proposedParams: intent.params,
        },
        warnings,
      };
    }

    const actionResult = await this.dispatchTool({
      ownerId,
      business,
      products,
      intent,
      steps,
      warnings,
    });

    const run = await this.repos.agentRuns.create(ownerId, business.id, {
      businessId: business.id,
      command,
      intent: intent.intent,
      status: "completed",
      model: classification.model,
      steps,
      warnings,
      durationMs: Date.now() - startedAt,
    });

    return {
      run,
      intent,
      status: "completed",
      actionResult,
      warnings,
    };
  }

  private async syncPublicShop(ownerId: string, business: BusinessDoc): Promise<void> {
    const latestProducts = await this.repos.products.list(ownerId, business.id);
    const snapshot = buildPublicShopSnapshot(business, latestProducts);
    await this.repos.publicShops.publishSnapshot(snapshot);
  }

  private findProductByName(products: ProductDoc[], name?: string): ProductDoc | undefined {
    if (!name) return products.find((p) => p.active && p.isBestSeller) ?? products[0];
    const target = name.toLowerCase();
    return (
      products.find((p) => p.name.toLowerCase().includes(target)) ??
      products.find((p) => p.active)
    );
  }

  private async dispatchTool(ctx: {
    ownerId: string;
    business: BusinessDoc;
    products: ProductDoc[];
    intent: MagicCommandIntent;
    steps: AgentRunStep[];
    warnings: ApiWarning[];
  }): Promise<Record<string, unknown>> {
    const { ownerId, business, products, intent, steps, warnings } = ctx;
    const pack = resolveEffectivePack(business);

    switch (intent.intent) {
      case "mark_sold_out": {
        const product = this.findProductByName(products, intent.params.productName);
        if (!product) {
          steps.push({ tool: "update_product", status: "skipped", summary: "No matching product found." });
          return { updated: false, message: "No matching product found in catalog." };
        }
        const updated = await this.repos.products.update(ownerId, business.id, product.id, {
          soldOut: intent.params.soldOut ?? true,
        });
        await this.syncPublicShop(ownerId, business);
        steps.push({
          tool: "update_product",
          status: "ok",
          summary: `Marked ${updated.name} soldOut=${updated.soldOut} and synced public shop.`,
        });
        return { product: updated };
      }

      case "toggle_open": {
        const isOpen = intent.params.isOpen ?? !business.isOpen;
        const updated = await this.repos.businesses.update(ownerId, business.id, { isOpen });
        await this.syncPublicShop(ownerId, updated);
        steps.push({
          tool: "update_shop_status",
          status: "ok",
          summary: `Set shop isOpen=${isOpen} and synced public shop.`,
        });
        return { isOpen: updated.isOpen };
      }

      case "set_daily_special": {
        const specialToday = intent.params.specialText ?? intent.summary;
        const updated = await this.repos.businesses.update(ownerId, business.id, {
          specialToday,
        });
        await this.syncPublicShop(ownerId, updated);
        steps.push({
          tool: "set_daily_special",
          status: "ok",
          summary: "Updated daily special and synced public shop.",
        });
        return { specialToday: updated.specialToday };
      }

      case "create_offer": {
        const product = this.findProductByName(products, intent.params.productName);
        if (!product) {
          steps.push({ tool: "margin_guard", status: "skipped", summary: "No product available for offer." });
          return { created: false, message: "Add at least one product before creating an offer." };
        }
        const discountValue = intent.params.discountPercent ?? 10;
        const offerType = intent.params.offerType ?? "percent";
        const pricing = calculateOfferPricing({
          sellingPrice: product.price,
          costPrice: product.costPrice,
          offerType,
          discountValue,
          minMarginPercent: business.minMarginPercent,
        });
        if (pricing.marginWarning) {
          warnings.push({ code: "MARGIN_GUARD", message: pricing.marginWarning });
        }
        const today = new Date();
        const nextWeek = new Date(today.getTime() + 7 * 86_400_000);
        const offer = await this.repos.offers.create(ownerId, business.id, {
          productId: product.id,
          type: offerType,
          title: `${discountValue}% Off ${product.name}`,
          discountValue,
          discountedPrice: pricing.discountedPrice,
          marginAfterDiscount: pricing.marginAfterDiscount,
          marginWarning: pricing.marginWarning,
          validFrom: today.toISOString().slice(0, 10),
          validTo: nextWeek.toISOString().slice(0, 10),
          status: pricing.isLossMaking ? "draft" : "active",
        });
        steps.push({
          tool: "create_offer_with_margin_guard",
          status: "ok",
          summary: `Created offer for ${product.name} at ₹${pricing.discountedPrice}.`,
        });
        return { offer, pricing };
      }

      case "add_loyalty_stamp": {
        const customers = await this.repos.customers.list(ownerId, business.id);
        const targetName = intent.params.customerName?.toLowerCase();
        const customer = targetName
          ? customers.find((c) => c.name.toLowerCase().includes(targetName))
          : customers[0];
        if (!customer) {
          steps.push({ tool: "add_loyalty_stamp", status: "skipped", summary: "Customer not found." });
          return { stamped: false, message: "Customer not found in your customer list." };
        }
        let card;
        try {
          const existing = await this.repos.loyalty.getById(ownerId, business.id, customer.id);
          card = await this.repos.loyalty.update(ownerId, business.id, customer.id, {
            stamps: existing.stamps + 1,
          });
        } catch {
          card = await this.repos.loyalty.create(
            ownerId,
            business.id,
            {
              customerId: customer.id,
              stamps: 1,
              target: 8,
              reward: `Free ${pack.labels.itemSingular}`,
              redeemedCount: 0,
            },
            customer.id
          );
        }
        steps.push({
          tool: "add_loyalty_stamp",
          status: "ok",
          summary: `Stamped loyalty card for ${customer.name} (${card.stamps}/${card.target}).`,
        });
        return { customerName: customer.name, loyalty: card };
      }

      case "broadcast_reminder": {
        const customers = await this.repos.customers.list(ownerId, business.id);
        const consentCheck = filterConsentedBroadcastRecipients(customers);
        warnings.push(...consentCheck.warnings);
        const gen = await this.gemini.generateContent({
          business,
          platform: "whatsapp_broadcast",
          type: "broadcast",
          topic: intent.params.topic ?? intent.summary,
        });
        warnings.push(...gen.warnings);
        const trust = evaluateContentTrust({
          text: gen.data.variants[0]?.text ?? "",
          bannedWords: business.brand.bannedWords,
        });
        warnings.push(...trust.warnings);
        const contentItem = await this.repos.contentItems.create(ownerId, business.id, {
          platform: "whatsapp_broadcast",
          type: "broadcast",
          variants: gen.data.variants,
          hashtags: gen.data.hashtags,
          status: "draft",
          source: "command",
          editedFromAI: false,
          warnings: trust.warnings,
        });
        steps.push({
          tool: "prepare_consented_broadcast",
          status: "ok",
          summary: `Drafted broadcast for ${consentCheck.eligible.length} opted-in recipient(s).`,
        });
        return {
          contentItem,
          eligibleRecipientCount: consentCheck.eligible.length,
          excludedWithoutConsent: consentCheck.excludedCount,
        };
      }

      case "plan_campaign": {
        const days = intent.params.campaignDays ?? 5;
        const plan = await this.gemini.planCampaign({
          business,
          products,
          objective: intent.params.topic ?? intent.summary,
          days,
          channels: business.channels.length > 0 ? business.channels : pack.defaultChannels.slice(0, 2),
        });
        warnings.push(...plan.warnings);
        const start = new Date();
        const end = new Date(start.getTime() + days * 86_400_000);
        const campaign = await this.repos.campaigns.create(ownerId, business.id, {
          name: plan.data.name,
          objective: plan.data.objective,
          productIds: products.filter((p) => p.active).slice(0, 3).map((p) => p.id),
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
        steps.push({
          tool: "plan_campaign",
          status: "ok",
          summary: `Created ${days}-day draft campaign "${campaign.name}".`,
        });
        return { campaign };
      }

      case "quick_insight": {
        const [sales, orders] = await Promise.all([
          this.repos.sales.list(ownerId, business.id),
          this.repos.orders.list(ownerId, business.id),
        ]);
        const summary = computeSalesSummary(sales, orders);
        steps.push({
          tool: "compute_sales_summary",
          status: "ok",
          summary: `Analyzed ${summary.transactionCount} recorded sales.`,
        });
        return { summary };
      }

      case "create_post":
      default: {
        const product = this.findProductByName(products, intent.params.productName);
        const platform = intent.params.channel ?? pack.defaultChannels[0] ?? "whatsapp_status";
        const gen = await this.gemini.generateContent({
          business,
          product,
          platform,
          type: platform === "whatsapp_status" ? "status" : "caption",
          topic: intent.params.topic ?? intent.summary,
        });
        warnings.push(...gen.warnings);
        const trust = evaluateContentTrust({
          text: gen.data.variants.map((v) => v.text).join("\n"),
          bannedWords: business.brand.bannedWords,
          knownProductPrices: products.map((p) => p.price),
        });
        warnings.push(...trust.warnings);
        const contentItem = await this.repos.contentItems.create(ownerId, business.id, {
          productId: product?.id,
          platform,
          type: platform === "whatsapp_status" ? "status" : "caption",
          variants: gen.data.variants,
          hashtags: gen.data.hashtags,
          altText: gen.data.altText,
          status: "draft",
          source: "command",
          editedFromAI: false,
          warnings: trust.warnings,
        });
        steps.push({
          tool: "generate_content",
          status: "ok",
          summary: `Created ${contentItem.variants.length} caption variant(s) for ${platform}.`,
        });
        return { contentItem };
      }
    }
  }
}
