import type { ApiWarning } from "./api";
import type { OwnedDocument } from "../repositories/baseRepository";

// ---------------------------------------------------------------------------
// Core Enumerations & Literals
// ---------------------------------------------------------------------------

export const BUSINESS_PACK_IDS = [
  "restaurant",
  "bakery",
  "snacks",
  "flowers",
  "pan_tea",
  "grocery",
  "home_kitchen",
  "other",
] as const;

export type BusinessPackId = (typeof BUSINESS_PACK_IDS)[number];

export const PLAN_TIERS = ["free", "starter", "growth"] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

export const MARKETING_CHANNELS = [
  "whatsapp_status",
  "whatsapp_broadcast",
  "instagram",
  "facebook",
  "google_business",
  "public_shop",
  "walkin_qr",
] as const;
export type MarketingChannel = (typeof MARKETING_CHANNELS)[number];

export const CONTENT_TYPES = [
  "caption",
  "poster",
  "status",
  "broadcast",
  "reply",
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const CONTENT_STATUSES = ["draft", "approved", "shared"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const CONTENT_SOURCES = ["command", "snap", "autopilot"] as const;
export type ContentSource = (typeof CONTENT_SOURCES)[number];

export const CAMPAIGN_STATUSES = [
  "draft",
  "scheduled",
  "active",
  "completed",
  "paused",
] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const CALENDAR_ENTRY_STATUSES = [
  "planned",
  "ready",
  "shared",
  "skipped",
] as const;
export type CalendarEntryStatus = (typeof CALENDAR_ENTRY_STATUSES)[number];

export const SEGMENT_BASES = ["data", "ai_hypothesis"] as const;
export type SegmentBasis = (typeof SEGMENT_BASES)[number];

export const OFFER_TYPES = [
  "percent",
  "combo",
  "loyalty",
  "festival",
  "first_order",
  "referral",
] as const;
export type OfferType = (typeof OFFER_TYPES)[number];

export const OFFER_STATUSES = [
  "draft",
  "active",
  "paused",
  "expired",
] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const ORDER_CHANNELS = ["whatsapp", "call", "walkin"] as const;
export type OrderChannel = (typeof ORDER_CHANNELS)[number];

export const ORDER_STATUSES = [
  "new",
  "confirmed",
  "done",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const SUBSCRIPTION_SCHEDULES = ["daily", "weekly"] as const;
export type SubscriptionSchedule = (typeof SUBSCRIPTION_SCHEDULES)[number];

export const SUBSCRIPTION_STATUSES = [
  "active",
  "paused",
  "cancelled",
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const SALE_SOURCES = ["manual", "ledger_scan", "order"] as const;
export type SaleSource = (typeof SALE_SOURCES)[number];

export const CONSENT_SOURCES = [
  "whatsapp_optin",
  "in_store_qr",
  "order_checkout",
  "manual_recorded",
] as const;
export type ConsentSource = (typeof CONSENT_SOURCES)[number];

export const BUSINESS_MODULES = [
  "daily_specials",
  "pre_orders",
  "subscriptions",
  "loyalty_stamps",
  "combo_deals",
  "whatsapp_reorder",
  "bulk_party_orders",
  "festival_hampers",
  "fresh_batch_alerts",
  "quick_catalog",
] as const;
export type BusinessModuleKey = (typeof BUSINESS_MODULES)[number];

export const AGENT_RUN_STATUSES = [
  "completed",
  "needs_confirmation",
  "failed",
] as const;
export type AgentRunStatus = (typeof AGENT_RUN_STATUSES)[number];

// ---------------------------------------------------------------------------
// Business Pack Configuration Types
// ---------------------------------------------------------------------------

export interface PackLabels {
  displayName: string;
  tagline: string;
  itemSingular: string;
  itemPlural: string;
  catalogTitle: string;
  orderActionLabel: string;
  customerSingular: string;
  dailySpecialLabel: string;
  soldOutLabel: string;
}

export interface PackSampleProduct {
  name: string;
  category: string;
  price: number;
  costPrice: number;
  description: string;
  iconKey: string;
  isBestSeller: boolean;
}

export interface PackSuggestedOffer {
  type: OfferType;
  titleTemplate: string;
  description: string;
  recommendedDiscountPercent?: number;
}

export interface PackPostingTime {
  slot: string;
  windowLabel: string;
  reason: string;
  channels: MarketingChannel[];
}

export interface PackFestivalHook {
  name: string;
  timingHint: string;
  promoAngle: string;
}

export interface PackToneDefaults {
  primary: string;
  alternatives: string[];
  sampleGreeting: string;
  writingGuidance: string;
}

export interface BusinessPack {
  id: BusinessPackId;
  requiresCustomGeneration: boolean;
  labels: PackLabels;
  defaultCategories: string[];
  defaultMinMarginPercent: number;
  sampleProducts: PackSampleProduct[];
  suggestedOfferTypes: PackSuggestedOffer[];
  bestPostingTimes: PackPostingTime[];
  relevantFestivals: PackFestivalHook[];
  exampleVoiceCommands: string[];
  defaultChannels: MarketingChannel[];
  toneDefaults: PackToneDefaults;
  emphasisedModules: BusinessModuleKey[];
}

/**
 * Generated & owner-confirmed pack configuration stored on businesses/{bid}
 * when packId === "other".
 */
export interface CustomBusinessPackDraft {
  businessTypeName: string;
  sourceDescription: string;
  labels: PackLabels;
  defaultCategories: string[];
  defaultMinMarginPercent: number;
  sampleProducts: PackSampleProduct[];
  suggestedOfferTypes: PackSuggestedOffer[];
  bestPostingTimes: PackPostingTime[];
  relevantFestivals: PackFestivalHook[];
  exampleVoiceCommands: string[];
  defaultChannels: MarketingChannel[];
  toneDefaults: PackToneDefaults;
  emphasisedModules: BusinessModuleKey[];
  confirmedByOwner: boolean;
  generatedByAI: boolean;
  generatedAt: string;
}

// ---------------------------------------------------------------------------
// Top-Level Firestore Collections
// ---------------------------------------------------------------------------

export interface UserDoc {
  id: string; // matches Firebase Auth uid
  displayName: string;
  phone?: string;
  language: string;
  onboardingDone: boolean;
  plan: PlanTier;
  simpleMode: boolean;
  textScale: number;
  createdAt: string;
  updatedAt: string;
}

export interface DayHours {
  open: string; // HH:mm
  close: string; // HH:mm
  closed?: boolean;
}

export type WeeklyHours = Partial<
  Record<
    "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun",
    DayHours
  >
>;

export interface BusinessBrand {
  primaryColor: string;
  logoUrl?: string;
  preferredPhrases: string[];
  bannedWords: string[];
}

export interface BusinessPublicFields {
  showHours: boolean;
  showWhatsapp: boolean;
  showArea: boolean;
  showCity: boolean;
  showSpecialToday: boolean;
  showPrices: boolean;
  showLogo: boolean;
  showDescription: boolean;
}

export interface BusinessDoc extends OwnedDocument {
  packId: BusinessPackId;
  name: string;
  type: string;
  city: string;
  area: string;
  description: string;
  tone: string;
  language: string;
  channels: MarketingChannel[];
  goal: string;
  monthlyBudget: number;
  minMarginPercent: number;
  hours: WeeklyHours;
  isOpen: boolean;
  specialToday: string;
  slug: string;
  brand: BusinessBrand;
  whatsappNumber?: string;
  publicFields: BusinessPublicFields;
  customPack?: CustomBusinessPackDraft;
}

export interface PublicShopProduct {
  id: string;
  name: string;
  category: string;
  price?: number;
  description: string;
  imageUrl?: string;
  iconKey: string;
  isBestSeller: boolean;
  soldOut: boolean;
}

/**
 * Server-written sanitised snapshot in `publicShops/{slug}`.
 * Contains ZERO private fields (no ownerId, costPrice, margins, budgets,
 * bannedWords, customer lists, or internal analytics).
 */
export interface PublicShopSnapshot {
  slug: string;
  name: string;
  type: string;
  packId: BusinessPackId;
  area?: string;
  city?: string;
  description?: string;
  hours?: WeeklyHours;
  isOpen: boolean;
  specialToday?: string;
  whatsappNumber?: string;
  upiId?: string;
  customUpiQrUrl?: string;
  logoUrl?: string;
  primaryColor?: string;
  products: PublicShopProduct[];
  updatedAt: string;
}

export interface UsageDoc {
  id: string; // `${uid}_${yyyymm}`
  ownerId: string;
  monthKey: string; // YYYYMM
  textCalls: number;
  posterGenerations: number;
  visionExtractions: number;
  voiceCommands: number;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Business Subcollections: businesses/{bid}/*
// ---------------------------------------------------------------------------

export interface ProductDoc extends OwnedDocument {
  name: string;
  category: string;
  price: number;
  costPrice?: number;
  description: string;
  imageUrl?: string;
  iconKey: string;
  isBestSeller: boolean;
  soldOut: boolean;
  active: boolean;
}

export interface ContentVariant {
  text: string;
  tone: string;
}

export interface ContentItemDoc extends OwnedDocument {
  productId?: string;
  platform: MarketingChannel;
  type: ContentType;
  variants: ContentVariant[];
  hashtags: string[];
  imageUrl?: string;
  altText?: string;
  status: ContentStatus;
  scheduledFor?: string;
  source: ContentSource;
  editedFromAI: boolean;
  warnings: ApiWarning[];
}

export interface CampaignCalendarEntry {
  date: string; // YYYY-MM-DD
  contentId?: string;
  channel: MarketingChannel;
  status: CalendarEntryStatus;
  title?: string;
}

export interface CampaignDoc extends OwnedDocument {
  name: string;
  objective: string;
  productIds: string[];
  segmentIds: string[];
  channels: MarketingChannel[];
  budget: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: CampaignStatus;
  calendar: CampaignCalendarEntry[];
  aiGenerated: boolean;
}

export interface SegmentDoc extends OwnedDocument {
  name: string;
  description: string;
  basis: SegmentBasis;
  size?: number;
  bestChannel: MarketingChannel;
  bestTime: string;
  messageAngle: string;
  relevant: boolean;
}

export interface OfferDoc extends OwnedDocument {
  productId: string;
  segmentId?: string;
  type: OfferType;
  title?: string;
  discountValue: number;
  discountedPrice: number;
  marginAfterDiscount: number | null;
  marginWarning?: string;
  validFrom: string;
  validTo: string;
  status: OfferStatus;
}

export interface CustomerConsent {
  given: boolean;
  givenAt?: string;
  source: ConsentSource;
}

export interface CustomerDoc extends OwnedDocument {
  name: string;
  nickname?: string;
  whatsapp?: string;
  consent: CustomerConsent;
  tags: string[];
  firstSeen: string;
  lastSeen: string;
  totalOrders: number;
  totalSpend: number;
}

export interface OrderLineItem {
  productId?: string;
  name: string;
  qty: number;
  price: number;
}

export interface OrderDoc extends OwnedDocument {
  customerId?: string;
  customerName?: string;
  items: OrderLineItem[];
  total: number;
  channel: OrderChannel;
  status: OrderStatus;
  note?: string;
  date: string; // ISO timestamp or YYYY-MM-DD
}

export interface LoyaltyDoc extends OwnedDocument {
  customerId: string;
  stamps: number;
  target: number;
  reward: string;
  redeemedCount: number;
}

export interface SubscriptionDoc extends OwnedDocument {
  customerId: string;
  items: OrderLineItem[];
  schedule: SubscriptionSchedule;
  days: string[]; // e.g. ["mon", "tue", "wed", "thu", "fri"]
  cutoffTime: string; // HH:mm
  status: SubscriptionStatus;
  area: string;
}

export interface SaleDoc extends OwnedDocument {
  date: string; // YYYY-MM-DD
  productName: string;
  productId?: string;
  quantity: number;
  amount: number;
  channel: OrderChannel | MarketingChannel;
  source: SaleSource;
}

export interface CampaignResultDoc extends OwnedDocument {
  campaignId: string;
  date: string; // YYYY-MM-DD
  impressions?: number;
  clicks?: number;
  enquiries: number;
  orders: number;
  revenue: number;
  spend: number;
  notes?: string;
}

export interface InsightDoc extends OwnedDocument {
  period: string; // e.g. "2026-W49" or "2026-12"
  kind: "sales_trend" | "best_seller" | "quiet_day" | "margin_alert" | "channel_tip";
  title: string;
  summary: string;
  metrics: Record<string, number>;
  actionableTip: string;
  dataBacked: boolean;
}

export interface LocalEventDoc extends OwnedDocument {
  name: string;
  date: string; // YYYY-MM-DD
  city: string;
  category: "festival" | "local_event" | "weather" | "seasonal";
  relevanceScore: number; // 0-100
  suggestedAngle: string;
  sourceUrl?: string;
}

export interface AgentRunStep {
  tool: string;
  status: "ok" | "skipped" | "error";
  summary: string;
}

export interface AgentRunDoc extends OwnedDocument {
  businessId: string;
  command: string;
  intent: string;
  status: AgentRunStatus;
  model: string;
  steps: AgentRunStep[];
  warnings: ApiWarning[];
  durationMs: number;
}
