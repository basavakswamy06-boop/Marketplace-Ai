import type {
  CampaignPost,
  CustomerContact,
  FeedPostItem,
  OfferTag,
  OrderItem,
  ProductItem,
  ScreenRoute,
  ShopProfile,
  WeekDot,
} from "../types";

export type ProductQuadrant = "Star" | "Hidden Gem" | "Volume Driver" | "Needs Attention";

export interface ProductAnalyticsRow {
  id: string;
  name: string;
  emoji: string;
  price: number;
  costPrice: number;
  unitProfit: number;
  marginPct: number;
  enquiries: number;
  estimatedProfitPotential: number;
  inStock: boolean;
  quadrant: ProductQuadrant;
}

export interface AnalyticsRecommendation {
  id: string;
  priority: "Margin Guard" | "High Impact" | "Quick Win" | "Audience";
  title: string;
  metricBadge: string;
  rationale: string;
  actionLabel: string;
  targetRoute: ScreenRoute;
  promoteProductName?: string;
}

export interface ShopAnalyticsSnapshot {
  shopName: string;
  businessType: string;
  totalEnquiries: number;
  totalOrders: number;
  completedOrders: number;
  confirmedOrders: number;
  newOrders: number;
  totalRevenueInr: number;
  completedRevenueInr: number;
  avgOrderValueInr: number;
  conversionRatePct: number;
  avgMarginPct: number;
  inStockCount: number;
  outOfStockCount: number;
  totalCustomers: number;
  whatsappOptedInCount: number;
  whatsappOptInRatePct: number;
  vipCount: number;
  regularCount: number;
  nearbyCount: number;
  unsafeOfferCount: number;
  unsafeOfferLossTotalInr: number;
  activeDaysCount: number;
  plannedPostsCount: number;
  channelCounts: {
    whatsapp: number;
    instagramPosts: number;
    instagramReels: number;
  };
  topProduct: ProductAnalyticsRow | null;
  hiddenGem: ProductAnalyticsRow | null;
  productRows: ProductAnalyticsRow[];
  healthScore: number;
  healthLabel: "Strong" | "Steady" | "Needs Tuning";
  recommendations: AnalyticsRecommendation[];
}

export interface ComputeAnalyticsInput {
  shop: ShopProfile;
  products: ProductItem[];
  orders: OrderItem[];
  customers: CustomerContact[];
  offers: OfferTag[];
  campaignPosts: CampaignPost[];
  feedPosts: FeedPostItem[];
  weekStrip: WeekDot[];
}

function roundPct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 100);
}

function classifyProduct(
  item: ProductItem,
  marginPct: number,
  medianEnquiries: number
): ProductQuadrant {
  if (!item.inStock || marginPct < 20) return "Needs Attention";
  if (item.enquiries >= medianEnquiries && marginPct >= 40) return "Star";
  if (item.enquiries < medianEnquiries && marginPct >= 40) return "Hidden Gem";
  return "Volume Driver";
}

/**
 * Computes reliable, division-safe business analytics and prioritized growth
 * recommendations directly from the shop's live catalog, orders, offers, and posts.
 */
export function computeShopAnalytics(input: ComputeAnalyticsInput): ShopAnalyticsSnapshot {
  const { shop, products, orders, customers, offers, campaignPosts, feedPosts, weekStrip } = input;

  const enquiryValues = products.map((p) => Math.max(0, p.enquiries)).sort((a, b) => a - b);
  const medianEnquiries =
    enquiryValues.length > 0
      ? enquiryValues[Math.floor(enquiryValues.length / 2)] || 1
      : 1;

  const productRows: ProductAnalyticsRow[] = products
    .map((p) => {
      const price = Math.max(0, Number(p.price) || 0);
      const costPrice = Math.max(0, Number(p.costPrice) || 0);
      const enquiries = Math.max(0, Number(p.enquiries) || 0);
      const unitProfit = price - costPrice;
      const marginPct = price > 0 ? Math.round((unitProfit / price) * 100) : 0;
      return {
        id: p.id,
        name: p.name,
        emoji: p.emoji || "✨",
        price,
        costPrice,
        unitProfit,
        marginPct,
        enquiries,
        estimatedProfitPotential: Math.max(0, unitProfit) * enquiries,
        inStock: p.inStock,
        quadrant: classifyProduct(p, marginPct, Math.max(1, medianEnquiries)),
      };
    })
    .sort((a, b) => b.enquiries - a.enquiries || b.marginPct - a.marginPct);

  const totalEnquiries = productRows.reduce((sum, r) => sum + r.enquiries, 0);
  const totalOrders = orders.length;
  const completedOrders = orders.filter((o) => o.status === "Done").length;
  const confirmedOrders = orders.filter((o) => o.status === "Confirmed").length;
  const newOrders = orders.filter((o) => o.status === "New").length;

  const totalRevenueInr = orders.reduce((sum, o) => sum + Math.max(0, Number(o.totalInr) || 0), 0);
  const completedRevenueInr = orders
    .filter((o) => o.status === "Done")
    .reduce((sum, o) => sum + Math.max(0, Number(o.totalInr) || 0), 0);
  const avgOrderValueInr = totalOrders > 0 ? Math.round(totalRevenueInr / totalOrders) : 0;
  const conversionRatePct = Math.min(100, roundPct(totalOrders, totalEnquiries));

  const avgMarginPct =
    productRows.length > 0
      ? Math.round(productRows.reduce((sum, r) => sum + r.marginPct, 0) / productRows.length)
      : 0;
  const inStockCount = productRows.filter((r) => r.inStock).length;
  const outOfStockCount = productRows.length - inStockCount;

  const totalCustomers = customers.length;
  const whatsappOptedInCount = customers.filter((c) => c.whatsappOk).length;
  const whatsappOptInRatePct = roundPct(whatsappOptedInCount, totalCustomers);
  const vipCount = customers.filter((c) => c.tag === "VIP").length;
  const regularCount = customers.filter((c) => c.tag === "Regular").length;
  const nearbyCount = customers.filter((c) => c.tag === "Nearby").length;

  const unsafeOffers = offers.filter((o) => !o.isSafe || o.offerPrice < o.costPrice);
  const unsafeOfferCount = unsafeOffers.length;
  const unsafeOfferLossTotalInr = unsafeOffers.reduce(
    (sum, o) => sum + Math.max(0, o.costPrice - o.offerPrice),
    0
  );

  const activeDaysCount = weekStrip.filter(
    (d) => d.status === "done" || d.status === "today"
  ).length;
  const plannedPostsCount = campaignPosts.length;

  const whatsappFeed = feedPosts.filter((p) => p.channel === "WhatsApp").length;
  const whatsappCampaign = campaignPosts.filter((p) => p.channel === "WhatsApp").length;
  const instaPosts =
    feedPosts.filter((p) => p.channel === "Instagram" && p.format !== "reel").length +
    campaignPosts.filter((p) => p.channel === "Instagram").length;
  const instaReels = feedPosts.filter((p) => p.format === "reel").length;

  const topProduct = productRows[0] ?? null;
  const hiddenGem =
    [...productRows]
      .filter((r) => r.inStock && r.quadrant === "Hidden Gem")
      .sort((a, b) => b.marginPct - a.marginPct)[0] ?? null;

  // Deterministic composite shop health score (0-100)
  const marginPoints = Math.min(30, Math.round(Math.max(0, avgMarginPct) * 0.5));
  const consistencyPoints = Math.min(25, Math.round((activeDaysCount / Math.max(1, weekStrip.length)) * 25));
  const audiencePoints = Math.min(20, Math.round((whatsappOptInRatePct / 100) * 20));
  const safetyPenalty = unsafeOfferCount > 0 ? Math.min(20, unsafeOfferCount * 10) : 0;
  const conversionPoints = Math.min(25, Math.round((conversionRatePct / 100) * 50) + (totalOrders > 0 ? 10 : 0));
  const healthScore = Math.max(
    15,
    Math.min(100, marginPoints + consistencyPoints + audiencePoints + conversionPoints - safetyPenalty)
  );
  const healthLabel: "Strong" | "Steady" | "Needs Tuning" =
    healthScore >= 75 ? "Strong" : healthScore >= 50 ? "Steady" : "Needs Tuning";

  const recommendations: AnalyticsRecommendation[] = [];

  if (unsafeOfferCount > 0) {
    const firstBad = unsafeOffers[0];
    const gap = Math.max(1, firstBad.costPrice - firstBad.offerPrice);
    recommendations.push({
      id: "rec-unsafe-offer",
      priority: "Margin Guard",
      title: `Fix loss-making offer: ${firstBad.title}`,
      metricBadge: `-₹${gap}/unit loss`,
      rationale: `Offer price ₹${firstBad.offerPrice} sits below your ₹${firstBad.costPrice} cost. Repricing protects your net margin immediately.`,
      actionLabel: "Fix in Offers & Margin",
      targetRoute: "offers",
    });
  }

  if (hiddenGem) {
    recommendations.push({
      id: "rec-hidden-gem",
      priority: "High Impact",
      title: `Promote high-margin "${hiddenGem.name}"`,
      metricBadge: `${hiddenGem.marginPct}% margin · ${hiddenGem.enquiries} enquiries`,
      rationale: `${hiddenGem.name} earns ₹${hiddenGem.unitProfit}/unit profit but has lower visibility than your top seller. One AI post can shift demand here.`,
      actionLabel: `Create Post for ${hiddenGem.name}`,
      targetRoute: "ai-processing",
      promoteProductName: hiddenGem.name,
    });
  }

  const outOfStockStar = productRows.find((r) => !r.inStock && r.enquiries > 0);
  if (outOfStockStar) {
    recommendations.push({
      id: "rec-restock",
      priority: "High Impact",
      title: `Restock "${outOfStockStar.name}" (${outOfStockStar.enquiries} enquiries)`,
      metricBadge: "Out of stock demand",
      rationale: "Customers already asked for this item. Marking it In Stock prevents lost orders from your shop page.",
      actionLabel: "Manage Catalog Stock",
      targetRoute: "products",
    });
  }

  if (instaReels === 0) {
    recommendations.push({
      id: "rec-reels",
      priority: "Quick Win",
      title: "Launch your first Instagram Reel template",
      metricBadge: "0 Reels published",
      rationale: `${shop.shopName} has ${instaPosts} static posts but no Reels yet. Short 15s product reels multiply local discovery beyond existing WhatsApp contacts.`,
      actionLabel: "Open Post & Reel Templates",
      targetRoute: "templates",
    });
  }

  if (whatsappOptedInCount > 0 && whatsappFeed + whatsappCampaign < 3) {
    recommendations.push({
      id: "rec-whatsapp-reach",
      priority: "Audience",
      title: `Engage your ${whatsappOptedInCount} WhatsApp-opted customers`,
      metricBadge: `${vipCount} VIP · ${regularCount} Regular`,
      rationale: "You already have verified WhatsApp permission. Send a curated weekly special or schedule an n8n WhatsApp AI agent.",
      actionLabel: "Open Customer Lists",
      targetRoute: "customers",
    });
  }

  if (newOrders > 0) {
    recommendations.push({
      id: "rec-pending-orders",
      priority: "Quick Win",
      title: `Confirm ${newOrders} pending customer ${newOrders === 1 ? "order" : "orders"}`,
      metricBadge: `Conversion ${conversionRatePct}%`,
      rationale: "Fast confirmation on WhatsApp increases repeat orders and lifts completed revenue.",
      actionLabel: "Review Orders",
      targetRoute: "orders",
    });
  }

  return {
    shopName: shop.shopName,
    businessType: shop.businessType,
    totalEnquiries,
    totalOrders,
    completedOrders,
    confirmedOrders,
    newOrders,
    totalRevenueInr,
    completedRevenueInr,
    avgOrderValueInr,
    conversionRatePct,
    avgMarginPct,
    inStockCount,
    outOfStockCount,
    totalCustomers,
    whatsappOptedInCount,
    whatsappOptInRatePct,
    vipCount,
    regularCount,
    nearbyCount,
    unsafeOfferCount,
    unsafeOfferLossTotalInr,
    activeDaysCount,
    plannedPostsCount,
    channelCounts: {
      whatsapp: whatsappFeed + whatsappCampaign,
      instagramPosts: instaPosts,
      instagramReels: instaReels,
    },
    topProduct,
    hiddenGem,
    productRows,
    healthScore,
    healthLabel,
    recommendations: recommendations.slice(0, 4),
  };
}

/**
 * Exports the computed analytics snapshot as a spreadsheet-ready CSV string.
 */
export function buildAnalyticsCsv(snapshot: ShopAnalyticsSnapshot): string {
  const escape = (val: string | number) => {
    const str = String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const lines: string[] = [
    ["MarketMate AI Analytics Report", snapshot.shopName, snapshot.businessType].map(escape).join(","),
    [],
    ["Summary Metric", "Value"].map(escape).join(","),
    ["Health Score", `${snapshot.healthScore}/100 (${snapshot.healthLabel})`].map(escape).join(","),
    ["Total Enquiries", snapshot.totalEnquiries].map(escape).join(","),
    ["Total Orders", snapshot.totalOrders].map(escape).join(","),
    ["Enquiry Conversion (%)", `${snapshot.conversionRatePct}%`].map(escape).join(","),
    ["Total Order Revenue (INR)", snapshot.totalRevenueInr].map(escape).join(","),
    ["Average Order Value (INR)", snapshot.avgOrderValueInr].map(escape).join(","),
    ["Average Gross Margin (%)", `${snapshot.avgMarginPct}%`].map(escape).join(","),
    ["WhatsApp Opt-In Reach", `${snapshot.whatsappOptedInCount}/${snapshot.totalCustomers}`].map(escape).join(","),
    [],
    ["Product", "Price (INR)", "Cost (INR)", "Unit Profit (INR)", "Margin (%)", "Enquiries", "Est. Profit Potential (INR)", "Stock", "Quadrant"]
      .map(escape)
      .join(","),
  ];

  for (const row of snapshot.productRows) {
    lines.push(
      [
        row.name,
        row.price,
        row.costPrice,
        row.unitProfit,
        `${row.marginPct}%`,
        row.enquiries,
        row.estimatedProfitPotential,
        row.inStock ? "In Stock" : "Out of Stock",
        row.quadrant,
      ]
        .map(escape)
        .join(",")
    );
  }

  return lines.join("\n");
}
