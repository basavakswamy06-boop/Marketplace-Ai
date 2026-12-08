import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { ID_PATTERN } from "../../config/constants";
import type { AppConfig } from "../../config/env";
import { requireAuthenticatedUser, validateRequest } from "../../middleware";
import type { DomainRepositories } from "../../repositories";
import type { BusinessService, QuotaService } from "../../services";
import { okResponse } from "../../types/api";
import { ForbiddenError } from "../../types/errors";
import { businessCreateSchema, userProfilePatchSchema } from "../../types/schemas";
import { asyncHandler } from "./asyncHandler";

const bidParamSchema = z.object({
  bid: z.string().regex(ID_PATTERN, "Invalid business ID."),
});

const createBusinessRequestSchema = businessCreateSchema.extend({
  seedSampleProducts: z.boolean().optional(),
});

const updateBusinessRequestSchema = businessCreateSchema.partial().strict();

const updatePlanRequestSchema = z
  .object({
    plan: z.enum(["free", "starter", "growth"]),
    billingCycle: z.enum(["monthly", "annual"]).optional(),
  })
  .strict();

export function createUsersAndBusinessesRouter(deps: {
  config?: AppConfig;
  repos: DomainRepositories;
  businessService: BusinessService;
  quotaService: QuotaService;
  requireAuth: RequestHandler;
  userRateLimiter: RequestHandler;
}): Router {
  const router = Router();
  const guard = [deps.requireAuth, deps.userRateLimiter];

  // ---- User Profile & Usage ----
  router.get(
    "/v1/users/me",
    ...guard,
    asyncHandler(async (req, res) => {
      const authUser = requireAuthenticatedUser(req);
      const profile = await deps.repos.users.ensureUser(authUser.uid, {
        displayName: authUser.email?.split("@")[0] ?? "Shop Owner",
        language: "English",
        phone: authUser.phoneNumber,
      });
      res.status(200).json(okResponse({ user: profile }));
    })
  );

  router.patch(
    "/v1/users/me",
    ...guard,
    validateRequest({ body: userProfilePatchSchema }),
    asyncHandler(async (req, res) => {
      const authUser = requireAuthenticatedUser(req);
      await deps.repos.users.ensureUser(authUser.uid, {
        displayName: authUser.email?.split("@")[0] ?? "Shop Owner",
        language: "English",
      });
      const updated = await deps.repos.users.updateProfile(
        authUser.uid,
        req.body as z.infer<typeof userProfilePatchSchema>
      );
      res.status(200).json(okResponse({ user: updated }));
    })
  );

  router.post(
    "/v1/users/me/plan",
    ...guard,
    validateRequest({ body: updatePlanRequestSchema }),
    asyncHandler(async (req, res) => {
      const authUser = requireAuthenticatedUser(req);
      if (deps.config?.isProduction) {
        throw new ForbiddenError(
          "Direct client plan switching is disabled in production; verified payment webhook is required."
        );
      }
      await deps.repos.users.ensureUser(authUser.uid, {
        displayName: authUser.email?.split("@")[0] ?? "Shop Owner",
        language: "English",
      });
      const { plan } = req.body as z.infer<typeof updatePlanRequestSchema>;
      const updated = await deps.repos.users.setPlanServerOnly(authUser.uid, plan);
      res.status(200).json(okResponse({ user: updated }));
    })
  );

  router.get(
    "/v1/users/me/usage",
    ...guard,
    asyncHandler(async (req, res) => {
      const authUser = requireAuthenticatedUser(req);
      const summary = await deps.quotaService.getSummary(authUser.uid);
      res.status(200).json(okResponse(summary));
    })
  );

  // ---- Businesses ----
  router.get(
    "/v1/businesses",
    ...guard,
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const businesses = await deps.businessService.listForOwner(user.uid);
      res.status(200).json(okResponse({ businesses }));
    })
  );

  router.post(
    "/v1/businesses",
    ...guard,
    validateRequest({ body: createBusinessRequestSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const { seedSampleProducts, ...payload } = req.body as z.infer<
        typeof createBusinessRequestSchema
      >;
      const created = await deps.businessService.createBusiness(user.uid, payload, {
        seedSampleProducts,
      });
      res.status(201).json(okResponse(created));
    })
  );

  router.get(
    "/v1/businesses/:bid",
    ...guard,
    validateRequest({ params: bidParamSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const business = await deps.businessService.getForOwner(
        user.uid,
        String(req.params.bid)
      );
      res.status(200).json(okResponse({ business }));
    })
  );

  router.patch(
    "/v1/businesses/:bid",
    ...guard,
    validateRequest({ params: bidParamSchema, body: updateBusinessRequestSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const result = await deps.businessService.updateBusiness(
        user.uid,
        String(req.params.bid),
        req.body as z.infer<typeof updateBusinessRequestSchema>
      );
      res.status(200).json(okResponse(result));
    })
  );

  router.delete(
    "/v1/businesses/:bid",
    ...guard,
    validateRequest({ params: bidParamSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      await deps.businessService.deleteBusiness(user.uid, String(req.params.bid));
      res.status(200).json(okResponse({ deleted: true }));
    })
  );

  router.post(
    "/v1/businesses/:bid/publish-shop",
    ...guard,
    validateRequest({ params: bidParamSchema }),
    asyncHandler(async (req, res) => {
      const user = requireAuthenticatedUser(req);
      const publicShop = await deps.businessService.syncPublicShop(
        user.uid,
        String(req.params.bid)
      );
      res.status(200).json(okResponse({ publicShop }));
    })
  );

  return router;
}
