import { z } from "zod";
import { MARKETING_CHANNELS, OFFER_TYPES } from "../types/domain";

export const captionVariantOutputSchema = z.object({
  text: z.string().trim().min(4).max(1500),
  tone: z.string().trim().min(2).max(60),
});

export const snapExtractionOutputSchema = z.object({
  productName: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(60),
  suggestedPrice: z.number().min(1).max(1_000_000),
  description: z.string().trim().min(2).max(350),
  iconKey: z.string().trim().min(1).max(40).default("sparkles"),
  posterHeadline: z.string().trim().min(2).max(80),
  posterTagline: z.string().trim().min(2).max(140),
  variants: z.array(captionVariantOutputSchema).min(1).max(4),
  hashtags: z.array(z.string().trim().min(1).max(50)).max(15).default([]),
});

export type SnapExtractionOutput = z.infer<typeof snapExtractionOutputSchema>;

export const contentGenerationOutputSchema = z.object({
  variants: z.array(captionVariantOutputSchema).min(1).max(4),
  hashtags: z.array(z.string().trim().min(1).max(50)).max(15).default([]),
  altText: z.string().trim().max(240).optional(),
});

export type ContentGenerationOutput = z.infer<typeof contentGenerationOutputSchema>;

export const campaignPlanOutputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  objective: z.string().trim().min(3).max(200),
  channels: z.array(z.enum(MARKETING_CHANNELS)).min(1).max(6),
  calendar: z
    .array(
      z.object({
        dayOffset: z.number().int().min(0).max(30),
        channel: z.enum(MARKETING_CHANNELS),
        title: z.string().trim().min(2).max(120),
        draftCaption: z.string().trim().min(4).max(1000),
      })
    )
    .min(1)
    .max(14),
});

export type CampaignPlanOutput = z.infer<typeof campaignPlanOutputSchema>;

export const ledgerScanOutputSchema = z.object({
  entries: z
    .array(
      z.object({
        date: z
          .string()
          .trim()
          .regex(/^\d{4}-\d{2}-\d{2}$/),
        productName: z.string().trim().min(1).max(100),
        quantity: z.number().min(0.01).max(100_000),
        amount: z.number().min(0).max(100_000_000),
      })
    )
    .max(100),
});

export type LedgerScanOutput = z.infer<typeof ledgerScanOutputSchema>;

export const localEventsOutputSchema = z.object({
  events: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(100),
        date: z
          .string()
          .trim()
          .regex(/^\d{4}-\d{2}-\d{2}$/),
        category: z.enum(["festival", "local_event", "weather", "seasonal"]),
        relevanceScore: z.number().min(0).max(100),
        suggestedAngle: z.string().trim().min(4).max(240),
      })
    )
    .max(12),
});

export type LocalEventsOutput = z.infer<typeof localEventsOutputSchema>;

export const MAGIC_INTENTS = [
  "create_post",
  "plan_campaign",
  "create_offer",
  "mark_sold_out",
  "set_daily_special",
  "toggle_open",
  "add_loyalty_stamp",
  "broadcast_reminder",
  "quick_insight",
  "unknown",
] as const;

export type MagicIntent = (typeof MAGIC_INTENTS)[number];

export const magicCommandIntentSchema = z.object({
  intent: z.enum(MAGIC_INTENTS),
  summary: z.string().trim().min(2).max(240),
  requiresConfirmation: z.boolean(),
  params: z
    .object({
      productName: z.string().trim().max(100).optional(),
      specialText: z.string().trim().max(200).optional(),
      isOpen: z.boolean().optional(),
      soldOut: z.boolean().optional(),
      discountPercent: z.number().min(1).max(90).optional(),
      offerType: z.enum(OFFER_TYPES).optional(),
      channel: z.enum(MARKETING_CHANNELS).optional(),
      customerName: z.string().trim().max(100).optional(),
      campaignDays: z.number().int().min(2).max(14).optional(),
      topic: z.string().trim().max(200).optional(),
    })
    .default({}),
});

export type MagicCommandIntent = z.infer<typeof magicCommandIntentSchema>;
