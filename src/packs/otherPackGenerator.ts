import { GoogleGenAI } from "@google/genai";
import { GEMINI_MODELS } from "../config/models";
import type { ApiWarning } from "../types/api";
import {
  BUSINESS_MODULES,
  MARKETING_CHANNELS,
  OFFER_TYPES,
  type CustomBusinessPackDraft,
} from "../types/domain";
import { ValidationError } from "../types/errors";
import { customPackDraftInputSchema } from "../types/schemas";
import { BUSINESS_PACKS } from "./definitions";

export interface GenerateCustomPackInput {
  description: string;
  city?: string;
  language?: string;
}

export interface GenerateCustomPackResult {
  draft: CustomBusinessPackDraft;
  warnings: ApiWarning[];
}

/**
 * Injectable raw JSON generator signature so unit tests can exercise both
 * AI-generated drafts and malformed-output fallback behavior deterministically.
 */
export type CustomPackRawGenerator = (
  prompt: string,
  model: string
) => Promise<string>;

async function defaultGeminiPackGenerator(
  prompt: string,
  model: string,
  apiKey: string
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      temperature: 0.4,
    },
  });
  return response.text ?? "";
}

function buildCustomPackPrompt(input: GenerateCustomPackInput): string {
  const locationContext = input.city ? `City/Area: ${input.city}` : "Location: Local neighbourhood";
  const langContext = input.language ? `Preferred owner language: ${input.language}` : "Preferred language: English";

  return [
    "You are MarketMate AI configuring a practical marketing pack for a local small business.",
    "Return ONLY valid JSON matching the exact schema described below. No markdown fences or extra text.",
    "",
    `Owner's business description: ${JSON.stringify(input.description)}`,
    locationContext,
    langContext,
    "",
    `Allowed marketing channels: ${MARKETING_CHANNELS.join(", ")}`,
    `Allowed offer types: ${OFFER_TYPES.join(", ")}`,
    `Allowed emphasisedModules: ${BUSINESS_MODULES.join(", ")}`,
    "",
    "Required JSON shape:",
    JSON.stringify({
      businessTypeName: "Short label e.g. Tailoring Boutique",
      labels: {
        displayName: "Short display name",
        tagline: "Practical 1-line goal for the owner",
        itemSingular: "e.g. outfit",
        itemPlural: "e.g. outfits",
        catalogTitle: "e.g. Services & Stitching Rates",
        orderActionLabel: "e.g. Book Now",
        customerSingular: "customer",
        dailySpecialLabel: "Featured Today",
        soldOutLabel: "Slots Full",
      },
      defaultCategories: ["Category 1", "Category 2", "Category 3"],
      defaultMinMarginPercent: 30,
      sampleProducts: [
        {
          name: "Realistic item 1",
          category: "Category 1",
          price: 300,
          costPrice: 150,
          description: "Short practical description",
          iconKey: "star",
          isBestSeller: true,
        },
        {
          name: "Realistic item 2",
          category: "Category 2",
          price: 500,
          costPrice: 250,
          description: "Short practical description",
          iconKey: "box",
          isBestSeller: false,
        },
        {
          name: "Realistic item 3",
          category: "Category 3",
          price: 200,
          costPrice: 90,
          description: "Short practical description",
          iconKey: "sparkles",
          isBestSeller: false,
        },
      ],
      suggestedOfferTypes: [
        {
          type: "first_order",
          titleTemplate: "10% Off First Order",
          description: "Simple intro offer",
          recommendedDiscountPercent: 10,
        },
        {
          type: "referral",
          titleTemplate: "Refer a Neighbour & Save",
          description: "Word of mouth offer",
        },
      ],
      bestPostingTimes: [
        {
          slot: "morning",
          windowLabel: "9:30 AM – 11:00 AM",
          reason: "Local customers plan their day",
          channels: ["whatsapp_status"],
        },
        {
          slot: "evening",
          windowLabel: "6:00 PM – 8:00 PM",
          reason: "High evening WhatsApp browsing",
          channels: ["whatsapp_status", "instagram"],
        },
      ],
      relevantFestivals: [
        { name: "Diwali", timingHint: "Oct–Nov", promoAngle: "Festive pre-bookings" },
        { name: "New Year", timingHint: "Dec–Jan", promoAngle: "Seasonal bundle" },
      ],
      exampleVoiceCommands: [
        "Post our best seller on WhatsApp status",
        "Make a festival pre-order campaign",
        "Create a safe 10% first-order offer",
      ],
      defaultChannels: ["whatsapp_status", "whatsapp_broadcast", "public_shop"],
      toneDefaults: {
        primary: "Warm & Local",
        alternatives: ["Friendly", "Professional"],
        sampleGreeting: "Hello from our shop!",
        writingGuidance: "Simple, honest, local-first language.",
      },
      emphasisedModules: ["quick_catalog", "pre_orders"],
    }),
  ].join("\n");
}

function buildFallbackCustomPackDraft(
  description: string,
  nowIso: string
): CustomBusinessPackDraft {
  const base = BUSINESS_PACKS.other;
  const trimmed = description.trim();
  const titleHint =
    trimmed
      .split(/[.!?\n,]/)[0]
      ?.trim()
      .slice(0, 50) || "Local Business";

  return {
    businessTypeName: titleHint.length >= 2 ? titleHint : "Local Business",
    sourceDescription: trimmed,
    labels: {
      ...base.labels,
      displayName: titleHint.length >= 2 ? titleHint : base.labels.displayName,
    },
    defaultCategories: [...base.defaultCategories],
    defaultMinMarginPercent: base.defaultMinMarginPercent,
    sampleProducts: base.sampleProducts.map((p) => ({ ...p })),
    suggestedOfferTypes: base.suggestedOfferTypes.map((o) => ({ ...o })),
    bestPostingTimes: base.bestPostingTimes.map((t) => ({
      ...t,
      channels: [...t.channels],
    })),
    relevantFestivals: base.relevantFestivals.map((f) => ({ ...f })),
    exampleVoiceCommands: [...base.exampleVoiceCommands],
    defaultChannels: [...base.defaultChannels],
    toneDefaults: {
      ...base.toneDefaults,
      alternatives: [...base.toneDefaults.alternatives],
    },
    emphasisedModules: [...base.emphasisedModules],
    confirmedByOwner: false,
    generatedByAI: false,
    generatedAt: nowIso,
  };
}

/**
 * Generates an unconfirmed custom BusinessPack draft for businesses choosing packId === "other".
 * The owner must review and confirm the returned draft before saving it to businesses/{bid}.
 */
export async function generateCustomPackDraft(
  input: GenerateCustomPackInput,
  deps?: {
    apiKey?: string;
    rawGenerator?: CustomPackRawGenerator;
    now?: () => Date;
  }
): Promise<GenerateCustomPackResult> {
  const description = input.description.trim();
  if (description.length < 10 || description.length > 600) {
    throw new ValidationError(
      "Please describe your business in 10 to 600 characters so we can build a helpful pack."
    );
  }

  const nowIso = (deps?.now?.() ?? new Date()).toISOString();
  const warnings: ApiWarning[] = [];

  const generator: CustomPackRawGenerator | null =
    deps?.rawGenerator ??
    (deps?.apiKey
      ? (prompt, model) => defaultGeminiPackGenerator(prompt, model, deps.apiKey!)
      : null);

  if (!generator) {
    warnings.push({
      code: "AI_FALLBACK_USED",
      message: "Generated a starter pack template because AI generation is not configured yet. You can customize every field before confirming.",
    });
    return {
      draft: buildFallbackCustomPackDraft(description, nowIso),
      warnings,
    };
  }

  try {
    const prompt = buildCustomPackPrompt({
      description,
      city: input.city,
      language: input.language,
    });
    const rawText = await generator(prompt, GEMINI_MODELS.FAST_TEXT_VISION);
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    const parsedJson = JSON.parse(cleaned) as Record<string, unknown>;
    const candidate = {
      ...parsedJson,
      sourceDescription: description,
      confirmedByOwner: false,
      generatedByAI: true,
      generatedAt: nowIso,
    };

    const validated = customPackDraftInputSchema.safeParse(candidate);
    if (!validated.success) {
      warnings.push({
        code: "AI_OUTPUT_FALLBACK",
        message: "We adjusted your custom pack to a safe starter template. Please review and edit before confirming.",
      });
      return {
        draft: buildFallbackCustomPackDraft(description, nowIso),
        warnings,
      };
    }

    return {
      draft: validated.data,
      warnings,
    };
  } catch {
    warnings.push({
      code: "AI_UNAVAILABLE_FALLBACK",
      message: "AI pack generation was temporarily unavailable, so we created a starter draft you can customize and confirm.",
    });
    return {
      draft: buildFallbackCustomPackDraft(description, nowIso),
      warnings,
    };
  }
}

/**
 * Validates and marks a custom pack draft as confirmed by the business owner.
 */
export function confirmCustomPackDraft(
  draftInput: unknown
): CustomBusinessPackDraft {
  const parsed = customPackDraftInputSchema.safeParse(draftInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new ValidationError(
      `Invalid custom business pack draft: ${firstIssue?.path.join(".") || "draft"} ${firstIssue?.message ?? ""}`.trim()
    );
  }
  return {
    ...parsed.data,
    confirmedByOwner: true,
  };
}
