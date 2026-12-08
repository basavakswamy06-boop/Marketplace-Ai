import { GoogleGenAI } from "@google/genai";
import { AI_LIMITS } from "../config/constants";
import { GEMINI_MODELS } from "../config/models";
import { resolveEffectivePack } from "../packs/registry";
import type { ApiWarning } from "../types/api";
import type {
  BusinessDoc,
  ContentType,
  MarketingChannel,
  ProductDoc,
} from "../types/domain";
import {
  buildCampaignPlanPrompt,
  buildContentPrompt,
  buildLedgerScanPrompt,
  buildLocalEventsPrompt,
  buildMagicCommandPrompt,
  buildPosterImagePrompt,
  buildSnapPrompt,
} from "./prompts";
import {
  campaignPlanOutputSchema,
  contentGenerationOutputSchema,
  ledgerScanOutputSchema,
  localEventsOutputSchema,
  magicCommandIntentSchema,
  snapExtractionOutputSchema,
  type CampaignPlanOutput,
  type ContentGenerationOutput,
  type LedgerScanOutput,
  type LocalEventsOutput,
  type MagicCommandIntent,
  type SnapExtractionOutput,
} from "./schemas";

export interface GeminiTextRequest {
  model: string;
  prompt: string;
  imageBase64?: string;
  imageMimeType?: string;
  useGoogleSearch?: boolean;
  temperature?: number;
}

export interface GeminiImageRequest {
  model: string;
  prompt: string;
}

export interface GeminiTransport {
  generateJson(req: GeminiTextRequest): Promise<string>;
  generateImageDataUrl(req: GeminiImageRequest): Promise<string | null>;
}

function stripJsonFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`AI request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function createLiveGeminiTransport(apiKey: string): GeminiTransport {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generateJson(req: GeminiTextRequest): Promise<string> {
      const parts: Array<
        { text: string } | { inlineData: { data: string; mimeType: string } }
      > = [{ text: req.prompt }];

      if (req.imageBase64 && req.imageMimeType) {
        parts.unshift({
          inlineData: { data: req.imageBase64, mimeType: req.imageMimeType },
        });
      }

      const response = await withTimeout(
        ai.models.generateContent({
          model: req.model,
          contents: { parts },
          config: {
            responseMimeType: req.useGoogleSearch ? undefined : "application/json",
            temperature: req.temperature ?? 0.4,
            ...(req.useGoogleSearch ? { tools: [{ googleSearch: {} }] } : {}),
          },
        }),
        AI_LIMITS.REQUEST_TIMEOUT_MS
      );

      return response.text ?? "";
    },

    async generateImageDataUrl(req: GeminiImageRequest): Promise<string | null> {
      const response = await withTimeout(
        ai.models.generateContent({
          model: req.model,
          contents: req.prompt,
        }),
        AI_LIMITS.IMAGE_TIMEOUT_MS
      );

      const candidates = response.candidates ?? [];
      for (const candidate of candidates) {
        const parts = candidate.content?.parts ?? [];
        for (const part of parts) {
          if (part.inlineData?.data) {
            const mime = part.inlineData.mimeType ?? "image/png";
            return `data:${mime};base64,${part.inlineData.data}`;
          }
        }
      }
      return null;
    },
  };
}

export interface AiCallResult<T> {
  data: T;
  model: string;
  usedFallback: boolean;
  warnings: ApiWarning[];
}

/**
 * High-level server-side Gemini AI service with strict Zod parsing and safe
 * pack-driven fallbacks so non-technical owners never hit cryptic crashes.
 */
export class GeminiService {
  private readonly transport: GeminiTransport | null;

  constructor(options: { apiKey?: string; transport?: GeminiTransport }) {
    this.transport =
      options.transport ??
      (options.apiKey ? createLiveGeminiTransport(options.apiKey) : null);
  }

  async analyzeSnapPhoto(input: {
    business: BusinessDoc;
    imageBase64: string;
    imageMimeType: string;
    ownerHint?: string;
  }): Promise<AiCallResult<SnapExtractionOutput>> {
    const pack = resolveEffectivePack(input.business);
    const model = GEMINI_MODELS.FAST_TEXT_VISION;
    const sample = pack.sampleProducts[0];

    const fallback: SnapExtractionOutput = {
      productName: input.ownerHint?.trim().slice(0, 60) || sample?.name || "Today's Special",
      category: sample?.category ?? pack.defaultCategories[0] ?? "Best Sellers",
      suggestedPrice: sample?.price ?? 100,
      description: sample?.description ?? `Freshly prepared at ${input.business.name}.`,
      iconKey: sample?.iconKey ?? "sparkles",
      posterHeadline: `${pack.labels.dailySpecialLabel}!`,
      posterTagline: `${input.business.name} — Order on WhatsApp`,
      variants: [
        {
          text: `${pack.toneDefaults.sampleGreeting} ${input.ownerHint?.trim() || sample?.name || pack.labels.dailySpecialLabel} is ready at ${input.business.name}. Message us on WhatsApp to reserve yours!`,
          tone: pack.toneDefaults.primary,
        },
      ],
      hashtags: ["#LocalShop", "#FreshToday"],
    };

    if (!this.transport) {
      return {
        data: fallback,
        model,
        usedFallback: true,
        warnings: [
          {
            code: "AI_FALLBACK_USED",
            message: "AI key not configured; created a quick editable draft from your shop pack.",
          },
        ],
      };
    }

    try {
      const raw = await this.transport.generateJson({
        model,
        prompt: buildSnapPrompt({
          business: input.business,
          ownerHint: input.ownerHint,
        }),
        imageBase64: input.imageBase64,
        imageMimeType: input.imageMimeType,
      });
      const parsed = snapExtractionOutputSchema.safeParse(
        JSON.parse(stripJsonFences(raw))
      );
      if (parsed.success) {
        return { data: parsed.data, model, usedFallback: false, warnings: [] };
      }
    } catch {
      // fall through to safe fallback
    }

    return {
      data: fallback,
      model,
      usedFallback: true,
      warnings: [
        {
          code: "AI_FALLBACK_USED",
          message: "Photo analysis returned an incomplete draft; please verify price and title before sharing.",
        },
      ],
    };
  }

  async generateContent(input: {
    business: BusinessDoc;
    product?: ProductDoc;
    platform: MarketingChannel;
    type: ContentType;
    topic: string;
  }): Promise<AiCallResult<ContentGenerationOutput>> {
    const pack = resolveEffectivePack(input.business);
    const model = GEMINI_MODELS.FAST_TEXT_VISION;

    const itemLine = input.product
      ? `${input.product.name} at ₹${input.product.price}`
      : input.topic;

    const fallback: ContentGenerationOutput = {
      variants: [
        {
          text: `${pack.toneDefaults.sampleGreeting} ${itemLine} available now at ${input.business.name}${input.business.area ? `, ${input.business.area}` : ""}. Reply on WhatsApp to ${pack.labels.orderActionLabel.toLowerCase()}!`,
          tone: input.business.tone || pack.toneDefaults.primary,
        },
        {
          text: `${input.business.name}: ${itemLine}. Fresh & ready today — message us directly to book!`,
          tone: pack.toneDefaults.alternatives[0] ?? "Short & Crisp",
        },
      ],
      hashtags: ["#SupportLocal", `#${input.business.city.replace(/\s+/g, "") || "LocalShop"}`],
      altText: `${input.business.name} ${input.type} featuring ${itemLine}`,
    };

    if (!this.transport) {
      return {
        data: fallback,
        model,
        usedFallback: true,
        warnings: [
          {
            code: "AI_FALLBACK_USED",
            message: "Generated a pack-based draft because Gemini API is not configured.",
          },
        ],
      };
    }

    try {
      const raw = await this.transport.generateJson({
        model,
        prompt: buildContentPrompt(input),
      });
      const parsed = contentGenerationOutputSchema.safeParse(
        JSON.parse(stripJsonFences(raw))
      );
      if (parsed.success) {
        return { data: parsed.data, model, usedFallback: false, warnings: [] };
      }
    } catch {
      // fall through
    }

    return {
      data: fallback,
      model,
      usedFallback: true,
      warnings: [
        {
          code: "AI_FALLBACK_USED",
          message: "Used a reliable starter caption while AI service recovers.",
        },
      ],
    };
  }

  async generatePoster(input: {
    business: BusinessDoc;
    headline: string;
    tagline: string;
    productName?: string;
    priceInr?: number;
  }): Promise<AiCallResult<{ imageDataUrl: string | null }>> {
    const model = GEMINI_MODELS.POSTER_IMAGE;

    if (!this.transport) {
      return {
        data: { imageDataUrl: null },
        model,
        usedFallback: true,
        warnings: [
          {
            code: "AI_IMAGE_UNAVAILABLE",
            message: "Poster image generation requires GEMINI_API_KEY; you can still share the text card.",
          },
        ],
      };
    }

    try {
      const dataUrl = await this.transport.generateImageDataUrl({
        model,
        prompt: buildPosterImagePrompt(input),
      });
      if (dataUrl) {
        return {
          data: { imageDataUrl: dataUrl },
          model,
          usedFallback: false,
          warnings: [],
        };
      }
    } catch {
      // fall through
    }

    return {
      data: { imageDataUrl: null },
      model,
      usedFallback: true,
      warnings: [
        {
          code: "AI_IMAGE_UNAVAILABLE",
          message: "Poster generation timed out or failed; text captions are still ready to share.",
        },
      ],
    };
  }

  async planCampaign(input: {
    business: BusinessDoc;
    products: ProductDoc[];
    objective: string;
    days: number;
    channels: MarketingChannel[];
  }): Promise<AiCallResult<CampaignPlanOutput>> {
    const pack = resolveEffectivePack(input.business);
    const model = GEMINI_MODELS.FAST_TEXT_VISION;
    const channels = input.channels.length > 0 ? input.channels : pack.defaultChannels.slice(0, 2);
    const heroProduct = input.products.find((p) => p.active && p.isBestSeller) ?? input.products[0];

    const fallbackCalendar = Array.from({ length: Math.min(input.days, 7) }, (_, i) => {
      const ch = channels[i % channels.length] ?? "whatsapp_status";
      return {
        dayOffset: i,
        channel: ch,
        title: `Day ${i + 1}: ${heroProduct?.name ?? pack.labels.dailySpecialLabel}`,
        draftCaption: `${pack.toneDefaults.sampleGreeting} ${input.objective} — order ${heroProduct?.name ?? pack.labels.itemPlural} from ${input.business.name} today!`,
      };
    });

    const fallback: CampaignPlanOutput = {
      name: `${input.business.name} ${input.days}-Day Boost`,
      objective: input.objective,
      channels,
      calendar: fallbackCalendar,
    };

    if (!this.transport) {
      return {
        data: fallback,
        model,
        usedFallback: true,
        warnings: [
          {
            code: "AI_FALLBACK_USED",
            message: "Created a pack-based campaign schedule; customize any day before publishing.",
          },
        ],
      };
    }

    try {
      const raw = await this.transport.generateJson({
        model,
        prompt: buildCampaignPlanPrompt({ ...input, channels }),
      });
      const parsed = campaignPlanOutputSchema.safeParse(
        JSON.parse(stripJsonFences(raw))
      );
      if (parsed.success) {
        return { data: parsed.data, model, usedFallback: false, warnings: [] };
      }
    } catch {
      // fall through
    }

    return {
      data: fallback,
      model,
      usedFallback: true,
      warnings: [
        {
          code: "AI_FALLBACK_USED",
          message: "Created a safe starter campaign calendar from your shop pack.",
        },
      ],
    };
  }

  async scanLedgerPhoto(input: {
    business: BusinessDoc;
    imageBase64: string;
    imageMimeType: string;
    defaultDate: string;
  }): Promise<AiCallResult<LedgerScanOutput>> {
    const model = GEMINI_MODELS.FAST_TEXT_VISION;

    if (!this.transport) {
      return {
        data: { entries: [] },
        model,
        usedFallback: true,
        warnings: [
          {
            code: "AI_FALLBACK_USED",
            message: "Ledger scanning requires Gemini Vision API key; enter sales manually or configure GEMINI_API_KEY.",
          },
        ],
      };
    }

    try {
      const raw = await this.transport.generateJson({
        model,
        prompt: buildLedgerScanPrompt(input.business, input.defaultDate),
        imageBase64: input.imageBase64,
        imageMimeType: input.imageMimeType,
        temperature: 0.1,
      });
      const parsed = ledgerScanOutputSchema.safeParse(
        JSON.parse(stripJsonFences(raw))
      );
      if (parsed.success) {
        return { data: parsed.data, model, usedFallback: false, warnings: [] };
      }
    } catch {
      // fall through
    }

    return {
      data: { entries: [] },
      model,
      usedFallback: true,
      warnings: [
        {
          code: "LEDGER_UNREADABLE",
          message: "Could not reliably read rows from that photo. Please retry in brighter light or log entries manually.",
        },
      ],
    };
  }

  async discoverLocalEvents(input: {
    business: BusinessDoc;
    todayIso: string;
  }): Promise<AiCallResult<LocalEventsOutput>> {
    const pack = resolveEffectivePack(input.business);
    const model = GEMINI_MODELS.FAST_TEXT_VISION;

    const fallback: LocalEventsOutput = {
      events: pack.relevantFestivals.slice(0, 4).map((f, idx) => {
        const dt = new Date(`${input.todayIso}T00:00:00.000Z`);
        dt.setUTCDate(dt.getUTCDate() + (idx + 1) * 7);
        return {
          name: f.name,
          date: dt.toISOString().slice(0, 10),
          category: "festival" as const,
          relevanceScore: 80,
          suggestedAngle: f.promoAngle,
        };
      }),
    };

    if (!this.transport) {
      return {
        data: fallback,
        model,
        usedFallback: true,
        warnings: [
          {
            code: "AI_FALLBACK_USED",
            message: "Showing upcoming pack festival ideas; connect GEMINI_API_KEY for live local event discovery.",
          },
        ],
      };
    }

    try {
      const raw = await this.transport.generateJson({
        model,
        prompt: buildLocalEventsPrompt(input.business, input.todayIso),
        useGoogleSearch: true,
      });
      const match = raw.match(/\{[\s\S]*\}/);
      const parsed = localEventsOutputSchema.safeParse(
        JSON.parse(stripJsonFences(match ? match[0] : raw))
      );
      if (parsed.success && parsed.data.events.length > 0) {
        return { data: parsed.data, model, usedFallback: false, warnings: [] };
      }
    } catch {
      // fall through
    }

    return {
      data: fallback,
      model,
      usedFallback: true,
      warnings: [
        {
          code: "AI_FALLBACK_USED",
          message: "Used pack seasonal hooks because live event lookup was unavailable.",
        },
      ],
    };
  }

  async classifyMagicCommand(input: {
    business: BusinessDoc;
    products: ProductDoc[];
    command: string;
  }): Promise<AiCallResult<MagicCommandIntent>> {
    const model = GEMINI_MODELS.FAST_TEXT_VISION;

    if (this.transport) {
      try {
        const raw = await this.transport.generateJson({
          model,
          prompt: buildMagicCommandPrompt(input),
          temperature: 0.1,
        });
        const parsed = magicCommandIntentSchema.safeParse(
          JSON.parse(stripJsonFences(raw))
        );
        if (parsed.success) {
          return { data: parsed.data, model, usedFallback: false, warnings: [] };
        }
      } catch {
        // fall through to deterministic local parser
      }
    }

    return {
      data: parseCommandDeterministically(input.command, input.products),
      model,
      usedFallback: true,
      warnings: [],
    };
  }
}

/**
 * Fast, deterministic fallback parser so voice/tap commands continue working reliably
 * even during transient AI outages or offline local development.
 */
export function parseCommandDeterministically(
  command: string,
  products: ProductDoc[]
): MagicCommandIntent {
  const lower = command.toLowerCase();
  const matchedProduct = products.find((p) =>
    lower.includes(p.name.toLowerCase())
  );

  if (/\bsold\s*out\b|\bfinished\b|\bout\s+of\s+stock\b/.test(lower)) {
    return {
      intent: "mark_sold_out",
      summary: `Mark ${matchedProduct?.name ?? "item"} as sold out`,
      requiresConfirmation: true,
      params: { productName: matchedProduct?.name, soldOut: true },
    };
  }

  if (/\bclose\s+(the\s+)?shop\b|\bshop\s+closed\b/.test(lower)) {
    return {
      intent: "toggle_open",
      summary: "Mark shop as closed on public page",
      requiresConfirmation: true,
      params: { isOpen: false },
    };
  }

  if (/\bopen\s+(the\s+)?shop\b|\bshop\s+open\b/.test(lower)) {
    return {
      intent: "toggle_open",
      summary: "Mark shop as open on public page",
      requiresConfirmation: false,
      params: { isOpen: true },
    };
  }

  if (/\bstamp\b|\bloyalty\b/.test(lower)) {
    const nameMatch = command.match(/(?:for|to)\s+([A-Za-z][A-Za-z\s]{1,40})/i);
    return {
      intent: "add_loyalty_stamp",
      summary: `Add loyalty stamp for ${nameMatch?.[1]?.trim() ?? "customer"}`,
      requiresConfirmation: false,
      params: { customerName: nameMatch?.[1]?.trim() },
    };
  }

  if (/\bcampaign\b|\bweek\s+plan\b|\b\d+[- ]day\b/.test(lower)) {
    const daysMatch = lower.match(/(\d+)\s*[- ]?day/);
    return {
      intent: "plan_campaign",
      summary: `Plan a ${daysMatch ? Number(daysMatch[1]) : 5}-day marketing campaign`,
      requiresConfirmation: false,
      params: {
        campaignDays: daysMatch ? Math.min(14, Math.max(2, Number(daysMatch[1]))) : 5,
        topic: command.trim().slice(0, 180),
      },
    };
  }

  if (/\boffer\b|\bdiscount\b|\b%\s*off\b|\bcombo\b/.test(lower)) {
    const pctMatch = lower.match(/(\d{1,2})\s*%/);
    return {
      intent: "create_offer",
      summary: `Create margin-checked offer for ${matchedProduct?.name ?? "best seller"}`,
      requiresConfirmation: true,
      params: {
        productName: matchedProduct?.name,
        discountPercent: pctMatch ? Number(pctMatch[1]) : 10,
        offerType: lower.includes("combo") ? "combo" : "percent",
      },
    };
  }

  if (/\bbroadcast\b|\bremind\b|\bregulars\b/.test(lower)) {
    return {
      intent: "broadcast_reminder",
      summary: "Draft WhatsApp broadcast for opted-in regulars",
      requiresConfirmation: true,
      params: { topic: command.trim().slice(0, 180), channel: "whatsapp_broadcast" },
    };
  }

  if (/\bspecial\b|\btoday['’]?s\b/.test(lower) && !/\bpost\b|\bposter\b/.test(lower)) {
    return {
      intent: "set_daily_special",
      summary: "Update today's shop special",
      requiresConfirmation: false,
      params: { specialText: command.trim().slice(0, 180) },
    };
  }

  if (/\bsales\b|\binsight\b|\bhow\s+did\s+we\s+do\b|\bquiet\s+day\b/.test(lower)) {
    return {
      intent: "quick_insight",
      summary: "Summarize sales performance and quick tips",
      requiresConfirmation: false,
      params: {},
    };
  }

  return {
    intent: "create_post",
    summary: "Create ready-to-share WhatsApp / social post",
    requiresConfirmation: false,
    params: {
      productName: matchedProduct?.name,
      topic: command.trim().slice(0, 180),
      channel: lower.includes("instagram") ? "instagram" : "whatsapp_status",
    },
  };
}
