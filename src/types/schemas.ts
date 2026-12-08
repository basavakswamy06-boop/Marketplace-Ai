import { z } from "zod";
import {
  AGENT_RUN_STATUSES,
  BUSINESS_MODULES,
  BUSINESS_PACK_IDS,
  CALENDAR_ENTRY_STATUSES,
  CAMPAIGN_STATUSES,
  CONSENT_SOURCES,
  CONTENT_SOURCES,
  CONTENT_STATUSES,
  CONTENT_TYPES,
  MARKETING_CHANNELS,
  OFFER_STATUSES,
  OFFER_TYPES,
  ORDER_CHANNELS,
  ORDER_STATUSES,
  PLAN_TIERS,
  SALE_SOURCES,
  SEGMENT_BASES,
  SUBSCRIPTION_SCHEDULES,
  SUBSCRIPTION_STATUSES,
} from "./domain";

// ---------------------------------------------------------------------------
// Shared Primitives
// ---------------------------------------------------------------------------

export const slugSchema = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain lowercase letters, numbers, and hyphens only.");

export const safeHttpsUrlSchema = z
  .string()
  .trim()
  .url()
  .refine(
    (val) => val.startsWith("https://"),
    "Only HTTPS URLs are permitted."
  );

export const isoDateOnlySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.");

export const hhmmSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in HH:mm 24-hour format.");

export const phoneSchema = z
  .string()
  .trim()
  .min(7)
  .max(24)
  .regex(/^[+\d\s\-()]+$/, "Phone number contains invalid characters.");

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code like #E55A1C.");

export const businessPackIdSchema = z.enum(BUSINESS_PACK_IDS);
export const marketingChannelSchema = z.enum(MARKETING_CHANNELS);
export const businessModuleSchema = z.enum(BUSINESS_MODULES);
export const offerTypeSchema = z.enum(OFFER_TYPES);

// ---------------------------------------------------------------------------
// Business Pack Draft Schema (used to validate AI-generated "other" packs)
// ---------------------------------------------------------------------------

export const packLabelsSchema = z
  .object({
    displayName: z.string().trim().min(2).max(60),
    tagline: z.string().trim().min(4).max(140),
    itemSingular: z.string().trim().min(2).max(40),
    itemPlural: z.string().trim().min(2).max(40),
    catalogTitle: z.string().trim().min(2).max(60),
    orderActionLabel: z.string().trim().min(2).max(40),
    customerSingular: z.string().trim().min(2).max(40),
    dailySpecialLabel: z.string().trim().min(2).max(60),
    soldOutLabel: z.string().trim().min(2).max(40),
  })
  .strict();

export const packSampleProductSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    category: z.string().trim().min(1).max(50),
    price: z.number().min(1).max(1_000_000),
    costPrice: z.number().min(0).max(1_000_000),
    description: z.string().trim().min(2).max(240),
    iconKey: z.string().trim().min(1).max(40),
    isBestSeller: z.boolean(),
  })
  .strict()
  .refine((p) => p.costPrice <= p.price, {
    message: "Sample product costPrice cannot exceed selling price.",
    path: ["costPrice"],
  });

export const packSuggestedOfferSchema = z
  .object({
    type: offerTypeSchema,
    titleTemplate: z.string().trim().min(3).max(100),
    description: z.string().trim().min(5).max(240),
    recommendedDiscountPercent: z.number().min(1).max(60).optional(),
  })
  .strict();

export const packPostingTimeSchema = z
  .object({
    slot: z.string().trim().min(2).max(40),
    windowLabel: z.string().trim().min(3).max(60),
    reason: z.string().trim().min(5).max(200),
    channels: z.array(marketingChannelSchema).min(1).max(5),
  })
  .strict();

export const packFestivalHookSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    timingHint: z.string().trim().min(2).max(80),
    promoAngle: z.string().trim().min(5).max(200),
  })
  .strict();

export const packToneDefaultsSchema = z
  .object({
    primary: z.string().trim().min(2).max(40),
    alternatives: z.array(z.string().trim().min(2).max(40)).min(1).max(5),
    sampleGreeting: z.string().trim().min(3).max(160),
    writingGuidance: z.string().trim().min(5).max(260),
  })
  .strict();

export const customPackDraftInputSchema = z
  .object({
    businessTypeName: z.string().trim().min(2).max(60),
    sourceDescription: z.string().trim().min(10).max(600),
    labels: packLabelsSchema,
    defaultCategories: z.array(z.string().trim().min(1).max(50)).min(2).max(10),
    defaultMinMarginPercent: z.number().min(5).max(80),
    sampleProducts: z.array(packSampleProductSchema).min(3).max(8),
    suggestedOfferTypes: z.array(packSuggestedOfferSchema).min(2).max(6),
    bestPostingTimes: z.array(packPostingTimeSchema).min(2).max(5),
    relevantFestivals: z.array(packFestivalHookSchema).min(2).max(8),
    exampleVoiceCommands: z.array(z.string().trim().min(4).max(160)).min(3).max(8),
    defaultChannels: z.array(marketingChannelSchema).min(1).max(6),
    toneDefaults: packToneDefaultsSchema,
    emphasisedModules: z.array(businessModuleSchema).min(1).max(6),
    confirmedByOwner: z.boolean().default(false),
    generatedByAI: z.boolean().default(true),
    generatedAt: z.string().datetime(),
  })
  .strict();

// ---------------------------------------------------------------------------
// Domain Entity Schemas (Create / Patch)
// ---------------------------------------------------------------------------

export const userProfilePatchSchema = z
  .object({
    displayName: z.string().trim().min(1).max(100).optional(),
    phone: phoneSchema.optional(),
    language: z.string().trim().min(2).max(32).optional(),
    onboardingDone: z.boolean().optional(),
    simpleMode: z.boolean().optional(),
    textScale: z.number().min(0.8).max(2.0).optional(),
  })
  .strict();

export const dayHoursSchema = z
  .object({
    open: hhmmSchema,
    close: hhmmSchema,
    closed: z.boolean().optional(),
  })
  .strict();

export const weeklyHoursSchema = z
  .object({
    mon: dayHoursSchema.optional(),
    tue: dayHoursSchema.optional(),
    wed: dayHoursSchema.optional(),
    thu: dayHoursSchema.optional(),
    fri: dayHoursSchema.optional(),
    sat: dayHoursSchema.optional(),
    sun: dayHoursSchema.optional(),
  })
  .strict();

export const businessBrandSchema = z
  .object({
    primaryColor: hexColorSchema.default("#E55A1C"),
    logoUrl: safeHttpsUrlSchema.optional(),
    preferredPhrases: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
    bannedWords: z.array(z.string().trim().min(1).max(50)).max(30).default([]),
  })
  .strict();

export const businessPublicFieldsSchema = z
  .object({
    showHours: z.boolean().default(true),
    showWhatsapp: z.boolean().default(true),
    showArea: z.boolean().default(true),
    showCity: z.boolean().default(true),
    showSpecialToday: z.boolean().default(true),
    showPrices: z.boolean().default(true),
    showLogo: z.boolean().default(true),
    showDescription: z.boolean().default(true),
  })
  .strict();

export const businessCreateSchema = z
  .object({
    packId: businessPackIdSchema,
    name: z.string().trim().min(1).max(120),
    type: z.string().trim().min(1).max(60),
    city: z.string().trim().max(80).default(""),
    area: z.string().trim().max(120).default(""),
    description: z.string().trim().max(500).default(""),
    tone: z.string().trim().min(1).max(60).default("Warm & Local"),
    language: z.string().trim().min(2).max(32).default("English"),
    channels: z.array(marketingChannelSchema).max(10).default(["whatsapp_status", "public_shop"]),
    goal: z.string().trim().max(120).default("More daily orders"),
    monthlyBudget: z.number().min(0).max(10_000_000).default(0),
    minMarginPercent: z.number().min(0).max(100).default(20),
    hours: weeklyHoursSchema.default({}),
    isOpen: z.boolean().default(true),
    specialToday: z.string().trim().max(200).default(""),
    slug: slugSchema,
    brand: businessBrandSchema.default({
      primaryColor: "#E55A1C",
      preferredPhrases: [],
      bannedWords: [],
    }),
    whatsappNumber: phoneSchema.optional(),
    publicFields: businessPublicFieldsSchema.default({
      showHours: true,
      showWhatsapp: true,
      showArea: true,
      showCity: true,
      showSpecialToday: true,
      showPrices: true,
      showLogo: true,
      showDescription: true,
    }),
    customPack: customPackDraftInputSchema.optional(),
  })
  .strict();

export const productCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    category: z.string().trim().min(1).max(60).default("General"),
    price: z.number().min(0).max(10_000_000),
    costPrice: z.number().min(0).max(10_000_000).optional(),
    description: z.string().trim().max(400).default(""),
    imageUrl: safeHttpsUrlSchema.optional(),
    iconKey: z.string().trim().min(1).max(40).default("box"),
    isBestSeller: z.boolean().default(false),
    soldOut: z.boolean().default(false),
    active: z.boolean().default(true),
  })
  .strict();

export const contentItemCreateSchema = z
  .object({
    productId: z.string().trim().min(1).max(128).optional(),
    platform: marketingChannelSchema,
    type: z.enum(CONTENT_TYPES),
    variants: z
      .array(
        z
          .object({
            text: z.string().trim().min(1).max(2000),
            tone: z.string().trim().min(1).max(60),
          })
          .strict()
      )
      .min(1)
      .max(5),
    hashtags: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    imageUrl: safeHttpsUrlSchema.optional(),
    altText: z.string().trim().max(240).optional(),
    status: z.enum(CONTENT_STATUSES).default("draft"),
    scheduledFor: z.string().datetime().optional(),
    source: z.enum(CONTENT_SOURCES).default("command"),
    editedFromAI: z.boolean().default(false),
    warnings: z
      .array(
        z
          .object({
            code: z.string().trim().min(1).max(60),
            message: z.string().trim().min(1).max(300),
            field: z.string().trim().max(60).optional(),
          })
          .strict()
      )
      .max(20)
      .default([]),
  })
  .strict();

export const campaignCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    objective: z.string().trim().min(1).max(200),
    productIds: z.array(z.string().trim().min(1).max(128)).max(30).default([]),
    segmentIds: z.array(z.string().trim().min(1).max(128)).max(20).default([]),
    channels: z.array(marketingChannelSchema).min(1).max(10),
    budget: z.number().min(0).max(10_000_000).default(0),
    startDate: isoDateOnlySchema,
    endDate: isoDateOnlySchema,
    status: z.enum(CAMPAIGN_STATUSES).default("draft"),
    calendar: z
      .array(
        z
          .object({
            date: isoDateOnlySchema,
            contentId: z.string().trim().min(1).max(128).optional(),
            channel: marketingChannelSchema,
            status: z.enum(CALENDAR_ENTRY_STATUSES).default("planned"),
            title: z.string().trim().max(120).optional(),
          })
          .strict()
      )
      .max(60)
      .default([]),
    aiGenerated: z.boolean().default(false),
  })
  .strict();

export const segmentCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(300),
    basis: z.enum(SEGMENT_BASES),
    size: z.number().int().min(0).max(1_000_000).optional(),
    bestChannel: marketingChannelSchema,
    bestTime: z.string().trim().min(1).max(80),
    messageAngle: z.string().trim().min(1).max(240),
    relevant: z.boolean().default(true),
  })
  .strict();

export const offerCreateSchema = z
  .object({
    productId: z.string().trim().min(1).max(128),
    segmentId: z.string().trim().min(1).max(128).optional(),
    type: offerTypeSchema,
    title: z.string().trim().max(120).optional(),
    discountValue: z.number().min(0).max(1_000_000),
    discountedPrice: z.number().min(0).max(10_000_000),
    marginAfterDiscount: z.number().min(-1000).max(100).nullable(),
    marginWarning: z.string().trim().max(240).optional(),
    validFrom: isoDateOnlySchema,
    validTo: isoDateOnlySchema,
    status: z.enum(OFFER_STATUSES).default("draft"),
  })
  .strict();

export const customerCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    nickname: z.string().trim().max(60).optional(),
    whatsapp: phoneSchema.optional(),
    consent: z
      .object({
        given: z.boolean(),
        givenAt: z.string().datetime().optional(),
        source: z.enum(CONSENT_SOURCES),
      })
      .strict(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    firstSeen: z.string().datetime(),
    lastSeen: z.string().datetime(),
    totalOrders: z.number().int().min(0).default(0),
    totalSpend: z.number().min(0).default(0),
  })
  .strict();

export const orderLineItemSchema = z
  .object({
    productId: z.string().trim().min(1).max(128).optional(),
    name: z.string().trim().min(1).max(100),
    qty: z.number().int().min(1).max(10_000),
    price: z.number().min(0).max(10_000_000),
  })
  .strict();

export const orderCreateSchema = z
  .object({
    customerId: z.string().trim().min(1).max(128).optional(),
    customerName: z.string().trim().max(100).optional(),
    items: z.array(orderLineItemSchema).min(1).max(100),
    total: z.number().min(0).max(100_000_000),
    channel: z.enum(ORDER_CHANNELS),
    status: z.enum(ORDER_STATUSES).default("new"),
    note: z.string().trim().max(400).optional(),
    date: z.string().trim().min(10).max(40),
  })
  .strict();

export const loyaltyCreateSchema = z
  .object({
    customerId: z.string().trim().min(1).max(128),
    stamps: z.number().int().min(0).max(10_000).default(0),
    target: z.number().int().min(1).max(100).default(10),
    reward: z.string().trim().min(2).max(160),
    redeemedCount: z.number().int().min(0).max(10_000).default(0),
  })
  .strict();

export const subscriptionCreateSchema = z
  .object({
    customerId: z.string().trim().min(1).max(128),
    items: z.array(orderLineItemSchema).min(1).max(50),
    schedule: z.enum(SUBSCRIPTION_SCHEDULES),
    days: z
      .array(z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]))
      .min(1)
      .max(7),
    cutoffTime: hhmmSchema,
    status: z.enum(SUBSCRIPTION_STATUSES).default("active"),
    area: z.string().trim().min(1).max(120),
  })
  .strict();

export const saleCreateSchema = z
  .object({
    date: isoDateOnlySchema,
    productName: z.string().trim().min(1).max(100),
    productId: z.string().trim().min(1).max(128).optional(),
    quantity: z.number().min(0.01).max(100_000),
    amount: z.number().min(0).max(100_000_000),
    channel: z.union([z.enum(ORDER_CHANNELS), marketingChannelSchema]),
    source: z.enum(SALE_SOURCES).default("manual"),
  })
  .strict();

export const campaignResultCreateSchema = z
  .object({
    campaignId: z.string().trim().min(1).max(128),
    date: isoDateOnlySchema,
    impressions: z.number().int().min(0).optional(),
    clicks: z.number().int().min(0).optional(),
    enquiries: z.number().int().min(0).default(0),
    orders: z.number().int().min(0).default(0),
    revenue: z.number().min(0).default(0),
    spend: z.number().min(0).default(0),
    notes: z.string().trim().max(300).optional(),
  })
  .strict();

export const agentRunCreateSchema = z
  .object({
    businessId: z.string().trim().min(1).max(128),
    command: z.string().trim().min(1).max(500),
    intent: z.string().trim().min(1).max(80),
    status: z.enum(AGENT_RUN_STATUSES),
    model: z.string().trim().min(1).max(80),
    steps: z
      .array(
        z
          .object({
            tool: z.string().trim().min(1).max(80),
            status: z.enum(["ok", "skipped", "error"]),
            summary: z.string().trim().min(1).max(200),
          })
          .strict()
      )
      .max(25),
    warnings: z
      .array(
        z
          .object({
            code: z.string().trim().min(1).max(60),
            message: z.string().trim().min(1).max(300),
            field: z.string().trim().max(60).optional(),
          })
          .strict()
      )
      .max(20)
      .default([]),
    durationMs: z.number().int().min(0),
  })
  .strict();

export const planTierSchema = z.enum(PLAN_TIERS);
