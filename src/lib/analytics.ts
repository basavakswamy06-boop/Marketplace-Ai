import type {
  CampaignResultDoc,
  InsightDoc,
  OrderDoc,
  ProductDoc,
  SaleDoc,
} from "../types/domain";

export interface TopProductStat {
  productName: string;
  productId?: string;
  unitsSold: number;
  revenue: number;
}

export interface DayOfWeekStat {
  day: string;
  revenue: number;
  transactions: number;
}

export interface SalesAnalyticsSummary {
  totalRevenue: number;
  totalUnits: number;
  transactionCount: number;
  averageOrderValue: number;
  topProducts: TopProductStat[];
  channelRevenue: Record<string, number>;
  dayOfWeekStats: DayOfWeekStat[];
  busiestDay: string | null;
  quietestDay: string | null;
  hasEnoughData: boolean;
}

export interface CampaignPerformanceSummary {
  campaignId: string;
  totalEnquiries: number;
  totalOrders: number;
  totalRevenue: number;
  totalSpend: number;
  conversionRatePercent: number;
  roas: number | null;
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MIN_TRANSACTIONS_FOR_TREND = 5;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeSalesSummary(
  sales: SaleDoc[],
  orders: OrderDoc[] = []
): SalesAnalyticsSummary {
  // Combine explicit sales with completed orders that weren't already mirrored as sales
  const combinedEntries: Array<{
    date: string;
    productName: string;
    productId?: string;
    quantity: number;
    amount: number;
    channel: string;
  }> = sales.map((s) => ({
    date: s.date,
    productName: s.productName,
    productId: s.productId,
    quantity: s.quantity,
    amount: s.amount,
    channel: s.channel,
  }));

  if (combinedEntries.length === 0 && orders.length > 0) {
    for (const o of orders) {
      if (o.status === "cancelled") continue;
      for (const item of o.items) {
        combinedEntries.push({
          date: o.date.slice(0, 10),
          productName: item.name,
          productId: item.productId,
          quantity: item.qty,
          amount: item.qty * item.price,
          channel: o.channel,
        });
      }
    }
  }

  let totalRevenue = 0;
  let totalUnits = 0;
  const productMap = new Map<string, TopProductStat>();
  const channelRevenue: Record<string, number> = {};
  const dayBuckets = new Map<string, { revenue: number; transactions: number }>();

  for (const day of DAY_NAMES) {
    dayBuckets.set(day, { revenue: 0, transactions: 0 });
  }

  for (const entry of combinedEntries) {
    totalRevenue += entry.amount;
    totalUnits += entry.quantity;

    const key = entry.productId ?? entry.productName.toLowerCase();
    const existing = productMap.get(key) ?? {
      productName: entry.productName,
      productId: entry.productId,
      unitsSold: 0,
      revenue: 0,
    };
    existing.unitsSold += entry.quantity;
    existing.revenue = round2(existing.revenue + entry.amount);
    productMap.set(key, existing);

    channelRevenue[entry.channel] = round2(
      (channelRevenue[entry.channel] ?? 0) + entry.amount
    );

    const parsedDate = new Date(`${entry.date.slice(0, 10)}T00:00:00.000Z`);
    if (!Number.isNaN(parsedDate.getTime())) {
      const dayName = DAY_NAMES[parsedDate.getUTCDay()] ?? "Mon";
      const bucket = dayBuckets.get(dayName)!;
      bucket.revenue = round2(bucket.revenue + entry.amount);
      bucket.transactions += 1;
    }
  }

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const dayOfWeekStats: DayOfWeekStat[] = DAY_NAMES.map((day) => {
    const b = dayBuckets.get(day)!;
    return { day, revenue: b.revenue, transactions: b.transactions };
  });

  const activeDays = dayOfWeekStats.filter((d) => d.transactions > 0);
  const sortedActive = [...activeDays].sort((a, b) => b.revenue - a.revenue);
  const busiestDay = sortedActive[0]?.day ?? null;
  const quietestDay =
    activeDays.length >= 2 ? sortedActive[sortedActive.length - 1]?.day ?? null : null;

  const transactionCount = combinedEntries.length;
  return {
    totalRevenue: round2(totalRevenue),
    totalUnits: round2(totalUnits),
    transactionCount,
    averageOrderValue:
      transactionCount > 0 ? round2(totalRevenue / transactionCount) : 0,
    topProducts,
    channelRevenue,
    dayOfWeekStats,
    busiestDay,
    quietestDay,
    hasEnoughData: transactionCount >= MIN_TRANSACTIONS_FOR_TREND,
  };
}

export function computeCampaignPerformance(
  campaignId: string,
  results: CampaignResultDoc[]
): CampaignPerformanceSummary {
  const filtered = results.filter((r) => r.campaignId === campaignId);
  let totalEnquiries = 0;
  let totalOrders = 0;
  let totalRevenue = 0;
  let totalSpend = 0;

  for (const r of filtered) {
    totalEnquiries += r.enquiries;
    totalOrders += r.orders;
    totalRevenue += r.revenue;
    totalSpend += r.spend;
  }

  const conversionRatePercent =
    totalEnquiries > 0 ? round2((totalOrders / totalEnquiries) * 100) : 0;
  const roas = totalSpend > 0 ? round2(totalRevenue / totalSpend) : null;

  return {
    campaignId,
    totalEnquiries,
    totalOrders,
    totalRevenue: round2(totalRevenue),
    totalSpend: round2(totalSpend),
    conversionRatePercent,
    roas,
  };
}

/**
 * Generates strictly honest, data-backed insight candidates.
 * Never fabricates trends when sales records are insufficient.
 */
export function buildDataBackedInsights(input: {
  ownerId: string;
  period: string;
  sales: SaleDoc[];
  orders: OrderDoc[];
  products: ProductDoc[];
  minMarginPercent: number;
  now?: Date;
}): Array<Omit<InsightDoc, "id" | "createdAt" | "updatedAt">> {
  const summary = computeSalesSummary(input.sales, input.orders);
  const insights: Array<Omit<InsightDoc, "id" | "createdAt" | "updatedAt">> = [];

  if (!summary.hasEnoughData) {
    insights.push({
      ownerId: input.ownerId,
      period: input.period,
      kind: "sales_trend",
      title: "Record a few more sales for deeper insights",
      summary: `You have ${summary.transactionCount} recorded sale(s) so far (₹${summary.totalRevenue}). Add at least ${MIN_TRANSACTIONS_FOR_TREND} sales or scan a ledger page to unlock quiet-day and best-seller trends.`,
      metrics: {
        transactionCount: summary.transactionCount,
        totalRevenue: summary.totalRevenue,
      },
      actionableTip: "Snap a photo of your daily register or log today's WhatsApp orders.",
      dataBacked: false,
    });
  } else {
    const top = summary.topProducts[0];
    if (top) {
      const sharePct =
        summary.totalRevenue > 0
          ? round2((top.revenue / summary.totalRevenue) * 100)
          : 0;
      insights.push({
        ownerId: input.ownerId,
        period: input.period,
        kind: "best_seller",
        title: `${top.productName} leads your sales (${sharePct}% of revenue)`,
        summary: `Sold ${top.unitsSold} unit(s) generating ₹${top.revenue} out of ₹${summary.totalRevenue} total recorded revenue.`,
        metrics: {
          unitsSold: top.unitsSold,
          revenue: top.revenue,
          revenueSharePercent: sharePct,
        },
        actionableTip: `Feature ${top.productName} in a combo or WhatsApp Status this week to lift repeat orders.`,
        dataBacked: true,
      });
    }

    if (summary.quietestDay && summary.busiestDay && summary.quietestDay !== summary.busiestDay) {
      insights.push({
        ownerId: input.ownerId,
        period: input.period,
        kind: "quiet_day",
        title: `${summary.quietestDay} is your quietest day`,
        summary: `Sales peak on ${summary.busiestDay} and dip on ${summary.quietestDay}.`,
        metrics: {
          averageOrderValue: summary.averageOrderValue,
          transactionCount: summary.transactionCount,
        },
        actionableTip: `Schedule a WhatsApp Status combo or regular-customer reminder on ${summary.quietestDay} morning.`,
        dataBacked: true,
      });
    }
  }

  // Margin health check on active products with costPrice
  const lowMarginProducts = input.products.filter((p) => {
    if (!p.active || p.costPrice === undefined || p.price <= 0) return false;
    const margin = ((p.price - p.costPrice) / p.price) * 100;
    return margin < input.minMarginPercent;
  });

  if (lowMarginProducts.length > 0) {
    const sample = lowMarginProducts[0]!;
    const marginPct = round2(((sample.price - (sample.costPrice ?? 0)) / sample.price) * 100);
    insights.push({
      ownerId: input.ownerId,
      period: input.period,
      kind: "margin_alert",
      title: `${lowMarginProducts.length} item(s) sit below your ${input.minMarginPercent}% margin target`,
      summary: `For example, ${sample.name} is at ${marginPct}% margin (price ₹${sample.price}, cost ₹${sample.costPrice}).`,
      metrics: {
        lowMarginProductCount: lowMarginProducts.length,
        sampleMarginPercent: marginPct,
      },
      actionableTip: "Avoid discounting low-margin items; bundle them with high-margin best sellers instead.",
      dataBacked: true,
    });
  }

  return insights;
}
