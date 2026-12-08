import type {
  CampaignPost,
  CampaignResultSummary,
  CustomerContact,
  CustomerSegmentInsight,
  OfferRecommendation,
  OfferTag,
  OrderItem,
  ProductItem,
  ShopProfile,
} from "../types";

export interface CampaignGenerationInput {
  shop: ShopProfile;
  product: ProductItem;
  targetAudience: string;
  goal: string;
  channelFocus: "Omnichannel" | "WhatsApp" | "Instagram";
  days?: number;
}

export interface CampaignImprovementSuggestion {
  id: string;
  priority: "High Impact" | "Quick Win" | "Audience Fit" | "Margin Safe";
  title: string;
  rationale: string;
  actionLabel: string;
  targetRoute: "campaign-planner" | "offers" | "customers" | "brand-studio" | "insights";
}

export interface CampaignResultsOverview {
  totalImpressions: number;
  totalEnquiries: number;
  totalOrders: number;
  totalRevenueInr: number;
  totalSpendInr: number;
  ctrPct: number;
  conversionRatePct: number;
  roas: number | null;
  netProfitContributionInr: number;
}

export interface CompetitorRow {
  capability: string;
  marketMate: string;
  marketingAgency: string;
  genericDesignTools: string;
  deliveryAggregators: string;
}

export const COMPETITOR_COMPARISON: readonly CompetitorRow[] = [
  {
    capability: "Monthly Cost for Small Business",
    marketMate: "₹0 – ₹799/mo",
    marketingAgency: "₹15,000 – ₹35,000/mo",
    genericDesignTools: "₹500 – ₹1,800/mo (no strategy)",
    deliveryAggregators: "18% – 30% per-order commission",
  },
  {
    capability: "AI Captions, Reels & Posters in 7 Indian Languages",
    marketMate: "Built-in (1 tap / voice)",
    marketingAgency: "Manual turnaround (days)",
    genericDesignTools: "Templates only; manual copywriting",
    deliveryAggregators: "Not supported",
  },
  {
    capability: "Profit Margin Protection (Margin Guard)",
    marketMate: "Automatic cost vs discount guard",
    marketingAgency: "Rarely checked per SKU",
    genericDesignTools: "None",
    deliveryAggregators: "Pushes deep discounting",
  },
  {
    capability: "Customer Segmentation & Direct WhatsApp Ownership",
    marketMate: "VIP, Repeat, Quiet & Nearby groups + Consent",
    marketingAgency: "Extra CRM retainer",
    genericDesignTools: "None",
    deliveryAggregators: "Platform owns customer data",
  },
  {
    capability: "Direct Zero-Commission Storefront & UPI QR",
    marketMate: "Included free (instant UPI pay)",
    marketingAgency: "Custom website fee",
    genericDesignTools: "None",
    deliveryAggregators: "High commission + gated customer reach",
  },
] as const;

export const TARGET_CUSTOMER_SEGMENTS_B2B = [
  {
    title: "Local Cafés, Bakeries & Restaurants",
    need: "Daily meal-time specials, combo deals, table QR menus, and Google review growth.",
  },
  {
    title: "Kirana, Grocery & Retail Shops",
    need: "Festival offers, weekly WhatsApp catalog broadcasts, and repeat neighbourhood orders.",
  },
  {
    title: "Home Kitchens, Florists & Boutiques",
    need: "Low-cost professional product visuals, pre-order campaigns, and zero-commission UPI payments.",
  },
] as const;

export const SMB_BENEFITS: readonly string[] = [
  "Saves ₹15,000+/month in agency retainers with instant AI captions, posters, and campaign plans.",
  "Protects shop profitability with Margin Guard so discounts never lose money per unit.",
  "Builds direct repeat customers via customer segmentation, loyalty stamps, and WhatsApp consent lists.",
  "Works in 7+ Indian languages with voice onboarding for non-technical shop owners.",
];

export const EXPANSION_ROADMAP: readonly string[] = [
  "Pack-Driven Vertical Expansion: Add new BusinessPack configs (Salons, Pharmacies, Clinics, Coaching Centers, Electronics) with zero core rewrites.",
  "Hyperlocal & Multi-Language Reach: Expand voice-first onboarding across 15+ regional languages and local festival calendars.",
  "Channel & Ecosystem Integrations: Plug into WhatsApp Business Cloud API, Razorpay/UPI reconciliation, ONDC storefronts, and n8n automations.",
  "Multi-Branch & Franchise Rollout: White-label Growth tier and B2B partnerships with POS providers and merchant associations.",
];

const CARD_PALETTES = [
  "bg-peach text-on-peach",
  "bg-sky text-on-sky",
  "bg-light-surface text-light-on-surface",
  "bg-leaf-soft text-on-leaf-soft",
] as const;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Generates a structured multi-day campaign tailored to a specific product, target audience,
 * business goal, and channel mix. Works deterministically offline and accepts AI overrides.
 */
export function buildTailoredCampaignPlan(
  input: CampaignGenerationInput
): Array<Omit<CampaignPost, "id">> {
  const { shop, product, targetAudience, goal, channelFocus } = input;
  const daysCount = Math.max(3, Math.min(6, input.days ?? 4));
  const shopName = shop.shopName || "our shop";
  const location = shop.location ? ` in ${shop.location}` : "";
  const safePrice = Math.max(10, Math.round(product.price || 150));
  const bundlePrice = Math.max(product.costPrice + 25, Math.round(safePrice * 1.8));
  const singleSave = Math.max(10, Math.round(safePrice * 0.1));
  const safeDealPrice = Math.max(product.costPrice + 15, safePrice - singleSave);

  const slots: Array<{
    dayLabel: string;
    channel: "WhatsApp" | "Instagram";
    bestTime: string;
    title: string;
    caption: string;
  }> = [
    {
      dayLabel: "Day 1 • Launch Hook",
      channel: channelFocus === "Instagram" ? "Instagram" : "WhatsApp",
      bestTime: "10:30 AM",
      title: `${product.name} Spotlight for ${targetAudience}`,
      caption: `${targetAudience}: fresh ${product.name} is ready at ${shopName}${location} for ₹${safePrice}! Goal: ${goal}. Reply or scan our shop QR to reserve yours today.`,
    },
    {
      dayLabel: "Day 2 • Behind the Scenes Reel",
      channel: channelFocus === "WhatsApp" ? "WhatsApp" : "Instagram",
      bestTime: "5:30 PM",
      title: `Reel: How we make ${product.name}`,
      caption: `Why ${targetAudience} love our ${product.name} at ${shopName}: handcrafted quality at ₹${safePrice}. Tap link in bio or WhatsApp us to order fresh!`,
    },
    {
      dayLabel: "Day 3 • Margin-Safe Value Offer",
      channel: channelFocus === "Instagram" ? "Instagram" : "WhatsApp",
      bestTime: "12:00 PM",
      title: `${product.name} Safe Combo Deal`,
      caption: `Special for ${targetAudience}! Grab 2x ${product.name} for ₹${bundlePrice} or try one at ₹${safeDealPrice} at ${shopName}. Limited daily batch — reply to lock your order!`,
    },
    {
      dayLabel: "Day 4 • Social Proof & Urgency",
      channel: channelFocus === "WhatsApp" ? "WhatsApp" : "Instagram",
      bestTime: "6:30 PM",
      title: `Last-Call Weekend Reminder: ${product.name}`,
      caption: `Running low on today's batch of ${product.name} (₹${safePrice})! Join happy ${targetAudience.toLowerCase()} customers at ${shopName}${location}. Order via UPI QR for zero wait.`,
    },
    {
      dayLabel: "Day 5 • Loyalty Follow-Up",
      channel: "WhatsApp",
      bestTime: "11:00 AM",
      title: `Thank-You Perk for ${targetAudience}`,
      caption: `Loved ${product.name} (₹${safePrice})? Collect a loyalty stamp on your next visit to ${shopName} (${shop.loyaltyRule || "Buy 5, get 1 free"}).`,
    },
    {
      dayLabel: "Day 6 • Referral Push",
      channel: channelFocus === "WhatsApp" ? "WhatsApp" : "Instagram",
      bestTime: "4:30 PM",
      title: `Bring a Friend for ${product.name}`,
      caption: `Share ${shopName}'s ${product.name} (₹${safePrice}) with a neighbour — both get priority fresh-batch pickup this weekend!`,
    },
  ];

  return slots.slice(0, daysCount).map((slot, idx) => ({
    dayLabel: `${slot.dayLabel} (${slot.bestTime})`,
    channel: slot.channel,
    title: slot.title,
    imageUrl: product.imageUrl,
    emoji: product.emoji || "📣",
    bgClass: CARD_PALETTES[idx % CARD_PALETTES.length],
    caption: slot.caption,
    targetAudience,
    productName: product.name,
    bestTime: slot.bestTime,
    goal,
  }));
}

/**
 * Derives actionable customer segments from CRM contacts, orders, and business profile
 * so owners have a real Customer Segmentation Dashboard even with lean early data.
 */
export function deriveCustomerGroupInsights(input: {
  shop: ShopProfile;
  customers: CustomerContact[];
  orders: OrderItem[];
  products: ProductItem[];
}): CustomerSegmentInsight[] {
  const { shop, customers, orders, products } = input;
  const topProduct = [...products].sort((a, b) => b.enquiries - a.enquiries)[0];
  const highMarginProduct = [...products].sort(
    (a, b) => (b.price - b.costPrice) - (a.price - a.costPrice)
  )[0];

  const vipContacts = customers.filter((c) => c.tag === "VIP");
  const regularContacts = customers.filter((c) => c.tag === "Regular");
  const nearbyContacts = customers.filter((c) => c.tag === "Nearby");
  const whatsappReady = customers.filter((c) => c.whatsappOk);

  const avgOrder =
    orders.length > 0
      ? Math.round(orders.reduce((sum, o) => sum + (Number(o.totalInr) || 0), 0) / orders.length)
      : Math.max(150, topProduct?.price || 180);

  const segments: CustomerSegmentInsight[] = [
    {
      id: "seg-regulars",
      name: "Repeat Regulars",
      basis: regularContacts.length > 0 ? "data" : "ai_hypothesis",
      size: regularContacts.length,
      bestChannel: "WhatsApp",
      bestTime: "10:00 AM – 11:30 AM",
      description: `Habitual ${shop.businessType} shoppers who buy weekly and respond well to fresh-batch alerts.`,
      recommendedOffer: shop.loyaltyRule || "Buy 5, get 1 free loyalty stamp",
      messageAngle: `Early-bird access to ${topProduct?.name || shop.whatYouSell || "today's fresh batch"} before peak hours.`,
      estimatedRevenueInr: Math.max(1, regularContacts.length) * avgOrder * 3,
    },
    {
      id: "seg-nearby",
      name: "Nearby Walk-In Neighbours",
      basis: nearbyContacts.length > 0 ? "data" : "ai_hypothesis",
      size: Math.max(nearbyContacts.length, 1),
      bestChannel: "Instagram",
      bestTime: "4:30 PM – 6:30 PM",
      description: `Local residents & office-goers near ${shop.location || "your shop"} discovering your storefront via Reels & QR.`,
      recommendedOffer: `₹30 welcome discount on first order above ₹${Math.max(199, avgOrder)}`,
      messageAngle: `Highlight quick pickup/UPI QR convenience and your signature ${topProduct?.name || "bestseller"}.`,
      estimatedRevenueInr: Math.max(2, nearbyContacts.length + 2) * avgOrder * 2,
    },
    {
      id: "seg-vip",
      name: "High-Value VIP & Family Buyers",
      basis: vipContacts.length > 0 ? "data" : "ai_hypothesis",
      size: vipContacts.length,
      bestChannel: "WhatsApp",
      bestTime: "6:00 PM – 8:00 PM",
      description: "Top spenders who buy multi-item boxes, party packs, and weekend family bundles.",
      recommendedOffer: highMarginProduct
        ? `Curated ${highMarginProduct.name} Family Bundle (10% off)`
        : "VIP Priority Pre-Order & Free Add-On",
      messageAngle: "Offer curated bundles and priority festive pre-order booking with zero delivery commission.",
      estimatedRevenueInr: Math.max(1, vipContacts.length || 1) * avgOrder * 4,
    },
    {
      id: "seg-whatsapp-opted",
      name: "WhatsApp Broadcast Ready",
      basis: whatsappReady.length > 0 ? "data" : "ai_hypothesis",
      size: whatsappReady.length,
      bestChannel: "WhatsApp",
      bestTime: "11:00 AM – 1:00 PM",
      description: "Contacts who explicitly opted in to receive status updates, daily specials, and combo drops.",
      recommendedOffer: "Flash 4-Hour Same-Day Pickup Special",
      messageAngle: "Short 2-line personal message with direct price in ₹ and reply-to-reserve CTA.",
      estimatedRevenueInr: Math.max(1, whatsappReady.length) * avgOrder * 2,
    },
  ];

  return segments;
}

/**
 * Recommends profit-verified promotional offers & discounts tailored to the catalog
 * and target segments. Every suggestion guarantees positive profit per unit.
 */
export function recommendSafePromotionalOffers(input: {
  shop: ShopProfile;
  products: ProductItem[];
  minMarginPct?: number;
}): OfferRecommendation[] {
  const { shop, products } = input;
  const minMarginPct = input.minMarginPct ?? 18;
  const activeProducts = products.filter((p) => p.inStock && p.price > p.costPrice);
  const pool = activeProducts.length > 0 ? activeProducts : products;
  if (pool.length === 0) return [];

  const byMargin = [...pool].sort(
    (a, b) => (b.price - b.costPrice) / Math.max(b.price, 1) - (a.price - a.costPrice) / Math.max(a.price, 1)
  );
  const byDemand = [...pool].sort((a, b) => b.enquiries - a.enquiries);

  const recs: OfferRecommendation[] = [];

  // 1. High-margin combo / pair deal
  const topMarginItem = byMargin[0];
  if (topMarginItem) {
    const orig = topMarginItem.price * 2;
    const cost = topMarginItem.costPrice * 2;
    const minSafe = Math.ceil(cost / Math.max(0.2, 1 - minMarginPct / 100));
    const candidate = Math.max(minSafe, Math.round(orig * 0.88));
    if (candidate < orig && candidate > cost) {
      const discountPct = Math.max(5, Math.round(((orig - candidate) / orig) * 100));
      recs.push({
        id: `rec-combo-${topMarginItem.id}`,
        title: `2x ${topMarginItem.name} Combo`,
        targetSegment: "Nearby Walk-In Neighbours",
        discountLabel: `${discountPct}% Off Pair Deal`,
        originalPrice: orig,
        offerPrice: candidate,
        costPrice: cost,
        profitPerUnit: candidate - cost,
        rationale: `Boosts average order value while protecting ₹${candidate - cost} net profit per combo.`,
        shareCaption: `Bring a friend to ${shop.shopName}! Get 2x ${topMarginItem.name} for ₹${candidate} (regularly ₹${orig}). Reply here to reserve!`,
      });
    }
  }

  // 2. First-order / welcome offer on top demand item
  const demandItem = byDemand[0];
  if (demandItem) {
    const orig = demandItem.price;
    const cost = demandItem.costPrice;
    const minSafe = Math.ceil(cost / Math.max(0.2, 1 - minMarginPct / 100));
    const candidate = Math.max(minSafe, Math.round(orig * 0.9));
    if (candidate < orig && candidate > cost) {
      const discountPct = Math.max(5, Math.round(((orig - candidate) / orig) * 100));
      recs.push({
        id: `rec-welcome-${demandItem.id}`,
        title: `First-Visit ${demandItem.name} Treat`,
        targetSegment: "First-Time Shoppers",
        discountLabel: `${discountPct}% Welcome Offer`,
        originalPrice: orig,
        offerPrice: candidate,
        costPrice: cost,
        profitPerUnit: candidate - cost,
        rationale: `Uses your most-enquired item (${demandItem.enquiries} enquiries) to convert new walk-ins safely.`,
        shareCaption: `New to ${shop.shopName}? Try our signature ${demandItem.name} at ₹${candidate} (usually ₹${orig}) on your first visit!`,
      });
    }
  }

  // 3. Cross-sell bundle if 2+ items exist
  if (pool.length >= 2) {
    const primary = byDemand[0];
    const secondary = byMargin.find((p) => p.id !== primary.id) ?? pool[1];
    const orig = primary.price + secondary.price;
    const cost = primary.costPrice + secondary.costPrice;
    const minSafe = Math.ceil(cost / Math.max(0.2, 1 - minMarginPct / 100));
    const candidate = Math.max(minSafe, Math.round(orig * 0.87));
    if (candidate < orig && candidate > cost) {
      const discountPct = Math.max(5, Math.round(((orig - candidate) / orig) * 100));
      recs.push({
        id: `rec-bundle-${primary.id}-${secondary.id}`,
        title: `${primary.name} + ${secondary.name} Bundle`,
        targetSegment: "Repeat Regulars",
        discountLabel: `${discountPct}% Bundle Save`,
        originalPrice: orig,
        offerPrice: candidate,
        costPrice: cost,
        profitPerUnit: candidate - cost,
        rationale: `Pairs a crowd favourite with a high-margin add-on — earns ₹${candidate - cost} per bundle.`,
        shareCaption: `Today's smart combo at ${shop.shopName}: ${primary.name} + ${secondary.name} for ₹${candidate} (save ₹${orig - candidate})!`,
      });
    }
  }

  return recs;
}

/**
 * Aggregates logged campaign results into core marketing performance KPIs.
 */
export function summarizeCampaignResults(
  results: CampaignResultSummary[]
): CampaignResultsOverview {
  let totalImpressions = 0;
  let totalEnquiries = 0;
  let totalOrders = 0;
  let totalRevenueInr = 0;
  let totalSpendInr = 0;

  for (const r of results) {
    totalImpressions += Math.max(0, r.impressions);
    totalEnquiries += Math.max(0, r.enquiries);
    totalOrders += Math.max(0, r.orders);
    totalRevenueInr += Math.max(0, r.revenueInr);
    totalSpendInr += Math.max(0, r.spendInr);
  }

  const ctrPct =
    totalImpressions > 0 ? round1((totalEnquiries / totalImpressions) * 100) : 0;
  const conversionRatePct =
    totalEnquiries > 0 ? round1((totalOrders / totalEnquiries) * 100) : 0;
  const roas = totalSpendInr > 0 ? round1(totalRevenueInr / totalSpendInr) : null;

  return {
    totalImpressions,
    totalEnquiries,
    totalOrders,
    totalRevenueInr: Math.round(totalRevenueInr),
    totalSpendInr: Math.round(totalSpendInr),
    ctrPct,
    conversionRatePct,
    roas,
    netProfitContributionInr: Math.round(totalRevenueInr - totalSpendInr),
  };
}

/**
 * Suggests concrete marketing improvements directly from campaign results.
 */
export function suggestCampaignImprovements(
  results: CampaignResultSummary[]
): CampaignImprovementSuggestion[] {
  if (results.length === 0) {
    return [
      {
        id: "imp-log-first",
        priority: "Quick Win",
        title: "Log your first campaign result to unlock optimization tips",
        rationale:
          "Record impressions, enquiries, and orders after sharing a post so MarketMate AI can pinpoint which channel and segment convert best.",
        actionLabel: "Log Campaign Result",
        targetRoute: "campaign-planner",
      },
    ];
  }

  const overview = summarizeCampaignResults(results);
  const suggestions: CampaignImprovementSuggestion[] = [];

  if (overview.ctrPct > 0 && overview.ctrPct < 4) {
    suggestions.push({
      id: "imp-low-ctr",
      priority: "High Impact",
      title: `Enquiry click rate is ${overview.ctrPct}% — strengthen your opening hook & poster`,
      rationale:
        "People are viewing your posts but not messaging. Add a clear ₹ price badge and a 1-line benefit in the first 5 words.",
      actionLabel: "Refresh Visuals",
      targetRoute: "brand-studio",
    });
  }

  if (overview.totalEnquiries >= 5 && overview.conversionRatePct < 25) {
    suggestions.push({
      id: "imp-low-conv",
      priority: "High Impact",
      title: `${overview.conversionRatePct}% enquiry-to-order conversion — reduce checkout friction`,
      rationale:
        "Customers are asking questions without completing orders. Include your Shop QR / UPI link and a time-bound pickup offer in replies.",
      actionLabel: "Create Safe Offer",
      targetRoute: "offers",
    });
  }

  if (overview.roas !== null && overview.roas < 2.5) {
    suggestions.push({
      id: "imp-low-roas",
      priority: "Margin Safe",
      title: `Ad ROAS is ${overview.roas}x — shift focus to zero-cost WhatsApp Regulars`,
      rationale:
        "Paid reach is costing too much per order. Retarget your opted-in WhatsApp Regulars first before spending on cold ads.",
      actionLabel: "Message Regulars",
      targetRoute: "customers",
    });
  }

  // Identify winning channel
  const channelRevenue = new Map<string, { revenue: number; orders: number }>();
  for (const r of results) {
    const prev = channelRevenue.get(r.channel) ?? { revenue: 0, orders: 0 };
    channelRevenue.set(r.channel, {
      revenue: prev.revenue + r.revenueInr,
      orders: prev.orders + r.orders,
    });
  }
  const bestChannel = [...channelRevenue.entries()].sort(
    (a, b) => b[1].revenue - a[1].revenue
  )[0];

  if (bestChannel) {
    suggestions.push({
      id: "imp-scale-winner",
      priority: "Audience Fit",
      title: `Double down on ${bestChannel[0]} (₹${bestChannel[1].revenue.toLocaleString("en-IN")} across ${bestChannel[1].orders} orders)`,
      rationale: `${bestChannel[0]} is your highest-converting channel right now. Schedule 2 extra posts next week targeting your top segment.`,
      actionLabel: "Plan Next Week",
      targetRoute: "campaign-planner",
    });
  }

  if (suggestions.length === 0) {
    suggestions.push({
      id: "imp-healthy-scale",
      priority: "Quick Win",
      title: `Strong ${overview.conversionRatePct}% conversion — test a high-margin weekend bundle`,
      rationale:
        "Your current campaigns are converting steadily. Pair your top seller with a high-margin add-on to grow average order value.",
      actionLabel: "Build Combo Offer",
      targetRoute: "offers",
    });
  }

  return suggestions;
}
