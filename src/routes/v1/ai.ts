import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { ID_PATTERN } from "../../config/constants";
import { requireAuthenticatedUser, validateRequest } from "../../middleware";
import type { DomainRepositories } from "../../repositories";
import type { AiWorkflowService } from "../../services";
import { okResponse } from "../../types/api";
import { CONTENT_TYPES } from "../../types/domain";
import { marketingChannelSchema } from "../../types/schemas";
import { asyncHandler } from "./asyncHandler";

const bidParams = z.object({
  bid: z.string().regex(ID_PATTERN, "Invalid business ID."),
});

const magicCommandBody = z
  .object({
    command: z.string().trim().min(2).max(500),
    confirmed: z.boolean().optional(),
  })
  .strict();

const snapBody = z
  .object({
    imageBase64: z.string().min(20).max(6_500_000),
    imageMimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    ownerHint: z.string().trim().max(240).optional(),
    saveProduct: z.boolean().optional(),
    generatePoster: z.boolean().optional(),
  })
  .strict();

const generateContentBody = z
  .object({
    productId: z.string().regex(ID_PATTERN).optional(),
    platform: marketingChannelSchema,
    type: z.enum(CONTENT_TYPES),
    topic: z.string().trim().min(2).max(400),
  })
  .strict();

const generatePosterBody = z
  .object({
    headline: z.string().trim().min(2).max(80),
    tagline: z.string().trim().min(2).max(160),
    productId: z.string().regex(ID_PATTERN).optional(),
  })
  .strict();

const campaignPlanBody = z
  .object({
    objective: z.string().trim().min(3).max(240),
    days: z.number().int().min(2).max(14).default(5),
    channels: z.array(marketingChannelSchema).max(6).optional(),
  })
  .strict();

const ledgerScanBody = z
  .object({
    imageBase64: z.string().min(20).max(6_500_000),
    imageMimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    saveEntries: z.boolean().optional(),
  })
  .strict();

export function createAiRouter(deps: {
  repos: DomainRepositories;
  aiWorkflow: AiWorkflowService;
  requireAuth: RequestHandler;
  aiRateLimiter: RequestHandler;
}): Router {
  const router = Router();
  const guard = [deps.requireAuth, deps.aiRateLimiter];

  router.post(
    "/v1/businesses/:bid/ai/command",
    ...guard,
    validateRequest({ params: bidParams, body: magicCommandBody }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const body = req.body as z.infer<typeof magicCommandBody>;
      const result = await deps.aiWorkflow.runMagicCommand({
        ownerId: user.uid,
        businessId: String(req.params.bid),
        command: body.command,
        confirmed: body.confirmed,
      });
      res.status(200).json(okResponse(result, result.warnings));
    })
  );

  router.post(
    "/v1/businesses/:bid/ai/snap",
    ...guard,
    validateRequest({ params: bidParams, body: snapBody }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const body = req.body as z.infer<typeof snapBody>;
      const result = await deps.aiWorkflow.runSnapToMarketing({
        ownerId: user.uid,
        businessId: String(req.params.bid),
        ...body,
      });
      res.status(200).json(okResponse(result, result.warnings));
    })
  );

  router.post(
    "/v1/businesses/:bid/ai/content",
    ...guard,
    validateRequest({ params: bidParams, body: generateContentBody }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const body = req.body as z.infer<typeof generateContentBody>;
      const result = await deps.aiWorkflow.generateContent({
        ownerId: user.uid,
        businessId: String(req.params.bid),
        ...body,
      });
      res.status(201).json(okResponse({ contentItem: result.contentItem }, result.warnings));
    })
  );

  router.post(
    "/v1/businesses/:bid/ai/poster",
    ...guard,
    validateRequest({ params: bidParams, body: generatePosterBody }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const body = req.body as z.infer<typeof generatePosterBody>;
      const result = await deps.aiWorkflow.generatePoster({
        ownerId: user.uid,
        businessId: String(req.params.bid),
        ...body,
      });
      res.status(200).json(okResponse({ imageDataUrl: result.imageDataUrl }, result.warnings));
    })
  );

  router.post(
    "/v1/businesses/:bid/ai/campaign-plan",
    ...guard,
    validateRequest({ params: bidParams, body: campaignPlanBody }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const body = req.body as z.infer<typeof campaignPlanBody>;
      const result = await deps.aiWorkflow.generateCampaignPlan({
        ownerId: user.uid,
        businessId: String(req.params.bid),
        ...body,
      });
      res.status(201).json(okResponse({ campaign: result.campaign }, result.warnings));
    })
  );

  router.post(
    "/v1/businesses/:bid/ai/ledger-scan",
    ...guard,
    validateRequest({ params: bidParams, body: ledgerScanBody }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const body = req.body as z.infer<typeof ledgerScanBody>;
      const result = await deps.aiWorkflow.scanLedgerAndSaveSales({
        ownerId: user.uid,
        businessId: String(req.params.bid),
        ...body,
      });
      res.status(200).json(okResponse(result, result.warnings));
    })
  );

  router.post(
    "/v1/businesses/:bid/ai/local-events",
    ...guard,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const result = await deps.aiWorkflow.discoverAndSaveLocalEvents({
        ownerId: user.uid,
        businessId: String(req.params.bid),
      });
      res.status(200).json(okResponse({ events: result.events }, result.warnings));
    })
  );

  router.get(
    "/v1/businesses/:bid/ai/runs",
    deps.requireAuth,
    validateRequest({ params: bidParams }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const runs = await deps.repos.agentRuns.list(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ runs }));
    })
  );

  return router;
}
