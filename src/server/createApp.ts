import express, { type Express, type Router } from "express";
import type { GeminiTransport } from "../ai";
import { HTTP_LIMITS } from "../config/constants";
import type { AppConfig } from "../config/env";
import { getFirestoreDb } from "../config/firebase";
import {
  apiNotFoundHandler,
  createAiRateLimiter,
  createAuthMiddleware,
  createBotRejectionMiddleware,
  createCorsMiddleware,
  createGlobalIpRateLimiter,
  createHttpsOnlyMiddleware,
  createPayloadSanitizerMiddleware,
  createPublicShopRateLimiter,
  createSecurityHeadersMiddleware,
  createUserRateLimiter,
  errorHandler,
  FraudShield,
  requestIdMiddleware,
  type IdTokenVerifier,
} from "../middleware";
import {
  createFirestoreDomainRepositories,
  createInMemoryDomainRepositories,
  type DomainRepositories,
} from "../repositories";
import { createApiRouter } from "../routes";
import { createLegacyGeminiRouter } from "../routes/legacyGemini";

export interface CreateAppOptions {
  config: AppConfig;
  repos?: DomainRepositories;
  tokenVerifier?: IdTokenVerifier;
  geminiTransport?: GeminiTransport;
  globalRateLimitMax?: number;
  userRateLimitMax?: number;
  aiRateLimitMax?: number;
  publicShopRateLimitMax?: number;
  bodyLimit?: string;
  includeLegacyFrontendRoutes?: boolean;
  extraApiRoutes?: Router;
}

/**
 * Constructs the Express application with full security middleware, strict JSON size limits,
 * allow-list CORS, per-IP/per-user/AI/public rate limiting, Firebase ID token verification,
 * complete v1 REST API, and central error handler.
 */
export function createApp(options: CreateAppOptions): Express {
  const { config } = options;
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);

  // Request correlation ID & structured redacted child logger
  app.use(requestIdMiddleware);

  // Security headers (CSP, frame-ancestors, nosniff, Referrer-Policy, HSTS)
  app.use(createSecurityHeadersMiddleware(config));

  // Production HTTPS enforcement
  app.use(createHttpsOnlyMiddleware(config));

  // Strict allow-list CORS on API routes
  app.use("/api", createCorsMiddleware(config));

  // Request body size limits (allow slightly higher base64 image limit on snap/ledger endpoints if overridden)
  app.use(
    "/api",
    express.json({ limit: options.bodyLimit ?? HTTP_LIMITS.JSON_BODY_LIMIT })
  );
  app.use(
    "/api",
    express.urlencoded({
      extended: false,
      limit: options.bodyLimit ?? HTTP_LIMITS.JSON_BODY_LIMIT,
    })
  );

  // Global per-IP rate limiting + anti-bot / fraud shield + prototype-pollution sanitizer on all /api/* routes
  const fraudShield = new FraudShield();
  app.use(
    "/api",
    createGlobalIpRateLimiter(
      options.globalRateLimitMax ? { max: options.globalRateLimitMax } : undefined
    )
  );
  app.use("/api", fraudShield.middleware());
  app.use("/api", createBotRejectionMiddleware(config, fraudShield));
  app.use("/api", createPayloadSanitizerMiddleware(fraudShield));

  const requireAuth = createAuthMiddleware(options.tokenVerifier);
  const userRateLimiter = createUserRateLimiter(
    options.userRateLimitMax ? { max: options.userRateLimitMax } : undefined
  );
  const aiRateLimiter = createAiRateLimiter(
    options.aiRateLimitMax ? { max: options.aiRateLimitMax } : undefined
  );
  const publicShopRateLimiter = createPublicShopRateLimiter(
    options.publicShopRateLimitMax
      ? { max: options.publicShopRateLimitMax }
      : undefined
  );

  const repos: DomainRepositories =
    options.repos ??
    (config.firebaseProjectId && !config.isTest
      ? createFirestoreDomainRepositories(getFirestoreDb())
      : createInMemoryDomainRepositories());

  const apiRouter = createApiRouter({
    config,
    repos,
    requireAuth,
    userRateLimiter,
    aiRateLimiter,
    publicShopRateLimiter,
    fraudShield,
    geminiTransport: options.geminiTransport,
    extraRoutes: options.extraApiRoutes,
  });

  if (options.includeLegacyFrontendRoutes !== false) {
    if (config.isProduction) {
      apiRouter.use(requireAuth, aiRateLimiter, createLegacyGeminiRouter(config));
    } else {
      apiRouter.use(aiRateLimiter, createLegacyGeminiRouter(config));
    }
  }

  app.use("/api", apiRouter);

  // Unknown /api/* endpoints always return JSON envelope 404 (never HTML)
  app.use("/api", apiNotFoundHandler);

  // Central error handler for /api/* and middleware errors
  app.use(errorHandler);

  return app;
}
