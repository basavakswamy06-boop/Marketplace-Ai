import type { ProductItem, ShopProfile } from "../types";

export interface BusinessTemplate {
  id: string;
  title: string;
  goal: string;
  format: "post" | "reel" | "whatsapp";
  badgeClass: string;
  emoji: string;
  build: (shop: ShopProfile, product?: ProductItem) => {
    headline: string;
    caption: string;
    hashtags: string;
    reelHook?: string;
    reelScenes?: string[];
  };
}

function buildHandleTag(shop: ShopProfile): string {
  const cleanType = shop.businessType.toLowerCase().replace(/[^a-z0-9]/g, "") || "localbusiness";
  const cleanCity = (shop.location || "local").split(",")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  return `#${cleanType} #${cleanCity || "supportlocal"} #shoplocal #smallbusinessindia`;
}

export const PROFESSIONAL_TEMPLATES: BusinessTemplate[] = [
  {
    id: "tpl-new-drop",
    title: "New Arrival / Today's Hero",
    goal: "Showcase your top item cleanly",
    format: "post",
    badgeClass: "bg-peach text-on-peach",
    emoji: "✨",
    build: (shop, product) => {
      const name = product?.name || shop.whatYouSell || "Today's Special";
      const price = product?.price ?? 199;
      return {
        headline: `Fresh ${name} at ${shop.shopName}`,
        caption: `Meet today's spotlight from @${shop.slug}: ${name} at just ₹${price}!${
          product?.description ? ` ${product.description}` : ""
        }${shop.location ? ` Available now in ${shop.location}.` : ""} DM us or tap our shop link to order!`,
        hashtags: `${buildHandleTag(shop)} #freshdrop`,
      };
    },
  },
  {
    id: "tpl-reel-bts",
    title: "Behind-the-Scenes Reel",
    goal: "15s Reel that builds customer trust",
    format: "reel",
    badgeClass: "bg-sky text-on-sky",
    emoji: "🎬",
    build: (shop, product) => {
      const name = product?.name || shop.whatYouSell || "our signature batch";
      const price = product?.price ?? 199;
      return {
        headline: `Inside ${shop.shopName}: ${name}`,
        caption: `Ever wondered how we make ${name} at ${shop.shopName}? Watch the craft behind every order (₹${price})! Save this Reel & visit us${
          shop.location ? ` in ${shop.location}` : ""
        } today.`,
        hashtags: `${buildHandleTag(shop)} #reelsindia #behindthescenes`,
        reelHook: `POV: How ${shop.shopName} prepares ${name} fresh for you!`,
        reelScenes: [
          `0-3s: Quick close-up of ${name} with bold text "@${shop.slug}"`,
          `3-9s: Show packaging, prep, or textures in real time`,
          `9-15s: Reveal ₹${price} price + "DM or WhatsApp to reserve yours!"`,
        ],
      };
    },
  },
  {
    id: "tpl-weekend-offer",
    title: "Weekend Deal Reel",
    goal: "Drive urgent weekend orders",
    format: "reel",
    badgeClass: "bg-marigold text-on-marigold",
    emoji: "🔥",
    build: (shop, product) => {
      const name = product?.name || "Best-seller combo";
      const price = product?.price ?? 199;
      return {
        headline: `Weekend Pick: ${name} · ₹${price}`,
        caption: `Weekend plans sorted! Grab ${name} from ${shop.shopName} for ₹${price}${
          shop.timings ? ` (${shop.timings})` : ""
        }. Limited fresh stock — message @${shop.slug} now!`,
        hashtags: `${buildHandleTag(shop)} #weekenddeal #reels`,
        reelHook: `Don't miss this weekend special at ${shop.shopName}!`,
        reelScenes: [
          `0-3s: Hold ${name} toward camera with "Weekend Special!"`,
          `3-10s: Highlight 2 quick reasons customers love it`,
          `10-15s: Show ₹${price} + "Order before stock runs out!"`,
        ],
      };
    },
  },
  {
    id: "tpl-whatsapp-broadcast",
    title: "Quick WhatsApp Broadcast",
    goal: "Warm 2-line ping for regular buyers",
    format: "whatsapp",
    badgeClass: "bg-leaf-soft text-on-leaf-soft",
    emoji: "💬",
    build: (shop, product) => {
      const name = product?.name || shop.whatYouSell || "today's fresh batch";
      const price = product?.price ?? 150;
      return {
        headline: `Fresh today at ${shop.shopName}`,
        caption: `Namaste from ${shop.shopName}! Fresh ${name} is ready today at ₹${price}${
          shop.location ? ` (${shop.location})` : ""
        }. Reply to this message to reserve yours!`,
        hashtags: buildHandleTag(shop),
      };
    },
  },
  {
    id: "tpl-customer-trust",
    title: "Customer Love & Trust Post",
    goal: "Social proof for any category",
    format: "post",
    badgeClass: "bg-peach text-on-peach",
    emoji: "💛",
    build: (shop, product) => {
      const name = product?.name || "our customer favourites";
      const price = product?.price ?? 180;
      return {
        headline: `Why locals love ${shop.shopName}`,
        caption: `"Always fresh and reliable!" Thank you for supporting ${shop.shopName}${
          shop.location ? ` in ${shop.location}` : ""
        }. Try our most-requested ${name} (₹${price}) today — ${shop.loyaltyRule || "ask about our loyalty perks!"}`,
        hashtags: `${buildHandleTag(shop)} #customerlove #localfavourite`,
      };
    },
  },
  {
    id: "tpl-festive-greeting",
    title: "Festive & Pre-Order Pack",
    goal: "Seasonal bundles & gifting",
    format: "post",
    badgeClass: "bg-sky text-on-sky",
    emoji: "🪔",
    build: (shop, product) => {
      const name = product?.name || "Celebration Pack";
      const price = product?.price ?? 250;
      return {
        headline: `Festive Specials at ${shop.shopName}`,
        caption: `Celebrate with ${shop.shopName}! Pre-order ${name} (₹${price}) for family gatherings, gifting, and neighborhood celebrations. Custom orders welcome via @${shop.slug}!`,
        hashtags: `${buildHandleTag(shop)} #festivespecial #gifting`,
      };
    },
  },
  {
    id: "tpl-chef-daily-special",
    title: "Chef's Daily Special",
    goal: "Fill lunch & dinner tables fast",
    format: "whatsapp",
    badgeClass: "bg-marigold text-on-marigold",
    emoji: "🍽️",
    build: (shop, product) => {
      const name = product?.name || "Chef's Special Thali";
      const price = product?.price ?? 180;
      return {
        headline: `Today's Kitchen Special: ${name}`,
        caption: `Hot from ${shop.shopName}'s kitchen today! ${name} at ₹${price}${
          shop.location ? ` (${shop.location})` : ""
        }. Dine-in, takeaway & quick WhatsApp pre-orders open${
          shop.timings ? ` · ${shop.timings}` : ""
        }. Reply "1" to reserve yours!`,
        hashtags: `${buildHandleTag(shop)} #todayspecial #freshfood`,
      };
    },
  },
  {
    id: "tpl-cafe-happy-hour",
    title: "Café Happy Hour & Pairing",
    goal: "Boost slow afternoon hours (3–6 PM)",
    format: "post",
    badgeClass: "bg-peach text-on-peach",
    emoji: "☕",
    build: (shop, product) => {
      const name = product?.name || "Coffee & Croissant";
      const price = product?.price ?? 180;
      return {
        headline: `Afternoon Break at ${shop.shopName}`,
        caption: `Need a 4 PM pick-me-up? Swing by ${shop.shopName}${
          shop.location ? ` in ${shop.location}` : ""
        } for fresh ${name} (₹${price}). Cozy seats, fast Wi-Fi & warm service waiting!`,
        hashtags: `${buildHandleTag(shop)} #cafevibes #coffeebreak #eveningchai`,
      };
    },
  },
  {
    id: "tpl-table-reel-tour",
    title: "15s Dish Pour & Sizzle Reel",
    goal: "Crave-worthy food reel for Instagram",
    format: "reel",
    badgeClass: "bg-leaf-soft text-on-leaf-soft",
    emoji: "🎥",
    build: (shop, product) => {
      const name = product?.name || "Signature Dish";
      const price = product?.price ?? 180;
      return {
        headline: `Craving ${name}? Watch this!`,
        caption: `Freshly plated at ${shop.shopName} — ${name} for ₹${price}! Tag a friend you're bringing here this week${
          shop.location ? ` in ${shop.location}` : ""
        }.`,
        hashtags: `${buildHandleTag(shop)} #foodreels #indianfoodblogger #cafereels`,
        reelHook: `Wait for the pour / sizzle on ${name} at ${shop.shopName}!`,
        reelScenes: [
          `0-3s: Close-up slow-mo pour, steam, or crunch of ${name}`,
          `3-8s: Pan across your café/kitchen counter + happy table`,
          `8-15s: Show plate + "₹${price} · ${shop.location || "Visit Today"}"`,
        ],
      };
    },
  },
  {
    id: "tpl-google-review-boost",
    title: "5-Star Review & Repeat Diner Ping",
    goal: "Turn happy guests into Google Reviews",
    format: "whatsapp",
    badgeClass: "bg-sky text-on-sky",
    emoji: "⭐",
    build: (shop, product) => {
      const name = product?.name || "your meal";
      return {
        headline: `Thank you for visiting ${shop.shopName}!`,
        caption: `Thank you for dining with ${shop.shopName} today! Hope you loved ${name}. A quick 10-second Google review helps our local kitchen grow — and don't forget: ${
          shop.loyaltyRule || "ask about our regular diner perks on your next visit!"
        }`,
        hashtags: `${buildHandleTag(shop)} #googlereviews #dinein`,
      };
    },
  },
];
