import { Router } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { loadEnv } from "../../src/config/env";
import type { IdTokenVerifier } from "../../src/middleware/auth";
import { createApp } from "../../src/server/createApp";
import { BadRequestError } from "../../src/types/errors";

const mockTokenVerifier: IdTokenVerifier = async (token: string) => {
  if (token === "valid-user-a") {
    return {
      uid: "owner_a",
      email: "owner-a@example.com",
      emailVerified: true,
    };
  }
  if (token === "valid-user-b") {
    return {
      uid: "owner_b",
      email: "owner-b@example.com",
      emailVerified: true,
    };
  }
  throw new Error("Invalid Firebase token");
};

function buildTestApp(overrides?: {
  nodeEnv?: "test" | "production";
  corsAllowedOrigins?: string;
  globalRateLimitMax?: number;
  userRateLimitMax?: number;
  bodyLimit?: string;
  extraApiRoutes?: Router;
}) {
  const isProd = overrides?.nodeEnv === "production";
  const config = loadEnv({
    NODE_ENV: isProd ? "production" : "test",
    PORT: "3000",
    LOG_LEVEL: "silent",
    CORS_ALLOWED_ORIGINS:
      overrides?.corsAllowedOrigins ?? "https://allowed.marketmate.example",
    ...(isProd
      ? {
          GEMINI_API_KEY: "test-placeholder-key",
          FIREBASE_PROJECT_ID: "marketmate-prod",
        }
      : {}),
  });

  return createApp({
    config,
    tokenVerifier: mockTokenVerifier,
    globalRateLimitMax: overrides?.globalRateLimitMax ?? 100,
    userRateLimitMax: overrides?.userRateLimitMax ?? 50,
    bodyLimit: overrides?.bodyLimit,
    includeLegacyFrontendRoutes: false,
    extraApiRoutes: overrides?.extraApiRoutes,
  });
}

describe("Phase 1: HTTP Foundation, Security, Auth, Validation, and Rate Limiting", () => {
  it("returns standard envelope and security headers on /api/health and /api/v1/health", async () => {
    const app = buildTestApp();

    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      ok: true,
      error: null,
      warnings: [],
      data: {
        status: "healthy",
        service: "marketmate-api",
      },
    });
    expect(typeof res.body.data.timestamp).toBe("string");
    expect(typeof res.body.data.uptimeSeconds).toBe("number");

    // Security headers
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(res.headers["content-security-policy"]).toContain("frame-ancestors");
    expect(res.headers["x-request-id"]).toBeTruthy();

    const aliasRes = await request(app).get("/api/health");
    expect(aliasRes.status).toBe(200);
    expect(aliasRes.body.ok).toBe(true);
  });

  it("preserves safe X-Request-Id and replaces unsafe values", async () => {
    const app = buildTestApp();

    const safeRes = await request(app)
      .get("/api/v1/health")
      .set("X-Request-Id", "req_test-12345678");
    expect(safeRes.headers["x-request-id"]).toBe("req_test-12345678");

    const unsafeRes = await request(app)
      .get("/api/v1/health")
      .set("X-Request-Id", "bad id with spaces & <script>");
    expect(unsafeRes.headers["x-request-id"]).toBeTruthy();
    expect(unsafeRes.headers["x-request-id"]).not.toContain("<script>");
  });

  it("enforces allow-list CORS and rejects unknown origins with 403 JSON envelope", async () => {
    const app = buildTestApp({
      corsAllowedOrigins: "https://trusted.marketmate.example",
    });

    const allowed = await request(app)
      .get("/api/v1/health")
      .set("Origin", "https://trusted.marketmate.example");
    expect(allowed.status).toBe(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "https://trusted.marketmate.example"
    );

    const blocked = await request(app)
      .get("/api/v1/health")
      .set("Origin", "https://evil.example.com");
    expect(blocked.status).toBe(403);
    expect(blocked.body).toEqual({
      ok: false,
      data: null,
      error: {
        code: "FORBIDDEN",
        message: "Origin is not allowed by CORS policy.",
      },
      warnings: [],
    });
  });

  it("enforces HTTPS in production behind proxy", async () => {
    const prodApp = buildTestApp({ nodeEnv: "production" });

    const httpRes = await request(prodApp)
      .get("/api/v1/health")
      .set("X-Forwarded-Proto", "http");
    expect(httpRes.status).toBe(403);
    expect(httpRes.body.error.code).toBe("FORBIDDEN");

    const httpsRes = await request(prodApp)
      .get("/api/v1/health")
      .set("X-Forwarded-Proto", "https");
    expect(httpsRes.status).toBe(200);
    expect(httpsRes.body.ok).toBe(true);
    expect(httpsRes.headers["strict-transport-security"]).toContain("max-age=");
  });

  it("protects private routes with Firebase ID token verification", async () => {
    const app = buildTestApp();

    const missing = await request(app).get("/api/v1/auth/me");
    expect(missing.status).toBe(401);
    expect(missing.body.ok).toBe(false);
    expect(missing.body.error.code).toBe("UNAUTHORIZED");

    const invalid = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer expired-token");
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe("UNAUTHORIZED");

    const valid = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer valid-user-a");
    expect(valid.status).toBe(200);
    expect(valid.body).toEqual({
      ok: true,
      data: {
        uid: "owner_a",
        emailVerified: true,
      },
      error: null,
      warnings: [],
    });
  });

  it("validates request payloads with Zod and rejects unexpected or invalid fields", async () => {
    const app = buildTestApp();

    const invalidEmpty = await request(app)
      .post("/api/v1/auth/validate-check")
      .set("Authorization", "Bearer valid-user-a")
      .send({ message: "   " });
    expect(invalidEmpty.status).toBe(400);
    expect(invalidEmpty.body.error.code).toBe("VALIDATION_ERROR");

    const invalidExtraKey = await request(app)
      .post("/api/v1/auth/validate-check")
      .set("Authorization", "Bearer valid-user-a")
      .send({ message: "Hello", role: "admin" });
    expect(invalidExtraKey.status).toBe(400);
    expect(invalidExtraKey.body.error.code).toBe("VALIDATION_ERROR");

    const okRes = await request(app)
      .post("/api/v1/auth/validate-check")
      .set("Authorization", "Bearer valid-user-a")
      .send({ message: "Fresh samosas ready" });
    expect(okRes.status).toBe(200);
    expect(okRes.body).toEqual({
      ok: true,
      data: {
        uid: "owner_a",
        message: "Fresh samosas ready",
      },
      error: null,
      warnings: [],
    });
  });

  it("returns generic safe error envelopes and never leaks stack traces or internals", async () => {
    const extraRoutes = Router();
    extraRoutes.get("/v1/test/crash", () => {
      throw new Error("DB_SECRET_LEAK: postgres://admin:pass@internal");
    });
    extraRoutes.get("/v1/test/operational", () => {
      throw new BadRequestError("Friendly validation hint.", {
        internalSql: "SELECT * FROM private",
      });
    });

    const app = buildTestApp({ extraApiRoutes: extraRoutes, bodyLimit: "1kb" });

    // Unhandled 500 error hides internal message
    const crashRes = await request(app).get("/api/v1/test/crash");
    expect(crashRes.status).toBe(500);
    expect(crashRes.body).toEqual({
      ok: false,
      data: null,
      error: {
        code: "INTERNAL_ERROR",
        message: "Something went wrong on our side. Please try again shortly.",
      },
      warnings: [],
    });
    expect(JSON.stringify(crashRes.body)).not.toContain("DB_SECRET_LEAK");

    // Operational AppError returns only publicMessage
    const opRes = await request(app).get("/api/v1/test/operational");
    expect(opRes.status).toBe(400);
    expect(opRes.body.error.message).toBe("Friendly validation hint.");
    expect(JSON.stringify(opRes.body)).not.toContain("SELECT * FROM private");

    // Unknown /api/* route returns 404 JSON envelope (never HTML)
    const notFound = await request(app).get("/api/v1/does-not-exist");
    expect(notFound.status).toBe(404);
    expect(notFound.headers["content-type"]).toContain("application/json");
    expect(notFound.body.ok).toBe(false);
    expect(notFound.body.error.code).toBe("NOT_FOUND");

    // Malformed JSON returns 400 JSON envelope
    const malformed = await request(app)
      .post("/api/v1/auth/validate-check")
      .set("Authorization", "Bearer valid-user-a")
      .set("Content-Type", "application/json")
      .send('{"message": ');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe("BAD_REQUEST");

    // Oversized JSON payload returns 413 JSON envelope
    const tooLarge = await request(app)
      .post("/api/v1/auth/validate-check")
      .set("Authorization", "Bearer valid-user-a")
      .send({ message: "x".repeat(4096) });
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("enforces per-IP global rate limit with 429 JSON envelope", async () => {
    const app = buildTestApp({ globalRateLimitMax: 2 });

    const r1 = await request(app).get("/api/v1/health");
    const r2 = await request(app).get("/api/v1/health");
    const r3 = await request(app).get("/api/v1/health");

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.body).toEqual({
      ok: false,
      data: null,
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Please wait a moment and try again.",
      },
      warnings: [],
    });
  });

  it("enforces per-user rate limit independently per authenticated uid", async () => {
    const app = buildTestApp({ globalRateLimitMax: 20, userRateLimitMax: 2 });

    const a1 = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer valid-user-a");
    const a2 = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer valid-user-a");
    const a3 = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer valid-user-a");

    expect(a1.status).toBe(200);
    expect(a2.status).toBe(200);
    expect(a3.status).toBe(429);
    expect(a3.body.error.code).toBe("RATE_LIMITED");

    // Different authenticated user should still be allowed
    const b1 = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer valid-user-b");
    expect(b1.status).toBe(200);
    expect(b1.body.data.uid).toBe("owner_b");
  });
});
