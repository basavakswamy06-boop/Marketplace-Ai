import { BUSINESS_PRESETS } from "../data/sampleData";
import { createProductArtworkDataUrl, inferProductEmoji } from "./productImageGenerator";

export interface ExtractedOnboardingProduct {
  name: string;
  price: number;
  costPrice: number;
  description: string;
  emoji: string;
  imageUrl: string;
  inStock: boolean;
}

export interface ParsedOnboardingProfile {
  ownerName: string;
  shopName: string;
  businessType: string;
  location: string;
  whatYouSell: string;
  timings: string;
  products: ExtractedOnboardingProduct[];
}

export function detectBusinessTypeFromText(text: string, fallback = "Local Shop"): string {
  const hay = text.toLowerCase();
  if (/restaurant|dhaba|kitchen|biryani|dosa|thali|curry|meals|eatery|food/.test(hay)) {
    return "Restaurant";
  }
  if (/bakery|cake|pastry|croissant|bread|cookie|sweet|mithai|cafe|café|coffee|latte/.test(hay)) {
    return "Bakery & Sweets";
  }
  if (/snack|chaat|samosa|puri|pakora|namkeen/.test(hay)) {
    return "Snacks";
  }
  if (/flower|florist|garland|mala|jasmine|marigold|bouquet/.test(hay)) {
    return "Flowers";
  }
  if (/chai|tea|pan|stall|bun maska/.test(hay)) {
    return "Pan & Tea Stall";
  }
  if (/grocery|kirana|vegetable|veggie|fruit|dairy|milk|rice|dal/.test(hay)) {
    return "Grocery";
  }
  if (/tiffin|home kitchen|homemade|roti|phulka|dabba/.test(hay)) {
    return "Home Kitchen";
  }
  return fallback;
}

function cleanPhrase(raw: string): string {
  return raw.replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "").trim();
}

function extractProductsFromText(
  text: string,
  businessType: string
): ExtractedOnboardingProduct[] {
  const items: ExtractedOnboardingProduct[] = [];
  // Look for "selling X, Y and Z" or "we sell X"
  const sellMatch = text.match(
    /(?:sell(?:ing)?|serve(?:ing)?|make(?:ing)?|offer(?:ing)?|specializ(?:e|ing) in)\s+([^.;]+?)(?:\s+(?:open|from|in|at)\s+\d|\s+in\s+[A-Z]|$)/i
  );
  const rawList = sellMatch?.[1] || "";

  if (rawList) {
    const parts = rawList
      .split(/,|&|\band\b/i)
      .map((p) => cleanPhrase(p))
      .filter((p) => p.length >= 2 && p.length <= 60);

    for (const part of parts.slice(0, 5)) {
      const priceMatch = part.match(/(?:₹|rs\.?|inr|at|for)?\s*(\d{2,5})\s*(?:₹|rs\.?|rupees|inr)?$/i);
      const price = priceMatch ? Math.max(10, Number(priceMatch[1])) : 150;
      const name = cleanPhrase(
        priceMatch ? part.slice(0, priceMatch.index).replace(/\b(?:at|for|rs|inr)\b$/i, "") : part
      );
      if (!name || name.length < 2) continue;
      const title = name.charAt(0).toUpperCase() + name.slice(1);
      const emoji = inferProductEmoji(title, businessType, "🛍️");
      items.push({
        name: title,
        price,
        costPrice: Math.max(5, Math.round(price * 0.55)),
        description: `Fresh ${title.toLowerCase()}`,
        emoji,
        imageUrl: createProductArtworkDataUrl({
          productName: title,
          businessType,
          emoji,
          price,
        }),
        inStock: true,
      });
    }
  }

  if (items.length > 0) return items;

  // Fallback to matching preset starter products if available
  const preset =
    BUSINESS_PRESETS.find((p) => p.label.toLowerCase() === businessType.toLowerCase()) ||
    BUSINESS_PRESETS[0];

  return preset.sampleProducts.slice(0, 2).map(({ id: _id, enquiries: _e, ...rest }) => ({
    ...rest,
    imageUrl:
      rest.imageUrl ||
      createProductArtworkDataUrl({
        productName: rest.name,
        description: rest.description,
        businessType,
        emoji: rest.emoji,
        price: rest.price,
      }),
  }));
}

export function parseOnboardingTranscriptLocally(
  transcript: string,
  defaults?: {
    ownerName?: string;
    shopName?: string;
    businessType?: string;
    location?: string;
    timings?: string;
  }
): ParsedOnboardingProfile {
  const text = transcript.trim();

  // Owner name
  const ownerMatch = text.match(
    /(?:i am|i'm|my name is|this is)\s+([A-Za-z][A-Za-z\s]{1,28}?)(?:,|\.|and|from|in|running|i run|$)/i
  );
  const ownerName = cleanPhrase(ownerMatch?.[1] || defaults?.ownerName || "Shop Owner").slice(0, 60);

  // Business type
  const businessType = detectBusinessTypeFromText(
    text,
    defaults?.businessType || "Local Shop"
  );

  // Shop name
  const shopMatch = text.match(
    /(?:i run|we run|my shop(?: name)? is|my (?:cafe|café|restaurant|bakery|store|business|kitchen)(?: name)? is|called|named)\s+([A-Za-z0-9&'’\-\s]{2,50}?)(?:\s+(?:in|at|near|selling|serving|open|from)\b|,|\.|$)/i
  );
  const rawShop = cleanPhrase(shopMatch?.[1] || "");
  const shopName = (
    rawShop ||
    (defaults?.shopName && !defaults.shopName.endsWith("'s Shop")
      ? defaults.shopName
      : `${ownerName}'s ${businessType === "Local Shop" ? "Shop" : businessType.split("&")[0].trim()}`)
  ).slice(0, 80);

  // Location
  const locMatch = text.match(
    /(?:\bin\b|\bat\b|\bnear\b|\bfrom\b)\s+([A-Za-z][A-Za-z0-9,\s\-]{2,50}?)(?:\s+(?:selling|serving|open|from|and)\b|\.|with|$)/i
  );
  const location = cleanPhrase(locMatch?.[1] || defaults?.location || "Local Area").slice(0, 80);

  // Timings
  const timeMatch = text.match(
    /(?:open(?:s)?(?:\s+from)?|timings?)\s+([0-9:apmAPM\s\-–to]{4,30})/i
  );
  const timings = cleanPhrase(timeMatch?.[1] || defaults?.timings || "9:00 AM – 9:00 PM").slice(0, 60);

  // What you sell
  const sellMatch = text.match(
    /(?:sell(?:ing)?|serve(?:ing)?|make(?:ing)?|offer(?:ing)?)\s+([^.;]+)/i
  );
  const whatYouSell = cleanPhrase(
    sellMatch?.[1] || text.slice(0, 140) || "Fresh local products"
  ).slice(0, 200);

  const products = extractProductsFromText(text, businessType);

  return {
    ownerName,
    shopName,
    businessType,
    location,
    whatYouSell,
    timings,
    products,
  };
}
