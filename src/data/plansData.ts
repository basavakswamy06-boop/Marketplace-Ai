import type { PlanTier } from "../types";

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  badge?: string;
  tagline: string;
  monthlyPriceInr: number;
  annualPriceInr: number;
  aiCallsPerMonth: number;
  exportsPerMonth: number;
  maxProducts: number | null;
  watermarkFree: boolean;
  whiteLabelShop: boolean;
  aiRasterImages: boolean;
  weeklyAutopilot: boolean;
  n8nAutomation: boolean;
  highlightClass: string;
  features: string[];
}

export const SUBSCRIPTION_PLANS: readonly PlanDefinition[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Start posting your shop online at ₹0",
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    aiCallsPerMonth: 60,
    exportsPerMonth: 15,
    maxProducts: 5,
    watermarkFree: false,
    whiteLabelShop: false,
    aiRasterImages: false,
    weeklyAutopilot: false,
    n8nAutomation: false,
    highlightClass: "bg-light-surface text-light-on-background",
    features: [
      "Up to 5 products in catalog",
      "60 AI text & photo generations / month",
      "15 PNG poster & logo exports / month",
      "Instagram Post, Reel & WhatsApp templates",
      "Public shop link & QR (with MarketMate badge)",
    ],
  },
  {
    id: "starter",
    name: "Starter",
    badge: "Most Popular",
    tagline: "Watermark-free branding for daily shop growth",
    monthlyPriceInr: 299,
    annualPriceInr: 2990,
    aiCallsPerMonth: 300,
    exportsPerMonth: 80,
    maxProducts: 50,
    watermarkFree: true,
    whiteLabelShop: false,
    aiRasterImages: false,
    weeklyAutopilot: true,
    n8nAutomation: false,
    highlightClass: "bg-peach text-on-peach",
    features: [
      "Up to 50 products in catalog",
      "300 AI generations / month across 7 languages",
      "80 watermark-free HD PNG exports / month",
      "Full AI Logo & Brand Kit Studio (SVG + PNG)",
      "Instagram Reel scripts + Weekly Campaign Planner",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    badge: "Best ROI",
    tagline: "White-label storefront & high-volume AI autopilot",
    monthlyPriceInr: 799,
    annualPriceInr: 7990,
    aiCallsPerMonth: 1500,
    exportsPerMonth: 300,
    maxProducts: null,
    watermarkFree: true,
    whiteLabelShop: true,
    aiRasterImages: true,
    weeklyAutopilot: true,
    n8nAutomation: true,
    highlightClass: "bg-marigold text-on-marigold",
    features: [
      "Unlimited products & offers",
      "1,500 AI generations / month + priority speed",
      "300 HD & AI Raster Photo exports / month",
      "n8n WhatsApp AI Agent Plugin (auto-scheduled)",
      "White-label Public Shop (no MarketMate badge)",
      "Safe-Profit Margin Guard + Revenue & ROI Insights",
    ],
  },
] as const;

export function getPlanDefinition(planId: PlanTier): PlanDefinition {
  return SUBSCRIPTION_PLANS.find((p) => p.id === planId) ?? SUBSCRIPTION_PLANS[0];
}

export interface BusinessAddOn {
  id: string;
  title: string;
  priceLabel: string;
  description: string;
  revenueAngle: string;
}

export const MONETIZATION_ADDONS: readonly BusinessAddOn[] = [
  {
    id: "addon-festival",
    title: "Festival Campaign Pack (Diwali / Eid / Pongal)",
    priceLabel: "₹99 one-time",
    description: "12 ready-made seasonal posters, Reel hooks, and WhatsApp offer cards.",
    revenueAngle: "Impulse seasonal purchase even for Free-tier shops",
  },
  {
    id: "addon-spotlight",
    title: "Local Discovery Spotlight",
    priceLabel: "₹199 / week",
    description: "Featured placement in neighborhood discovery & public shop directory.",
    revenueAngle: "Recurring hyperlocal promotion revenue",
  },
  {
    id: "addon-concierge",
    title: "Custom Domain + WhatsApp Business Setup",
    priceLabel: "₹499 one-time",
    description: "Connect your own .in / .com shop domain and automated WhatsApp catalog.",
    revenueAngle: "High-margin onboarding service",
  },
];
