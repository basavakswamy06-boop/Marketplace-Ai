export type ProductImageStyleId =
  | "studio-glow"
  | "festive-bazaar"
  | "fresh-botanical"
  | "royal-boutique"
  | "pop-sky";

export interface ProductImageStyle {
  id: ProductImageStyleId;
  label: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
  ink: string;
}

export const PRODUCT_IMAGE_STYLES: readonly ProductImageStyle[] = [
  {
    id: "studio-glow",
    label: "Studio Glow",
    bgStart: "#FFF3DC",
    bgEnd: "#FFD699",
    accent: "#FF9F1C",
    badgeBg: "#1B1F4B",
    badgeText: "#FFF7E8",
    ink: "#1B1F4B",
  },
  {
    id: "festive-bazaar",
    label: "Festive Bazaar",
    bgStart: "#FFE2D1",
    bgEnd: "#FFB59E",
    accent: "#E65100",
    badgeBg: "#8F2D00",
    badgeText: "#FFF7E8",
    ink: "#1B1F4B",
  },
  {
    id: "fresh-botanical",
    label: "Fresh Organic",
    bgStart: "#E3F6EC",
    bgEnd: "#B6E8CE",
    accent: "#1E7F5C",
    badgeBg: "#1E7F5C",
    badgeText: "#FFFFFF",
    ink: "#123C2C",
  },
  {
    id: "royal-boutique",
    label: "Royal Boutique",
    bgStart: "#4A1C40",
    bgEnd: "#2A0F29",
    accent: "#FFD166",
    badgeBg: "#FFD166",
    badgeText: "#2A0F29",
    ink: "#FFF7E8",
  },
  {
    id: "pop-sky",
    label: "Pop Art Sky",
    bgStart: "#DFF0FF",
    bgEnd: "#AED8FF",
    accent: "#2563EB",
    badgeBg: "#1B1F4B",
    badgeText: "#FFFFFF",
    ink: "#1B1F4B",
  },
] as const;

export interface ProductArtworkOptions {
  productName: string;
  description?: string;
  businessType?: string;
  emoji?: string;
  price?: number;
  badge?: string;
  styleId?: ProductImageStyleId;
  showPriceTag?: boolean;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function pickDefaultStyleId(businessType = "", productName = ""): ProductImageStyleId {
  const hay = `${businessType} ${productName}`.toLowerCase();
  if (/flower|jasmine|marigold|veggie|organic|grocery|salad|mint|green/.test(hay)) {
    return "fresh-botanical";
  }
  if (/saree|kurta|boutique|tailor|salon|bridal|gold|royal|kaju|mithai/.test(hay)) {
    return "royal-boutique";
  }
  if (/chaat|samosa|festival|diwali|sweet|ladoo|toran|masala/.test(hay)) {
    return "festive-bazaar";
  }
  if (/tea|chai|coffee|latte|croissant|bakery|cake|sandwich|tiffin|phulka/.test(hay)) {
    return "studio-glow";
  }
  return "pop-sky";
}

function inferEmoji(productName = "", businessType = "", fallback = "🛍️"): string {
  const hay = `${productName} ${businessType}`.toLowerCase();
  if (/coffee|latte|espresso|cappuccino/.test(hay)) return "🧋";
  if (/chai|tea/.test(hay)) return "☕";
  if (/croissant|pastry|puff/.test(hay)) return "🥐";
  if (/cake|cupcake|brownie/.test(hay)) return "🎂";
  if (/sandwich|burger|toast/.test(hay)) return "🥪";
  if (/samosa|chaat|puri|kachori/.test(hay)) return "🥟";
  if (/ladoo|mithai|sweet|barfi|gulab|kaju/.test(hay)) return "🍬";
  if (/roti|phulka|chapati|naan/.test(hay)) return "🫓";
  if (/tiffin|thali|meal|rice|dal/.test(hay)) return "🍱";
  if (/flower|mala|garland|jasmine|rose|toran/.test(hay)) return "💐";
  if (/veggie|vegetable|tomato|fruit|basket/.test(hay)) return "🥬";
  if (/grocery|kirana|staple/.test(hay)) return "🛒";
  if (/salon|hair|facial|spa|beauty|makeup/.test(hay)) return "💆‍♀️";
  if (/tailor|saree|blouse|kurta|stitch|dress/.test(hay)) return "🪡";
  return fallback;
}

function buildCategoryMotif(hay: string, accent: string, ink: string): string {
  // Subtle decorative vector motifs behind the central product showcase
  if (/coffee|latte|chai|tea/.test(hay)) {
    return `
      <path d="M128 58 Q138 42 128 28" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round" opacity="0.45"/>
      <path d="M156 54 Q166 38 156 24" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round" opacity="0.35"/>
      <path d="M184 58 Q194 42 184 28" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round" opacity="0.45"/>
    `;
  }
  if (/flower|jasmine|marigold|toran|salon|beauty|facial/.test(hay)) {
    return `
      <circle cx="62" cy="72" r="14" fill="${accent}" opacity="0.2"/>
      <circle cx="258" cy="72" r="18" fill="${accent}" opacity="0.2"/>
      <circle cx="52" cy="240" r="10" fill="${accent}" opacity="0.25"/>
      <circle cx="268" cy="235" r="12" fill="${accent}" opacity="0.2"/>
    `;
  }
  if (/tailor|saree|blouse|kurta|boutique/.test(hay)) {
    return `
      <rect x="28" y="28" width="264" height="264" rx="34" fill="none" stroke="${accent}" stroke-width="3" stroke-dasharray="10 8" opacity="0.55"/>
    `;
  }
  return `
    <circle cx="56" cy="64" r="16" fill="${accent}" opacity="0.16"/>
    <circle cx="266" cy="248" r="22" fill="${accent}" opacity="0.16"/>
    <path d="M44 252 L64 232 M254 56 L274 76" stroke="${ink}" stroke-width="3" stroke-linecap="round" opacity="0.16"/>
  `;
}

/**
 * Generates a crisp, vibrant, zero-cost SVG product illustration data URL
 * tailored to the product name, category, emoji, and visual theme.
 */
export function createProductArtworkDataUrl(opts: ProductArtworkOptions): string {
  const styleId = opts.styleId ?? pickDefaultStyleId(opts.businessType, opts.productName);
  const style =
    PRODUCT_IMAGE_STYLES.find((s) => s.id === styleId) ?? PRODUCT_IMAGE_STYLES[0];

  const cleanName = (opts.productName || "Shop Special").trim();
  const displayTitle =
    cleanName.length > 22 ? `${cleanName.slice(0, 20).trim()}…` : cleanName;
  const emoji = opts.emoji || inferEmoji(cleanName, opts.businessType);
  const badge = (opts.badge ?? "FRESH PICK").trim().toUpperCase().slice(0, 14);
  const motif = buildCategoryMotif(
    `${cleanName} ${opts.businessType || ""}`.toLowerCase(),
    style.accent,
    style.ink
  );

  const priceChip =
    opts.showPriceTag && typeof opts.price === "number" && opts.price > 0
      ? `<g transform="translate(206, 26)">
           <rect width="88" height="36" rx="18" fill="${style.accent}" stroke="#1B1F4B" stroke-width="3"/>
           <text x="44" y="24" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="16" fill="${style.id === "royal-boutique" ? "#2A0F29" : "#FFFFFF"}">₹${Math.round(opts.price)}</text>
         </g>`
      : "";

  const badgeChip = badge
    ? `<g transform="translate(24, 26)">
         <rect width="${Math.max(96, badge.length * 10 + 24)}" height="32" rx="16" fill="${style.badgeBg}"/>
         <text x="${Math.max(96, badge.length * 10 + 24) / 2}" y="21" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="12" letter-spacing="0.8" fill="${style.badgeText}">${escapeXml(badge)}</text>
       </g>`
    : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${style.bgStart}"/>
      <stop offset="100%" stop-color="${style.bgEnd}"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="48%" r="42%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="320" height="320" rx="36" fill="url(#bg)"/>
  ${motif}
  <circle cx="160" cy="154" r="108" fill="url(#halo)"/>
  <circle cx="160" cy="154" r="78" fill="#FFFFFF" fill-opacity="0.72" stroke="${style.accent}" stroke-width="4"/>
  <text x="160" y="182" text-anchor="middle" font-size="86">${escapeXml(emoji)}</text>
  ${badgeChip}
  ${priceChip}
  <rect x="24" y="254" width="272" height="44" rx="22" fill="#FFFFFF" fill-opacity="0.92" stroke="#1B1F4B" stroke-width="2.5"/>
  <text x="160" y="282" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="16" fill="#1B1F4B">${escapeXml(displayTitle)}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export { inferEmoji as inferProductEmoji };
