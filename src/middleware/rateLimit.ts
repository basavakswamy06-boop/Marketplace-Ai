import type { Request, RequestHandler, Response } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { RATE_LIMITS } from "../config/constants";
import { errorResponse } from "../types/api";

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  keyByUser?: boolean;
  message?: string;
}

export function createRateLimiter(options: RateLimiterOptions): RequestHandler {
  const safeMessage =
    options.message ?? "Too many requests. Please wait a moment and try again.";

  return rateLimit({
    windowMs: options.windowMs,
    limit: options.max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: (req: Request): string => {
      if (options.keyByUser && req.user?.uid) {
        return `user:${req.user.uid}`;
      }
      return `ip:${ipKeyGenerator(req.ip ?? "127.0.0.1")}`;
    },
    handler: (_req: Request, res: Response): void => {
      res.status(429).json(errorResponse("RATE_LIMITED", safeMessage));
    },
  });
}

export function createGlobalIpRateLimiter(
  overrides?: Partial<Pick<RateLimiterOptions, "windowMs" | "max">>
): RequestHandler {
  return createRateLimiter({
    windowMs: overrides?.windowMs ?? RATE_LIMITS.GLOBAL_IP.windowMs,
    max: overrides?.max ?? RATE_LIMITS.GLOBAL_IP.max,
    keyByUser: false,
  });
}

export function createUserRateLimiter(
  overrides?: Partial<Pick<RateLimiterOptions, "windowMs" | "max">>
): RequestHandler {
  return createRateLimiter({
    windowMs: overrides?.windowMs ?? RATE_LIMITS.AUTHENTICATED_USER.windowMs,
    max: overrides?.max ?? RATE_LIMITS.AUTHENTICATED_USER.max,
    keyByUser: true,
  });
}

export function createAiRateLimiter(
  overrides?: Partial<Pick<RateLimiterOptions, "windowMs" | "max">>
): RequestHandler {
  return createRateLimiter({
    windowMs: overrides?.windowMs ?? RATE_LIMITS.AI_GENERATION.windowMs,
    max: overrides?.max ?? RATE_LIMITS.AI_GENERATION.max,
    keyByUser: true,
    message: "Too many AI requests right now. Please wait a minute and try again.",
  });
}

export function createPublicShopRateLimiter(
  overrides?: Partial<Pick<RateLimiterOptions, "windowMs" | "max">>
): RequestHandler {
  return createRateLimiter({
    windowMs: overrides?.windowMs ?? RATE_LIMITS.PUBLIC_SHOP.windowMs,
    max: overrides?.max ?? RATE_LIMITS.PUBLIC_SHOP.max,
    keyByUser: false,
  });
}
