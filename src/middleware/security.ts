import cors, { type CorsOptions } from "cors";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import helmet from "helmet";
import type { AppConfig } from "../config/env";
import { ForbiddenError } from "../types/errors";

/**
 * Builds Helmet security headers middleware enforcing:
 * - Content-Security-Policy (with frame-ancestors control)
 * - X-Content-Type-Options: nosniff
 * - Referrer-Policy: strict-origin-when-cross-origin
 * - Strict-Transport-Security (in production)
 */
export function createSecurityHeadersMiddleware(config: AppConfig): RequestHandler {
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        "default-src": ["'self'"],
        "base-uri": ["'self'"],
        "object-src": ["'none'"],
        "script-src": [
          "'self'",
          "https://apis.google.com",
          "https://www.gstatic.com",
          "https://www.google.com",
          ...(config.isProduction ? [] : ["'unsafe-inline'", "'unsafe-eval'"]),
        ],
        "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
        "img-src": [
          "'self'",
          "data:",
          "blob:",
          "https://lh3.googleusercontent.com",
          "https://lh3.google.com",
          "https://storage.googleapis.com",
        ],
        "frame-src": [
          "'self'",
          "https://*.firebaseapp.com",
          "https://accounts.google.com",
          "https://www.google.com",
        ],
        "connect-src": [
          "'self'",
          "https:",
          ...(config.isProduction ? [] : ["ws://localhost:*", "ws://127.0.0.1:*"]),
        ],
        "frame-ancestors": config.cspFrameAncestors,
        ...(config.isProduction ? { "upgrade-insecure-requests": [] } : {}),
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    // Rely on CSP frame-ancestors instead of legacy X-Frame-Options so iframe preview works safely
    frameguard: false,
    noSniff: true,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts: config.isProduction
      ? { maxAge: 31_536_000, includeSubDomains: true, preload: true }
      : false,
  });
}

/**
 * Explicit allow-list CORS middleware.
 * Never emits wildcard '*' on authenticated endpoints; rejects unknown origins with 403.
 */
export function createCorsMiddleware(config: AppConfig): RequestHandler {
  const allowed = new Set(config.corsAllowedOrigins);

  const options: CorsOptions = {
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server / curl requests without an Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowed.has(origin)) {
        callback(null, true);
        return;
      }
      callback(
        new ForbiddenError("Origin is not allowed by CORS policy.", `Blocked CORS origin: ${origin}`)
      );
    },
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id", "RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset"],
    credentials: false,
    maxAge: 600,
  };

  return cors(options);
}

/**
 * Enforces HTTPS in production behind a reverse proxy (Cloud Run / load balancer).
 */
export function createHttpsOnlyMiddleware(config: AppConfig): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!config.isProduction) {
      next();
      return;
    }
    const proto = req.header("x-forwarded-proto") ?? req.protocol;
    if (proto !== "https") {
      next(new ForbiddenError("HTTPS is required."));
      return;
    }
    next();
  };
}
