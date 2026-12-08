import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  ResponseModality,
  type InlineDataPart,
} from "firebase/ai";
import { firebaseApp } from "../config/firebaseClient";

// Initialize the Gemini Developer API backend service (no-cost Spark tier compatible).
const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });

// Create a GenerativeModel instance with Gemini 3.5 Flash Lite (recommended no-cost model).
const model = getGenerativeModel(ai, { model: "gemini-3.5-flash-lite" });

export interface FirebaseMagicCommandInput {
  command: string;
  shopName: string;
  businessType: string;
  language: string;
  products: Array<{ name: string; price: number }>;
}

export interface FirebaseSnapAnalysisInput {
  imageBase64?: string;
  mimeType?: string;
  productNameHint?: string;
  shopName: string;
  businessType: string;
  language: string;
}

export interface FirebaseAiDraftResult {
  intent?: string;
  productName: string;
  priceInr: number;
  posterHeadline: string;
  posterTagline: string;
  suggestedChannel: "WhatsApp" | "Instagram";
  captions: Array<{ tone: string; text: string }>;
  weekPosts?: Array<{ dayLabel: string; channel: string; title: string }>;
}

/**
 * Converts a browser File object into a Firebase AI InlineDataPart for multimodal prompts.
 */
export async function fileToGenerativePart(file: File): Promise<InlineDataPart> {
  const base64EncodedDataPromise = new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result !== "string" || !reader.result.includes(",")) {
        reject(new Error("Failed to read file as base64 data URL."));
        return;
      }
      resolve(reader.result.split(",")[1]);
    };
    reader.onerror = () => reject(reader.error ?? new Error("File read error."));
    reader.readAsDataURL(file);
  });

  return {
    type: "inlineData",
    inlineData: {
      data: await base64EncodedDataPromise,
      mimeType: file.type || "application/octet-stream",
    },
  };
}

/**
 * Converts a base64 string or data URL into an InlineDataPart for multimodal prompts.
 */
export function dataUrlToGenerativePart(
  imageBase64: string,
  fallbackMimeType = "image/jpeg"
): InlineDataPart {
  let mimeType = fallbackMimeType;
  let data = imageBase64;

  if (imageBase64.startsWith("data:") && imageBase64.includes(",")) {
    const [header, payload] = imageBase64.split(",", 2);
    const mimeMatch = header.match(/^data:([^;]+);base64/i);
    if (mimeMatch?.[1]) {
      mimeType = mimeMatch[1];
    }
    data = payload;
  }

  return {
    type: "inlineData",
    inlineData: { data, mimeType },
  };
}

function parseJsonResponse<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error("AI returned an unexpected format. Please tap Try again.");
  }
}

/**
 * Generate text from text-only input using Firebase AI Logic (Gemini Developer API).
 */
export async function generateText(prompt: string): Promise<string> {
  const result = await model.generateContent(prompt);
  const response = result.response;
  return response.text();
}

/**
 * Generate text from text-and-file (multimodal) input using Firebase AI Logic.
 */
export async function generateTextFromMultimodal(
  prompt: string,
  filePart: InlineDataPart
): Promise<string> {
  const result = await model.generateContent([prompt, filePart]);
  const response = result.response;
  return response.text();
}

/**
 * Generates structured shop marketing copy from a Magic Orb text command via Firebase AI Logic.
 */
export async function generateMagicCommandWithFirebaseAI(
  input: FirebaseMagicCommandInput
): Promise<FirebaseAiDraftResult> {
  const menuSummary = input.products
    .slice(0, 6)
    .map((p) => `${p.name} (₹${p.price})`)
    .join(", ");

  const prompt = `You are MarketMate AI, a practical marketing assistant for local Indian shop "${input.shopName}" (${input.businessType}).
Request: "${input.command}"
Menu: ${menuSummary || "General shop items"}
Language: ${input.language}
Keep all currency in ₹ (INR).
Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "intent": "week_plan" | "promote_product" | "offer",
  "productName": string,
  "priceInr": number,
  "posterHeadline": string,
  "posterTagline": string,
  "suggestedChannel": "WhatsApp" | "Instagram",
  "captions": [
    { "tone": "Friendly & Warm", "text": string },
    { "tone": "Weekend Buzz", "text": string },
    { "tone": "Quick & Crisp", "text": string }
  ],
  "weekPosts": [
    { "dayLabel": string, "channel": "WhatsApp" | "Instagram", "title": string }
  ]
}
Include 4 items in weekPosts only when the request asks to plan a week; otherwise omit weekPosts or leave it empty.`;

  const text = await generateText(prompt);
  return parseJsonResponse<FirebaseAiDraftResult>(text);
}

/**
 * Analyzes a snapped/uploaded product photo (multimodal) or product hint via Firebase AI Logic.
 */
export async function analyzeProductWithFirebaseAI(
  input: FirebaseSnapAnalysisInput
): Promise<FirebaseAiDraftResult> {
  const prompt = `You are MarketMate AI, a warm, practical marketing assistant for local Indian shop "${input.shopName}" (${input.businessType}).
Write in ${input.language}, keeping currency in ₹ (INR).
${input.productNameHint ? `The owner mentioned or selected: "${input.productNameHint}".` : "Identify the product shown in the image."}
Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "productName": string,
  "priceInr": number,
  "posterHeadline": string,
  "posterTagline": string,
  "suggestedChannel": "WhatsApp" | "Instagram",
  "captions": [
    { "tone": "Friendly & Warm", "text": string },
    { "tone": "Weekend Buzz", "text": string },
    { "tone": "Quick & Crisp", "text": string }
  ]
}`;

  const text =
    input.imageBase64 && input.imageBase64.length > 50
      ? await generateTextFromMultimodal(
          prompt,
          dataUrlToGenerativePart(input.imageBase64, input.mimeType || "image/jpeg")
        )
      : await generateText(prompt);

  return parseJsonResponse<FirebaseAiDraftResult>(text);
}

export interface FirebaseOnboardingInput {
  transcript: string;
  language: string;
  businessType: string;
}

export interface FirebaseOnboardingResult {
  ownerName?: string;
  shopName?: string;
  businessType?: string;
  location?: string;
  whatYouSell?: string;
  timings?: string;
  products?: Array<{
    name: string;
    price?: number;
    description?: string;
  }>;
}

/**
 * Extracts structured shop profile details and starter products from a spoken or typed shop intro via Firebase AI Logic.
 */
export async function parseOnboardingWithFirebaseAI(
  input: FirebaseOnboardingInput
): Promise<FirebaseOnboardingResult> {
  const prompt = `Extract shop profile details and any mentioned products/services in ${input.language} (current category hint: "${input.businessType}") from this 1-line intro: "${input.transcript}".
Choose businessType from: "Restaurant", "Bakery & Sweets", "Snacks", "Flowers", "Pan & Tea Stall", "Grocery", "Home Kitchen", or "Local Shop".
Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "ownerName": string,
  "shopName": string,
  "businessType": string,
  "location": string,
  "whatYouSell": string,
  "timings": string,
  "products": [
    { "name": string, "price": number, "description": string }
  ]
}`;

  const text = await generateText(prompt);
  return parseJsonResponse<FirebaseOnboardingResult>(text);
}

export interface FirebaseFixOfferInput {
  offerTitle: string;
  originalPrice: number;
  currentOfferPrice: number;
  costPrice: number;
  shopName: string;
  language: string;
}

export interface FirebaseFixOfferResult {
  safeOfferTitle: string;
  safeOfferPrice: number;
  profitPerUnit: number;
  explanation: string;
  shareCaption: string;
}

/**
 * Suggests a safe, profitable alternative offer via Firebase AI Logic.
 */
export async function fixOfferWithFirebaseAI(
  input: FirebaseFixOfferInput
): Promise<FirebaseFixOfferResult> {
  const prompt = `Shop "${input.shopName}" proposed "${input.offerTitle}" at ₹${input.currentOfferPrice} (normal ₹${input.originalPrice}, cost ₹${input.costPrice}).
Suggest a safe profitable alternative in ${input.language} keeping currency in ₹ (INR) and safeOfferPrice strictly above ₹${input.costPrice}.
Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "safeOfferTitle": string,
  "safeOfferPrice": number,
  "profitPerUnit": number,
  "explanation": string,
  "shareCaption": string
}`;

  const text = await generateText(prompt);
  return parseJsonResponse<FirebaseFixOfferResult>(text);
}

export interface FirebaseCustomerMessageInput {
  shopName: string;
  segment: string;
  highlightProduct: string;
  language: string;
}

/**
 * Drafts a warm 2-sentence WhatsApp customer message via Firebase AI Logic.
 */
export async function generateCustomerMessageWithFirebaseAI(
  input: FirebaseCustomerMessageInput
): Promise<{ message: string }> {
  const prompt = `Write a warm 2-sentence WhatsApp message from "${input.shopName}" to "${input.segment}" highlighting "${input.highlightProduct}" in ${input.language}.
Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "message": string
}`;

  const text = await generateText(prompt);
  return parseJsonResponse<{ message: string }>(text);
}

export interface FirebaseEnhanceTemplateInput {
  templateTitle: string;
  format: "post" | "reel" | "whatsapp";
  shopName: string;
  businessType: string;
  location: string;
  productName: string;
  priceInr: number;
  language: string;
}

export interface FirebaseEnhanceTemplateResult {
  headline: string;
  caption: string;
  hashtags: string;
  reelHook?: string;
  reelScenes?: string[];
}

/**
 * Tailors a professional post or reel template to the user's real shop and product via Firebase AI Logic.
 */
export async function enhanceTemplateWithFirebaseAI(
  input: FirebaseEnhanceTemplateInput
): Promise<FirebaseEnhanceTemplateResult> {
  const prompt = `You are a social media marketing coach for local business "${input.shopName}" (${input.businessType}${input.location ? ` in ${input.location}` : ""}).
Rewrite the "${input.templateTitle}" ${input.format === "reel" ? "Instagram Reel" : input.format === "post" ? "Instagram Post" : "WhatsApp Status"} template for product "${input.productName}" priced at ₹${input.priceInr} in ${input.language}.
Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "headline": string,
  "caption": string,
  "hashtags": string,
  "reelHook": string,
  "reelScenes": [string, string, string]
}`;

  const text = await generateText(prompt);
  return parseJsonResponse<FirebaseEnhanceTemplateResult>(text);
}

export interface FirebaseAssistantInput {
  question: string;
  currentRoute: string;
  ownerName: string;
  shopName: string;
  businessType: string;
  productCount: number;
  language: string;
}

/**
 * In-app AI Guide helping users understand MarketMate AI screens, templates, Instagram Reels, WhatsApp, and growth tools.
 */
export async function askAppAssistantWithFirebaseAI(
  input: FirebaseAssistantInput
): Promise<string> {
  const prompt = `You are the friendly MarketMate AI Guide inside the MarketMate AI web app.
User: ${input.ownerName}
Business: "${input.shopName}" (${input.businessType}), ${input.productCount} products saved
Current screen: "${input.currentRoute}"
Preferred language: ${input.language}

App capabilities you can guide them to use:
- Templates: ready-to-use professional templates for every business type (New Arrival, Flash Offer, Behind-the-Scenes Reel, Customer Spotlight, Festival Greeting, Stock Alert).
- Instagram Post & Reel Studio: create/edit captions, hashtags, 3-scene Reel scripts, download PNG visual cards, and post directly to Instagram.
- WhatsApp Sharing & Broadcasts: share offers/updates to WhatsApp Status or consented customer lists.
- AI Post & Week Writer (Magic Orb): type or speak any promotion request to generate captions + a 4-post weekly plan.
- AI Photo Analysis (Snap Camera): upload or snap a product photo for instant captions and a poster.
- Safe-Profit Offers: checks discount margins against cost price so the user never loses money.
- Products, Orders, Customers, My Shop & QR: manage catalog, track orders, and share public shop link.

Answer the user's question in 2 to 4 short, clear, step-by-step sentences tailored to their business:
"${input.question}"`;

  return (await generateText(prompt)).trim();
}

export interface FirebaseBrandLogoInput {
  shopName: string;
  businessType: string;
  style: string;
  primaryColor: string;
  accentColor: string;
  tagline?: string;
}

export interface FirebaseBrandLogoResult {
  svgMarkup: string;
  tagline: string;
  palette: [string, string, string];
  instagramBio: string;
}

function sanitizeSvgMarkup(rawSvg: string): string {
  // Strip any script tags or event handlers from model-returned SVG before rendering
  const cleaned = rawSvg
    .trim()
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*["'][^"']*["']/gi, "")
    .replace(/javascript:/gi, "");
  const match = cleaned.match(/<svg[\s\S]*<\/svg>/i);
  return match ? match[0] : "";
}

/**
 * Generates a clean vector SVG business logo, matching palette, and Instagram bio using Gemini 3.5 Flash Lite (free tier).
 */
export async function generateBrandLogoWithFirebaseAI(
  input: FirebaseBrandLogoInput
): Promise<FirebaseBrandLogoResult> {
  const prompt = `Design a clean, modern vector SVG business logo (viewBox="0 0 256 256", flat geometric shapes + monogram/emblem, no external images, no <script>) for:
Business Name: "${input.shopName}"
Category: "${input.businessType}"
Style: "${input.style}"
Primary color: "${input.primaryColor}", Accent color: "${input.accentColor}"
${input.tagline ? `Tagline: "${input.tagline}"` : ""}

Also write a punchy 2-line Instagram bio for this business and a 3-color hex palette.
Return ONLY valid JSON (no markdown fences):
{
  "svgMarkup": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 256 256\\">...</svg>",
  "tagline": string,
  "palette": [string, string, string],
  "instagramBio": string
}`;

  const text = await generateText(prompt);
  const parsed = parseJsonResponse<FirebaseBrandLogoResult>(text);
  return {
    ...parsed,
    svgMarkup: sanitizeSvgMarkup(parsed.svgMarkup || ""),
  };
}

export interface FirebasePromoVisualInput {
  shopName: string;
  businessType: string;
  productName: string;
  priceInr: number;
  aspect: "square" | "reel" | "portrait";
  mood: string;
  language: string;
}

export interface FirebasePromoVisualResult {
  badge: string;
  headline: string;
  subheadline: string;
  cta: string;
  caption: string;
  hashtags: string;
  illustrationSvg: string;
}

/**
 * Generates AI art-directed promotional visual copy + vector artwork via Gemini 3.5 Flash Lite (no cost).
 */
export async function generatePromoVisualWithFirebaseAI(
  input: FirebasePromoVisualInput
): Promise<FirebasePromoVisualResult> {
  const prompt = `You are a creative director for "${input.shopName}" (${input.businessType}).
Create promotional visual copy and a clean decorative SVG emblem/illustration (viewBox="0 0 240 240", flat shapes, no <script>) for:
Product/Topic: "${input.productName}" (₹${input.priceInr})
Format: ${input.aspect}, Mood: ${input.mood}, Language: ${input.language}.

Return ONLY valid JSON (no markdown fences):
{
  "badge": string,
  "headline": string,
  "subheadline": string,
  "cta": string,
  "caption": string,
  "hashtags": string,
  "illustrationSvg": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 240 240\\">...</svg>"
}`;

  const text = await generateText(prompt);
  const parsed = parseJsonResponse<FirebasePromoVisualResult>(text);
  return {
    ...parsed,
    illustrationSvg: sanitizeSvgMarkup(parsed.illustrationSvg || ""),
  };
}

/**
 * Optional raster image generation via Firebase AI Logic (requires Blaze plan if using image models).
 * Returns a data URL if supported, or throws a clear error for callers to fall back to the free SVG/Canvas studio.
 */
export async function generateRasterImageWithFirebaseAI(prompt: string): Promise<string> {
  const imageModel = getGenerativeModel(ai, {
    model: "gemini-2.5-flash-image",
    generationConfig: {
      responseModalities: [ResponseModality.IMAGE],
    },
  });
  const result = await imageModel.generateContent(prompt);
  const inlineDataParts = result.response.inlineDataParts();
  const img = inlineDataParts?.[0]?.inlineData;
  if (!img?.data) {
    throw new Error("No image returned by AI model.");
  }
  return `data:${img.mimeType || "image/png"};base64,${img.data}`;
}

export interface FirebaseAutonomousAgentInput {
  agentName: string;
  goal: string;
  audience: string;
  shopName: string;
  businessType: string;
  location: string;
  products: Array<{ name: string; price: number }>;
  language: string;
}

/**
 * Generates an autonomous scheduled WhatsApp campaign message for an n8n AI Agent via Gemini 3.5 Flash Lite.
 */
export async function generateAutonomousWhatsAppMessageWithFirebaseAI(
  input: FirebaseAutonomousAgentInput
): Promise<string> {
  const catalog = input.products
    .slice(0, 6)
    .map((p) => `${p.name} (₹${p.price})`)
    .join(", ");

  const prompt = `You are the automated WhatsApp AI Agent "${input.agentName}" for "${input.shopName}" (${input.businessType}${
    input.location ? ` in ${input.location}` : ""
  }).
Target segment: ${input.audience}
Agent Goal: ${input.goal}
Catalog: ${catalog || "Today's fresh specials"}
Language: ${input.language}

Write a fresh, warm, ready-to-send 2-to-3 sentence WhatsApp broadcast message with a clear call to action (reply to reserve/order) and currency in ₹. Output ONLY the message text with no quotes or markdown.`;

  return (await generateText(prompt)).trim();
}

export interface FirebaseAnalyticsCoachInput {
  shopName: string;
  businessType: string;
  language: string;
  healthScore: number;
  totalEnquiries: number;
  totalOrders: number;
  totalRevenueInr: number;
  avgMarginPct: number;
  conversionRatePct: number;
  unsafeOfferCount: number;
  whatsappOptedInCount: number;
  topProduct?: { name: string; enquiries: number; marginPct: number } | null;
  hiddenGem?: { name: string; enquiries: number; marginPct: number } | null;
  channelCounts: { whatsapp: number; instagramPosts: number; instagramReels: number };
}

export interface FirebaseAnalyticsCoachResult {
  executiveSummary: string;
  insights: Array<{
    focusArea: string;
    finding: string;
    nextAction: string;
  }>;
}

/**
 * Generates grounded strategic insights and next actions from the shop's live analytics metrics via Gemini 3.5 Flash Lite.
 */
export async function generateAnalyticsCoachWithFirebaseAI(
  input: FirebaseAnalyticsCoachInput
): Promise<FirebaseAnalyticsCoachResult> {
  const prompt = `You are a senior retail growth analyst advising "${input.shopName}" (${input.businessType}).
Respond in ${input.language} using ₹ (INR). Ground EVERY point strictly in these real metrics:
- Health score: ${input.healthScore}/100
- Enquiries: ${input.totalEnquiries}, Orders: ${input.totalOrders} (${input.conversionRatePct}% conversion)
- Revenue: ₹${input.totalRevenueInr}, Avg Catalog Margin: ${input.avgMarginPct}%
- Unsafe loss-making offers: ${input.unsafeOfferCount}
- Opted-in WhatsApp customers: ${input.whatsappOptedInCount}
- Channel posts: ${input.channelCounts.whatsapp} WhatsApp, ${input.channelCounts.instagramPosts} IG Posts, ${input.channelCounts.instagramReels} IG Reels
- Top enquiry driver: ${input.topProduct ? `${input.topProduct.name} (${input.topProduct.enquiries} enquiries, ${input.topProduct.marginPct}% margin)` : "None yet"}
- Under-promoted high-margin item: ${input.hiddenGem ? `${input.hiddenGem.name} (${input.hiddenGem.enquiries} enquiries, ${input.hiddenGem.marginPct}% margin)` : "None"}

Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "executiveSummary": string,
  "insights": [
    { "focusArea": string, "finding": string, "nextAction": string },
    { "focusArea": string, "finding": string, "nextAction": string },
    { "focusArea": string, "finding": string, "nextAction": string }
  ]
}`;

  const text = await generateText(prompt);
  return parseJsonResponse<FirebaseAnalyticsCoachResult>(text);
}

function cleanReadableString(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed === "[object Object]") return "";
  return trimmed;
}

function extractErrorMessage(errObj: unknown, depth = 0): string {
  if (depth > 4 || errObj == null) return "";
  if (typeof errObj === "string") return cleanReadableString(errObj);

  if (errObj instanceof Error) {
    const direct = cleanReadableString(errObj.message);
    if (direct) return direct;
  }

  if (typeof errObj === "object") {
    const record = errObj as Record<string, unknown>;
    const candidate =
      cleanReadableString(record.message) ||
      extractErrorMessage(record.error, depth + 1) ||
      extractErrorMessage(record.cause, depth + 1) ||
      extractErrorMessage(record.customErrorData, depth + 1) ||
      cleanReadableString(record.statusText);
    if (candidate) return candidate;

    try {
      const json = JSON.stringify(record);
      if (json && json !== "{}") return json;
    } catch {
      // ignore circular JSON errors
    }
  }
  return "";
}

/**
 * Formats any Firebase AI, network, or structured object error into a clean human-readable message.
 */
export function formatFirebaseAiError(err: unknown): string {
  const rawCode =
    typeof err === "object" && err !== null && "code" in err
      ? (err as { code?: unknown }).code
      : undefined;
  const code = typeof rawCode === "string" || typeof rawCode === "number" ? String(rawCode) : "";
  const raw =
    extractErrorMessage(err) ||
    cleanReadableString(typeof err === "string" ? err : "") ||
    "Could not connect to AI right now. Please try again.";

  if (
    code.includes("api-not-enabled") ||
    raw.includes("api-not-enabled") ||
    raw.includes("PERMISSION_DENIED") ||
    raw.includes("403")
  ) {
    return "Firebase AI Logic is not enabled in the Firebase Console yet. Open AI Services > AI Logic > Get started (Gemini Developer API).";
  }
  if (raw.includes("appCheck") || raw.includes("AppCheck")) {
    return "Firebase App Check blocked the browser AI request. Register a localhost debug token in Firebase Console > App Check.";
  }
  if (raw.includes("Quota") || raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return "AI rate limit reached. Please wait a few seconds and tap Try again.";
  }
  return code && !raw.includes(code) ? `${raw} (${code})` : raw;
}

/**
 * Runs a Firebase AI Logic request first and falls back to the Express endpoint only if needed.
 * Preserves the Firebase AI error if the backend fallback is unconfigured.
 */
export async function runFirebaseAiWithServerFallback<T>(
  firebaseCall: () => Promise<T>,
  endpoint: string,
  body: unknown
): Promise<T> {
  let firebaseError: unknown;
  try {
    return await firebaseCall();
  } catch (err) {
    firebaseError = err;
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as
      | (T & { error?: unknown; message?: unknown })
      | null;
    if (!res.ok || !json) {
      const msg =
        extractErrorMessage(json?.error) ||
        cleanReadableString(json?.message) ||
        `Server AI request failed (${res.status})`;
      throw new Error(msg);
    }
    return json;
  } catch (fallbackErr) {
    const fallbackMsg =
      extractErrorMessage(fallbackErr) || formatFirebaseAiError(firebaseError);
    if (fallbackMsg.includes("GEMINI_API_KEY") || fallbackMsg === "Server AI request failed (500)") {
      throw new Error(formatFirebaseAiError(firebaseError));
    }
    throw new Error(fallbackMsg || formatFirebaseAiError(firebaseError));
  }
}

export interface FirebaseTailoredCampaignInput {
  shopName: string;
  businessType: string;
  location: string;
  language: string;
  productName: string;
  priceInr: number;
  targetAudience: string;
  goal: string;
  channelFocus: "Omnichannel" | "WhatsApp" | "Instagram";
  days: number;
}

export interface FirebaseTailoredCampaignPost {
  dayLabel: string;
  channel: "WhatsApp" | "Instagram";
  bestTime: string;
  title: string;
  caption: string;
}

/**
 * Generates a multi-day marketing campaign tailored to a specific product and target audience.
 */
export async function generateTailoredCampaignWithFirebaseAI(
  input: FirebaseTailoredCampaignInput
): Promise<{ posts: FirebaseTailoredCampaignPost[] }> {
  const prompt = `You are MarketMate AI, a practical digital marketing strategist for small business "${input.shopName}" (${input.businessType}${
    input.location ? ` in ${input.location}` : ""
  }).
Create a ${input.days}-day marketing campaign in ${input.language} using ₹ (INR).
Product/Service: ${input.productName} (₹${input.priceInr})
Target Customer Group: ${input.targetAudience}
Campaign Goal: ${input.goal}
Channel Focus: ${input.channelFocus}

Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "posts": [
    {
      "dayLabel": "Day 1 • Launch Hook",
      "channel": "WhatsApp" | "Instagram",
      "bestTime": "10:30 AM",
      "title": string,
      "caption": string
    }
  ]
}`;

  const text = await generateText(prompt);
  return parseJsonResponse<{ posts: FirebaseTailoredCampaignPost[] }>(text);
}

export interface FirebaseDiscoveredSegment {
  name: string;
  description: string;
  bestChannel: "WhatsApp" | "Instagram";
  bestTime: string;
  recommendedOffer: string;
  messageAngle: string;
}

/**
 * Identifies high-potential local customer groups for a small business.
 */
export async function discoverCustomerSegmentsWithFirebaseAI(input: {
  shopName: string;
  businessType: string;
  location: string;
  whatYouSell: string;
  language: string;
}): Promise<{ segments: FirebaseDiscoveredSegment[] }> {
  const prompt = `You are MarketMate AI helping "${input.shopName}" (${input.businessType}${
    input.location ? ` in ${input.location}` : ""
  }) selling "${input.whatYouSell}".
Identify 3 distinct, realistic local customer groups they can market to in ${input.language}.
Return ONLY valid JSON (no markdown fences):
{
  "segments": [
    {
      "name": string,
      "description": string,
      "bestChannel": "WhatsApp" | "Instagram",
      "bestTime": string,
      "recommendedOffer": string,
      "messageAngle": string
    }
  ]
}`;

  const text = await generateText(prompt);
  return parseJsonResponse<{ segments: FirebaseDiscoveredSegment[] }>(text);
}

/**
 * Suggests concrete marketing improvements based on logged campaign results.
 */
export async function analyzeCampaignResultsWithFirebaseAI(input: {
  shopName: string;
  language: string;
  results: Array<{
    campaignTitle: string;
    channel: string;
    targetAudience: string;
    impressions: number;
    enquiries: number;
    orders: number;
    revenueInr: number;
    spendInr: number;
  }>;
}): Promise<{
  summary: string;
  improvements: Array<{ title: string; rationale: string; nextAction: string }>;
}> {
  const prompt = `You are MarketMate AI reviewing campaign results for "${input.shopName}" in ${input.language} (₹ INR).
Campaign results:
${input.results
  .map(
    (r) =>
      `- ${r.campaignTitle} (${r.channel}, audience: ${r.targetAudience}): ${r.impressions} views, ${r.enquiries} enquiries, ${r.orders} orders, ₹${r.revenueInr} revenue, ₹${r.spendInr} spend`
  )
  .join("\n")}

Return ONLY valid JSON (no markdown fences):
{
  "summary": string,
  "improvements": [
    { "title": string, "rationale": string, "nextAction": string }
  ]
}`;

  const text = await generateText(prompt);
  return parseJsonResponse(text);
}
