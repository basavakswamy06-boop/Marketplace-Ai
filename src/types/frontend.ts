export type ScreenRoute =
  | "language"
  | "business-type"
  | "onboarding"
  | "home"
  | "templates"
  | "brand-studio"
  | "automations"
  | "billing"
  | "magic-command"
  | "simple-mode"
  | "snap-camera"
  | "ai-processing"
  | "snap-result"
  | "campaign-planner"
  | "customers"
  | "offers"
  | "insights"
  | "my-shop"
  | "public-shop"
  | "orders"
  | "promote"
  | "restaurant-promo"
  | "products"
  | "settings";

export type LanguageCode =
  | "English"
  | "Hindi"
  | "Kannada"
  | "Tamil"
  | "Telugu"
  | "Marathi"
  | "Bengali";

export type ShopQuickStatus = "open" | "sold-out" | "special";

export interface ShopProfile {
  ownerName: string;
  shopName: string;
  businessType: string;
  location: string;
  whatYouSell: string;
  timings: string;
  phone: string;
  slug: string;
  avatarUrl: string;
  loyaltyRule: string;
  specialText: string;
  upiId?: string;
  customUpiQrUrl?: string;
  targetAudience?: string;
  businessGoal?: string;
}

export interface ProductItem {
  id: string;
  name: string;
  description: string;
  price: number;
  costPrice: number;
  imageUrl?: string;
  emoji: string;
  inStock: boolean;
  enquiries: number;
}

export interface CaptionTicket {
  tone: string;
  text: string;
}

export interface ActivePostDraft {
  id: string;
  productName: string;
  priceInr: number;
  imageUrl?: string;
  emoji?: string;
  posterHeadline: string;
  posterTagline: string;
  channel: "WhatsApp" | "Instagram";
  captions: CaptionTicket[];
}

export interface CampaignPost {
  id: string;
  dayLabel: string;
  channel: "WhatsApp" | "Instagram";
  title: string;
  imageUrl?: string;
  emoji?: string;
  bgClass: string;
  caption?: string;
  targetAudience?: string;
  productName?: string;
  bestTime?: string;
  goal?: string;
}

export interface CampaignResultSummary {
  id: string;
  campaignTitle: string;
  channel: "WhatsApp" | "Instagram";
  targetAudience: string;
  impressions: number;
  enquiries: number;
  orders: number;
  revenueInr: number;
  spendInr: number;
  recordedAt: string;
}

export interface CustomerSegmentInsight {
  id: string;
  name: string;
  basis: "data" | "ai_hypothesis";
  size: number;
  bestChannel: "WhatsApp" | "Instagram";
  bestTime: string;
  description: string;
  recommendedOffer: string;
  messageAngle: string;
  estimatedRevenueInr: number;
}

export interface OfferRecommendation {
  id: string;
  title: string;
  targetSegment: string;
  discountLabel: string;
  originalPrice: number;
  offerPrice: number;
  costPrice: number;
  profitPerUnit: number;
  rationale: string;
  shareCaption: string;
}

export interface CustomerContact {
  id: string;
  name: string;
  tag: "Regular" | "Nearby" | "VIP";
  whatsappOk: boolean;
  phone: string;
}

export interface OfferTag {
  id: string;
  title: string;
  subtitle: string;
  originalPrice: number;
  offerPrice: number;
  costPrice: number;
  isSafe: boolean;
  lossPerUnit?: number;
  shareCaption: string;
}

export interface OrderItem {
  id: string;
  customerName: string;
  customerPhone?: string;
  summary: string;
  totalInr: number;
  status: "New" | "Confirmed" | "Done";
  paymentMethod?: "UPI" | "Pay at Shop" | "WhatsApp";
  source?: "owner" | "qr_storefront";
  timeNote?: string;
}

export interface ActionTask {
  id: string;
  text: string;
  done: boolean;
}

export interface WeekDot {
  day: string;
  status: "done" | "today" | "planned" | "empty";
  count?: number;
}

export type PlanTier = "free" | "starter" | "growth";

export type BillingCycle = "monthly" | "annual";

export interface UsageCounters {
  aiCallsUsed: number;
  exportsUsed: number;
}

export interface N8nAgentConfig {
  id: string;
  name: string;
  goal: string;
  audience: "All Consented" | "Regulars" | "VIP" | "Nearby";
  cadence: "Daily" | "Weekdays" | "Weekends" | "Mon-Wed-Fri";
  scheduleTime: string;
  webhookUrl: string;
  webhookSecret?: string;
  active: boolean;
  lastRunAt?: string;
  lastStatus?: string;
}

export interface N8nAgentRunLog {
  id: string;
  agentId: string;
  agentName: string;
  timestamp: string;
  mode: "live_webhook" | "dry_run";
  recipientCount: number;
  generatedMessage: string;
  deliveryStatus: string;
}

export interface FeedPostItem {
  id: string;
  channel: "Instagram" | "WhatsApp";
  format: "post" | "reel" | "whatsapp";
  productName: string;
  priceInr: number;
  headline: string;
  caption: string;
  hashtags?: string;
  reelHook?: string;
  reelScenes?: string[];
  imageUrl?: string;
  emoji?: string;
  status: "draft" | "shared";
  createdAtLabel: string;
}
