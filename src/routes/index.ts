import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { GeminiService, type GeminiTransport } from "../ai";
import type { AppConfig } from "../config/env";
import { requireAuthenticatedUser, validateRequest, type FraudShield } from "../middleware";
import type { DomainRepositories } from "../repositories";
import {
  AiWorkflowService,
  BusinessService,
  OperationsService,
  QuotaService,
} from "../services";
import { okResponse } from "../types/api";
import { createHealthRouter } from "./health";
import { createAiRouter } from "./v1/ai";
import { createAutomationsRouter } from "./v1/automations";
import { createOperationsRouter } from "./v1/operations";
import { createPacksAndPublicRouter } from "./v1/packsAndPublic";
import { createUsersAndBusinessesRouter } from "./v1/usersAndBusinesses";

export interface ApiRouterDeps {
  config: AppConfig;
  repos: DomainRepositories;
  requireAuth: RequestHandler;
  userRateLimiter: RequestHandler;
  aiRateLimiter: RequestHandler;
  publicShopRateLimiter: RequestHandler;
  fraudShield?: FraudShield;
  geminiTransport?: GeminiTransport;
  extraRoutes?: Router;
}

const echoProbeSchema = z
  .object({
    message: z.string().trim().min(1).max(200),
  })
  .strict();

export function createApiRouter(deps: ApiRouterDeps): Router {
  const router = Router();

  const gemini = new GeminiService({
    apiKey: deps.config.geminiApiKey,
    transport: deps.geminiTransport,
  });
  const quotaService = new QuotaService(deps.repos);
  const businessService = new BusinessService(deps.repos);
  const opsService = new OperationsService(deps.repos, businessService);
  const aiWorkflow = new AiWorkflowService(
    deps.repos,
    gemini,
    quotaService,
    businessService
  );

  // Public health check routes
  const healthRouter = createHealthRouter(deps.config);
  router.use("/health", healthRouter);
  router.use("/v1/health", healthRouter);

  // Authenticated identity check & validation probe routes
  router.get(
    "/v1/auth/me",
    deps.requireAuth,
    deps.userRateLimiter,
    (req: Request, res: Response) => {
      const user = requireAuthenticatedUser(req);
      res.status(200).json(
        okResponse({
          uid: user.uid,
          emailVerified: user.emailVerified,
        })
      );
    }
  );

  router.post(
    "/v1/auth/validate-check",
    deps.requireAuth,
    deps.userRateLimiter,
    validateRequest({ body: echoProbeSchema }),
    (req: Request, res: Response) => {
      const user = requireAuthenticatedUser(req);
      const { message } = req.body as z.infer<typeof echoProbeSchema>;
      res.status(200).json(okResponse({ uid: user.uid, message }));
    }
  );

  // Phase 2-5 Domain & AI REST APIs
  router.use(
    createPacksAndPublicRouter({
      geminiApiKey: deps.config.geminiApiKey,
      requireAuth: deps.requireAuth,
      aiRateLimiter: deps.aiRateLimiter,
      publicShopRateLimiter: deps.publicShopRateLimiter,
      fraudShield: deps.fraudShield,
      businessService,
      quotaService,
    })
  );

  router.use(
    createUsersAndBusinessesRouter({
      config: deps.config,
      repos: deps.repos,
      businessService,
      quotaService,
      requireAuth: deps.requireAuth,
      userRateLimiter: deps.userRateLimiter,
    })
  );

  router.use(
    createOperationsRouter({
      repos: deps.repos,
      ops: opsService,
      requireAuth: deps.requireAuth,
      userRateLimiter: deps.userRateLimiter,
    })
  );

  router.use(
    createAiRouter({
      repos: deps.repos,
      aiWorkflow,
      requireAuth: deps.requireAuth,
      aiRateLimiter: deps.aiRateLimiter,
    })
  );

  router.use(
    createAutomationsRouter({
      config: deps.config,
      requireAuth: deps.requireAuth,
      aiRateLimiter: deps.aiRateLimiter,
    })
  );

  if (deps.extraRoutes) {
    router.use(deps.extraRoutes);
  }

  return router;
}
