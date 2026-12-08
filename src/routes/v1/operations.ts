import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { ID_PATTERN } from "../../config/constants";
import { requireAuthenticatedUser, validateRequest } from "../../middleware";
import type { DomainRepositories } from "../../repositories";
import type { OperationsService } from "../../services";
import { okResponse } from "../../types/api";
import { ORDER_STATUSES } from "../../types/domain";
import {
  campaignCreateSchema,
  campaignResultCreateSchema,
  contentItemCreateSchema,
  customerCreateSchema,
  isoDateOnlySchema,
  offerTypeSchema,
  orderCreateSchema,
  productCreateSchema,
  saleCreateSchema,
  segmentCreateSchema,
  subscriptionCreateSchema,
} from "../../types/schemas";
import { asyncHandler } from "./asyncHandler";

const bidParams = z.object({
  bid: z.string().regex(ID_PATTERN, "Invalid business ID."),
});

const bidItemParams = z.object({
  bid: z.string().regex(ID_PATTERN, "Invalid business ID."),
  id: z.string().regex(ID_PATTERN, "Invalid document ID."),
});

const bidCustomerParams = z.object({
  bid: z.string().regex(ID_PATTERN, "Invalid business ID."),
  customerId: z.string().regex(ID_PATTERN, "Invalid customer ID."),
});

const offerPreviewBodySchema = z
  .object({
    productId: z.string().regex(ID_PATTERN),
    offerType: offerTypeSchema,
    discountValue: z.number().min(0).max(1_000_000),
    discountMode: z.enum(["percent", "flat"]).optional(),
  })
  .strict();

const offerCreateBodySchema = z
  .object({
    productId: z.string().regex(ID_PATTERN),
    segmentId: z.string().regex(ID_PATTERN).optional(),
    type: offerTypeSchema,
    title: z.string().trim().max(120).optional(),
    discountValue: z.number().min(0).max(1_000_000),
    discountMode: z.enum(["percent", "flat"]).optional(),
    validFrom: isoDateOnlySchema,
    validTo: isoDateOnlySchema,
    status: z.enum(["draft", "active", "paused", "expired"]).optional(),
  })
  .strict();

const orderStatusPatchSchema = z
  .object({
    status: z.enum(ORDER_STATUSES),
  })
  .strict();

const stampBodySchema = z
  .object({
    stampsToAdd: z.number().int().min(1).max(20).optional(),
    target: z.number().int().min(1).max(100).optional(),
    reward: z.string().trim().min(2).max(160).optional(),
  })
  .strict();

export function createOperationsRouter(deps: {
  repos: DomainRepositories;
  ops: OperationsService;
  requireAuth: RequestHandler;
  userRateLimiter: RequestHandler;
}): Router {
  const router = Router();
  const guard = [deps.requireAuth, deps.userRateLimiter];

  // ---- Products ----
  router.get(
    "/v1/businesses/:bid/products",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const products = await deps.ops.listProducts(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ products }));
    })
  );

  router.post(
    "/v1/businesses/:bid/products",
    ...guard,
    validateRequest({ params: bidParams, body: productCreateSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const product = await deps.ops.createProduct(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof productCreateSchema>
      );
      res.status(201).json(okResponse({ product }));
    })
  );

  router.patch(
    "/v1/businesses/:bid/products/:id",
    ...guard,
    validateRequest({ params: bidItemParams, body: productCreateSchema.partial().strict() }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const product = await deps.ops.updateProduct(
        user.uid,
        String(req.params.bid),
        String(req.params.id),
        req.body as Partial<z.infer<typeof productCreateSchema>>
      );
      res.status(200).json(okResponse({ product }));
    })
  );

  router.delete(
    "/v1/businesses/:bid/products/:id",
    ...guard,
    validateRequest({ params: bidItemParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      await deps.ops.deleteProduct(user.uid, String(req.params.bid), String(req.params.id));
      res.status(200).json(okResponse({ deleted: true }));
    })
  );

  // ---- Content Items (with Trust Guard) ----
  router.get(
    "/v1/businesses/:bid/content",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const items = await deps.repos.contentItems.list(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ items }));
    })
  );

  router.post(
    "/v1/businesses/:bid/content",
    ...guard,
    validateRequest({ params: bidParams, body: contentItemCreateSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const { content, warnings } = await deps.ops.createContentItem(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof contentItemCreateSchema>
      );
      res.status(201).json(okResponse({ content }, warnings));
    })
  );

  router.patch(
    "/v1/businesses/:bid/content/:id",
    ...guard,
    validateRequest({ params: bidItemParams, body: contentItemCreateSchema.partial().strict() }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const content = await deps.repos.contentItems.update(
        user.uid,
        String(req.params.bid),
        String(req.params.id),
        req.body as Partial<z.infer<typeof contentItemCreateSchema>>
      );
      res.status(200).json(okResponse({ content }));
    })
  );

  // ---- Campaigns & Results ----
  router.get(
    "/v1/businesses/:bid/campaigns",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const campaigns = await deps.repos.campaigns.list(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ campaigns }));
    })
  );

  router.post(
    "/v1/businesses/:bid/campaigns",
    ...guard,
    validateRequest({ params: bidParams, body: campaignCreateSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const campaign = await deps.repos.campaigns.create(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof campaignCreateSchema>
      );
      res.status(201).json(okResponse({ campaign }));
    })
  );

  router.get(
    "/v1/businesses/:bid/campaigns/:id/results",
    ...guard,
    validateRequest({ params: bidItemParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const perf = await deps.ops.getCampaignPerformance(
        user.uid,
        String(req.params.bid),
        String(req.params.id)
      );
      res.status(200).json(okResponse(perf));
    })
  );

  router.post(
    "/v1/businesses/:bid/campaigns/:id/results",
    ...guard,
    validateRequest({
      params: bidItemParams,
      body: campaignResultCreateSchema.omit({ campaignId: true }).strict(),
    }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const body = req.body as Omit<z.infer<typeof campaignResultCreateSchema>, "campaignId">;
      const result = await deps.repos.campaignResults.create(
        user.uid,
        String(req.params.bid),
        { ...body, campaignId: String(req.params.id) }
      );
      res.status(201).json(okResponse({ result }));
    })
  );

  // ---- Segments ----
  router.get(
    "/v1/businesses/:bid/segments",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const segments = await deps.repos.segments.list(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ segments }));
    })
  );

  router.post(
    "/v1/businesses/:bid/segments",
    ...guard,
    validateRequest({ params: bidParams, body: segmentCreateSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const segment = await deps.repos.segments.create(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof segmentCreateSchema>
      );
      res.status(201).json(okResponse({ segment }));
    })
  );

  router.post(
    "/v1/businesses/:bid/segments/refresh",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const segments = await deps.ops.refreshSegments(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ segments }));
    })
  );

  // ---- Offers & Margin Guard ----
  router.get(
    "/v1/businesses/:bid/offers",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const offers = await deps.repos.offers.list(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ offers }));
    })
  );

  router.post(
    "/v1/businesses/:bid/offers/preview",
    ...guard,
    validateRequest({ params: bidParams, body: offerPreviewBodySchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const preview = await deps.ops.previewOffer(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof offerPreviewBodySchema>
      );
      const warnings = preview.pricing.marginWarning
        ? [{ code: "MARGIN_GUARD", message: preview.pricing.marginWarning }]
        : [];
      res.status(200).json(okResponse(preview, warnings));
    })
  );

  router.post(
    "/v1/businesses/:bid/offers",
    ...guard,
    validateRequest({ params: bidParams, body: offerCreateBodySchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const result = await deps.ops.createOffer(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof offerCreateBodySchema>
      );
      res.status(201).json(okResponse({ offer: result.offer, pricing: result.pricing }, result.warnings));
    })
  );

  // ---- Customers ----
  router.get(
    "/v1/businesses/:bid/customers",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const customers = await deps.ops.listCustomers(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ customers }));
    })
  );

  router.post(
    "/v1/businesses/:bid/customers",
    ...guard,
    validateRequest({ params: bidParams, body: customerCreateSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const customer = await deps.repos.customers.create(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof customerCreateSchema>
      );
      res.status(201).json(okResponse({ customer }));
    })
  );

  // ---- Orders ----
  router.get(
    "/v1/businesses/:bid/orders",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const orders = await deps.repos.orders.list(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ orders }));
    })
  );

  router.post(
    "/v1/businesses/:bid/orders",
    ...guard,
    validateRequest({ params: bidParams, body: orderCreateSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const order = await deps.ops.createOrder(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof orderCreateSchema>
      );
      res.status(201).json(okResponse({ order }));
    })
  );

  router.patch(
    "/v1/businesses/:bid/orders/:id",
    ...guard,
    validateRequest({ params: bidItemParams, body: orderStatusPatchSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const body = req.body as z.infer<typeof orderStatusPatchSchema>;
      const order = await deps.ops.updateOrderStatus(
        user.uid,
        String(req.params.bid),
        String(req.params.id),
        body.status
      );
      res.status(200).json(okResponse({ order }));
    })
  );

  // ---- Loyalty Stamps ----
  router.get(
    "/v1/businesses/:bid/loyalty",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const cards = await deps.repos.loyalty.list(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ cards }));
    })
  );

  router.post(
    "/v1/businesses/:bid/loyalty/:customerId/stamp",
    ...guard,
    validateRequest({ params: bidCustomerParams, body: stampBodySchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const card = await deps.ops.addLoyaltyStamp(
        user.uid,
        String(req.params.bid),
        String(req.params.customerId),
        req.body as z.infer<typeof stampBodySchema>
      );
      res.status(200).json(okResponse({ loyalty: card }));
    })
  );

  router.post(
    "/v1/businesses/:bid/loyalty/:customerId/redeem",
    ...guard,
    validateRequest({ params: bidCustomerParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const card = await deps.ops.redeemLoyaltyReward(
        user.uid,
        String(req.params.bid),
        String(req.params.customerId)
      );
      res.status(200).json(okResponse({ loyalty: card }));
    })
  );

  // ---- Subscriptions ----
  router.get(
    "/v1/businesses/:bid/subscriptions",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const subscriptions = await deps.ops.listSubscriptions(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ subscriptions }));
    })
  );

  router.post(
    "/v1/businesses/:bid/subscriptions",
    ...guard,
    validateRequest({ params: bidParams, body: subscriptionCreateSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const subscription = await deps.repos.subscriptions.create(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof subscriptionCreateSchema>
      );
      res.status(201).json(okResponse({ subscription }));
    })
  );

  router.patch(
    "/v1/businesses/:bid/subscriptions/:id",
    ...guard,
    validateRequest({
      params: bidItemParams,
      body: subscriptionCreateSchema.partial().strict(),
    }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const subscription = await deps.repos.subscriptions.update(
        user.uid,
        String(req.params.bid),
        String(req.params.id),
        req.body as Partial<z.infer<typeof subscriptionCreateSchema>>
      );
      res.status(200).json(okResponse({ subscription }));
    })
  );

  // ---- Sales & Insights ----
  router.get(
    "/v1/businesses/:bid/sales",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const sales = await deps.ops.listSales(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ sales }));
    })
  );

  router.post(
    "/v1/businesses/:bid/sales",
    ...guard,
    validateRequest({ params: bidParams, body: saleCreateSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const sale = await deps.repos.sales.create(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof saleCreateSchema>
      );
      res.status(201).json(okResponse({ sale }));
    })
  );

  router.get(
    "/v1/businesses/:bid/insights",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const data = await deps.ops.getInsightsAndSummary(user.uid, String(req.params.bid));
      res.status(200).json(okResponse(data));
    })
  );

  return router;
}
