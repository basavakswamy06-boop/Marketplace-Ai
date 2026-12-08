import { Router, type RequestHandler } from "express";
import { z } from "zod";
import {
  confirmCustomPackDraft,
  generateCustomPackDraft,
  getBusinessPack,
  isValidBusinessPackId,
  listBusinessPacks,
} from "../../packs";
import {
  assertHumanSubmission,
  requireAuthenticatedUser,
  validateRequest,
  type FraudShield,
} from "../../middleware";
import type { BusinessService, QuotaService } from "../../services";
import { okResponse } from "../../types/api";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../types/errors";
import { slugSchema } from "../../types/schemas";
import { asyncHandler } from "./asyncHandler";

const otherPackDraftBodySchema = z
  .object({
    description: z.string().trim().min(10).max(600),
    city: z.string().trim().max(80).optional(),
    language: z.string().trim().max(32).optional(),
  })
  .strict();

const publicProductSchema = z.object({
  id: z.string().trim().min(1).max(128),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(300).optional().default(""),
  price: z.number().min(0).max(1_000_000),
  imageUrl: z.string().trim().max(500).optional(),
  emoji: z.string().trim().max(16).optional().default("✨"),
  inStock: z.boolean().default(true),
});

const publicStorefrontSyncSchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(1).max(120),
  type: z.string().trim().min(1).max(80),
  area: z.string().trim().max(120).optional(),
  description: z.string().trim().max(300).optional(),
  timings: z.string().trim().max(120).optional(),
  isOpen: z.boolean(),
  quickStatus: z.enum(["open", "sold-out", "special"]).optional(),
  specialToday: z.string().trim().max(200).optional(),
  loyaltyRule: z.string().trim().max(200).optional(),
  whatsappNumber: z.string().trim().max(24).optional(),
  upiId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/, "Invalid UPI ID format.")
    .optional(),
  customUpiQrUrl: z
    .string()
    .trim()
    .regex(
      /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]{32,94000}$/,
      "Custom UPI QR must be a verified raster PNG, JPEG, or WebP image under 94KB."
    )
    .optional(),
  avatarUrl: z.string().trim().max(500).optional(),
  products: z.array(publicProductSchema).max(100),
}).strict();

const publicOrderItemSchema = z
  .object({
    productId: z.string().trim().min(1).max(128),
    qty: z.number().int().min(1).max(50),
  })
  .strict();

const publicOrderBodySchema = z
  .object({
    id: z.string().trim().min(1).max(128).optional(),
    customerName: z.string().trim().min(1).max(100),
    customerPhone: z
      .string()
      .trim()
      .regex(/^[+\d\s\-()]{6,24}$/, "Invalid customer phone format.")
      .optional(),
    summary: z.string().trim().min(1).max(400),
    totalInr: z.number().positive().max(500_000),
    paymentMethod: z.enum(["UPI", "Pay at Shop", "WhatsApp"]),
    items: z.array(publicOrderItemSchema).min(1).max(40).optional(),
    website: z.string().max(120).optional(), // anti-bot honeypot field (must stay empty)
    clientRenderedAt: z.number().finite().optional(),
  })
  .strict();

type SyncedStorefront = z.infer<typeof publicStorefrontSyncSchema> & { updatedAt: string };
interface RecordedPublicOrder {
  id: string;
  slug: string;
  customerName: string;
  customerPhone?: string;
  summary: string;
  totalInr: number;
  status: "New";
  paymentMethod: "UPI" | "Pay at Shop" | "WhatsApp";
  source: "qr_storefront";
  createdAt: string;
}

export function createPacksAndPublicRouter(deps: {
  geminiApiKey?: string;
  requireAuth: RequestHandler;
  aiRateLimiter: RequestHandler;
  publicShopRateLimiter: RequestHandler;
  fraudShield?: FraudShield;
  businessService: BusinessService;
  quotaService: QuotaService;
}): Router {
  const router = Router();
  const liveStorefronts = new Map<string, SyncedStorefront>();
  const slugOwners = new Map<string, string>();
  const livePublicOrders = new Map<string, RecordedPublicOrder[]>();

  // Public business pack catalog
  router.get("/v1/packs", (_req, res) => {
    res.status(200).json(okResponse({ packs: listBusinessPacks() }));
  });

  router.get("/v1/packs/:packId", (req, res) => {
    const packId = String(req.params.packId ?? "");
    if (!isValidBusinessPackId(packId)) {
      throw new NotFoundError("Business pack not found.");
    }
    res.status(200).json(okResponse({ pack: getBusinessPack(packId) }));
  });

  // AI-generated custom pack draft for packId === "other"
  router.post(
    "/v1/packs/other/draft",
    deps.requireAuth,
    deps.aiRateLimiter,
    validateRequest({ body: otherPackDraftBodySchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      await deps.quotaService.consume(user.uid, "textCalls");
      const body = req.body as z.infer<typeof otherPackDraftBodySchema>;
      const result = await generateCustomPackDraft(body, {
        apiKey: deps.geminiApiKey,
      });
      res.status(200).json(okResponse({ draft: result.draft }, result.warnings));
    })
  );

  // Confirm an owner-reviewed custom pack draft
  router.post(
    "/v1/packs/other/confirm",
    deps.requireAuth,
    asyncHandler(async (req, res) => {
      requireAuthenticatedUser(req);
      const confirmed = confirmCustomPackDraft(req.body);
      res.status(200).json(okResponse({ customPack: confirmed }));
    })
  );

  async function findPublicShop(slug: string) {
    try {
      return await deps.businessService.getPublicShopBySlug(slug);
    } catch {
      const synced = liveStorefronts.get(slug);
      if (synced) return synced;
      throw new NotFoundError("Shop page not found.");
    }
  }

  // Public shop page snapshot (reads ONLY publicShops/{slug}; NEVER private collections)
  router.get(
    ["/v1/public/shops/:slug", "/public/shops/:slug"],
    deps.publicShopRateLimiter,
    validateRequest({ params: z.object({ slug: slugSchema }) }),
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug);
      const shop = await findPublicShop(slug);
      res.status(200).json(okResponse({ shop }));
    })
  );

  // Sync sanitized storefront cache from the authenticated owner workspace (prevents slug/UPI hijacking)
  router.post(
    ["/v1/public/shops/:slug/sync", "/public/shops/:slug/sync"],
    deps.requireAuth,
    deps.publicShopRateLimiter,
    validateRequest({
      params: z.object({ slug: slugSchema }),
      body: publicStorefrontSyncSchema,
    }),
    asyncHandler(async (req, res) => {
      const authUser = requireAuthenticatedUser(req);
      const slug = String(req.params.slug);
      const existingOwner = slugOwners.get(slug);
      if (existingOwner && existingOwner !== authUser.uid) {
        deps.fraudShield?.recordStrike(req, `slug_hijack_attempt:${slug}`, 3);
        throw new ForbiddenError("You do not own this storefront slug.");
      }

      const body = req.body as z.infer<typeof publicStorefrontSyncSchema>;
      slugOwners.set(slug, authUser.uid);
      const record: SyncedStorefront = {
        ...body,
        slug,
        updatedAt: new Date().toISOString(),
      };
      liveStorefronts.set(slug, record);
      res.status(200).json(okResponse({ shop: record }));
    })
  );

  // Public customer order endpoint for walk-in QR storefronts (anti-bot + anti-price-tampering)
  router.post(
    ["/v1/public/shops/:slug/orders", "/public/shops/:slug/orders"],
    deps.publicShopRateLimiter,
    validateRequest({
      params: z.object({ slug: slugSchema }),
      body: publicOrderBodySchema,
    }),
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug);
      const body = req.body as z.infer<typeof publicOrderBodySchema>;
      assertHumanSubmission(
        req,
        { website: body.website, clientRenderedAt: body.clientRenderedAt },
        deps.fraudShield
      );

      const shop = await findPublicShop(slug);

      // Recompute authoritative order total from published catalog prices to block price tampering fraud
      let authoritativeTotal = body.totalInr;
      if (body.items && body.items.length > 0) {
        let computed = 0;
        for (const item of body.items) {
          const catalogItem = shop.products.find((p) => p.id === item.productId);
          if (!catalogItem) {
            throw new BadRequestError(`Unknown catalog item "${item.productId}".`);
          }
          const unavailable =
            ("inStock" in catalogItem && catalogItem.inStock === false) ||
            ("soldOut" in catalogItem && catalogItem.soldOut === true);
          if (unavailable) {
            throw new BadRequestError(`Item "${catalogItem.name}" is currently out of stock.`);
          }
          const unitPrice = typeof catalogItem.price === "number" ? catalogItem.price : 0;
          computed += unitPrice * item.qty;
        }
        if (Math.abs(computed - body.totalInr) > 0.01) {
          deps.fraudShield?.recordStrike(req, `price_tamper:${slug}`, 3);
          throw new BadRequestError("Order total mismatch detected. Please refresh the menu and retry.");
        }
        authoritativeTotal = computed;
      }

      const orderId = body.id || `qr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const order: RecordedPublicOrder = {
        id: orderId,
        slug,
        customerName: body.customerName,
        ...(body.customerPhone ? { customerPhone: body.customerPhone } : {}),
        summary: body.summary,
        totalInr: authoritativeTotal,
        status: "New",
        paymentMethod: body.paymentMethod,
        source: "qr_storefront",
        createdAt: new Date().toISOString(),
      };

      const existing = livePublicOrders.get(slug) ?? [];
      livePublicOrders.set(slug, [order, ...existing].slice(0, 100));

      const upiId = "upiId" in shop && typeof shop.upiId === "string" ? shop.upiId : undefined;
      const upiPaymentUri = upiId
        ? `upi://pay?${new URLSearchParams({
            pa: upiId,
            pn: shop.name,
            am: authoritativeTotal.toFixed(2),
            cu: "INR",
            tn: `Order ${orderId.slice(-6)}`,
          }).toString()}`
        : undefined;

      res.status(201).json(okResponse({ order, upiPaymentUri }));
    })
  );

  return router;
}
