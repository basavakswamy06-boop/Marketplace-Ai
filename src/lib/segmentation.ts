import type {
  BusinessPack,
  CustomerDoc,
  MarketingChannel,
  SegmentDoc,
} from "../types/domain";

export type SegmentCandidate = Omit<SegmentDoc, "id" | "ownerId" | "createdAt" | "updatedAt">;

const MS_PER_DAY = 86_400_000;

/**
 * Derives real customer segments from stored CRM records (`basis: "data"`).
 * When customer data is still sparse, appends clearly labelled `ai_hypothesis`
 * starter segments derived strictly from the shop's BusinessPack (never hardcoded types).
 */
export function buildCustomerSegments(input: {
  customers: CustomerDoc[];
  pack: BusinessPack;
  now?: Date;
}): SegmentCandidate[] {
  const { customers, pack } = input;
  const nowMs = (input.now ?? new Date()).getTime();
  const primaryChannel: MarketingChannel = pack.defaultChannels[0] ?? "whatsapp_status";
  const broadcastChannel: MarketingChannel = pack.defaultChannels.includes("whatsapp_broadcast")
    ? "whatsapp_broadcast"
    : primaryChannel;
  const primaryTime = pack.bestPostingTimes[0]?.windowLabel ?? "10:00 AM – 12:00 PM";
  const secondaryTime = pack.bestPostingTimes[1]?.windowLabel ?? primaryTime;

  const segments: SegmentCandidate[] = [];

  if (customers.length > 0) {
    const vipRegulars = customers.filter((c) => c.totalOrders >= 4 || c.totalSpend >= 1500);
    if (vipRegulars.length > 0) {
      segments.push({
        name: "VIP Regulars",
        description: `Loyal ${pack.labels.customerSingular}s with 4+ orders or ₹1,500+ total spend.`,
        basis: "data",
        size: vipRegulars.length,
        bestChannel: broadcastChannel,
        bestTime: primaryTime,
        messageAngle: `Early access to ${pack.labels.dailySpecialLabel.toLowerCase()} and loyalty thank-you perks.`,
        relevant: true,
      });
    }

    const repeatBuyers = customers.filter((c) => c.totalOrders >= 2 && c.totalOrders < 4);
    if (repeatBuyers.length > 0) {
      segments.push({
        name: "Growing Repeat Buyers",
        description: `${pack.labels.customerSingular}s who ordered 2–3 times and can become regulars.`,
        basis: "data",
        size: repeatBuyers.length,
        bestChannel: primaryChannel,
        bestTime: secondaryTime,
        messageAngle: `Suggest a convenient combo or recurring reorder for their favourite ${pack.labels.itemPlural}.`,
        relevant: true,
      });
    }

    const quietRegulars = customers.filter((c) => {
      const lastMs = new Date(c.lastSeen).getTime();
      const daysAgo = Number.isNaN(lastMs) ? 0 : (nowMs - lastMs) / MS_PER_DAY;
      return c.totalOrders >= 2 && daysAgo >= 21;
    });
    if (quietRegulars.length > 0) {
      segments.push({
        name: "Quiet Regulars (21+ days)",
        description: `Past repeat ${pack.labels.customerSingular}s who have not ordered in 3+ weeks.`,
        basis: "data",
        size: quietRegulars.length,
        bestChannel: broadcastChannel,
        bestTime: primaryTime,
        messageAngle: `Warm "we miss you" check-in featuring today's fresh ${pack.labels.itemSingular}.`,
        relevant: true,
      });
    }

    const optedIn = customers.filter((c) => c.consent.given && Boolean(c.whatsapp));
    if (optedIn.length > 0) {
      segments.push({
        name: "WhatsApp Opted-In List",
        description: "Verified neighbours who explicitly consented to WhatsApp shop updates.",
        basis: "data",
        size: optedIn.length,
        bestChannel: "whatsapp_broadcast",
        bestTime: primaryTime,
        messageAngle: `Short, helpful updates about ${pack.labels.dailySpecialLabel.toLowerCase()} and festival pre-orders.`,
        relevant: true,
      });
    }
  }

  // Provide honest hypothesis starter segments when CRM has fewer than 3 data segments
  if (segments.length < 2) {
    segments.push({
      name: "Nearby Walk-In Neighbours",
      description: `Local residents within 1–2 km discovering your ${pack.labels.catalogTitle.toLowerCase()}.`,
      basis: "ai_hypothesis",
      bestChannel: primaryChannel,
      bestTime: primaryTime,
      messageAngle: `Introduce your signature ${pack.labels.itemPlural} with a simple WhatsApp order link.`,
      relevant: true,
    });

    const firstFestival = pack.relevantFestivals[0];
    if (firstFestival) {
      segments.push({
        name: `${firstFestival.name} Pre-Order Shoppers`,
        description: `Families planning ahead for ${firstFestival.name} (${firstFestival.timingHint}).`,
        basis: "ai_hypothesis",
        bestChannel: broadcastChannel,
        bestTime: secondaryTime,
        messageAngle: firstFestival.promoAngle,
        relevant: true,
      });
    }
  }

  return segments;
}
