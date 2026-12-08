/**
 * Centralized backend operational limits, security boundaries, and per-plan quotas.
 */

export const HTTP_LIMITS = {
  JSON_BODY_LIMIT: "1mb",
  UPLOAD_MAX_BYTES: 5 * 1024 * 1024, // 5 MB
  SIGNED_URL_TTL_SECONDS: 300, // 5 minutes
  REQUEST_TIMEOUT_MS: 25_000,
  SHUTDOWN_TIMEOUT_MS: 10_000,
} as const;

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/csv",
] as const;

export type AllowedUploadMimeType = (typeof ALLOWED_UPLOAD_MIME_TYPES)[number];

export const RATE_LIMITS = {
  /** General per-IP ceiling across /api/* */
  GLOBAL_IP: {
    windowMs: 15 * 60 * 1000, // 15 min
    max: 300,
  },
  /** Authenticated per-user ceiling across private API routes */
  AUTHENTICATED_USER: {
    windowMs: 15 * 60 * 1000,
    max: 180,
  },
  /** Stricter per-user ceiling for AI generation routes */
  AI_GENERATION: {
    windowMs: 60 * 1000, // 1 min
    max: 20,
  },
  /** Public read-only shop snapshot endpoint per-IP limit */
  PUBLIC_SHOP: {
    windowMs: 60 * 1000,
    max: 60,
  },
} as const;

export const PLAN_QUOTAS = {
  free: {
    aiCallsPerMonth: 60,
    imageGenerationsPerMonth: 15,
  },
  starter: {
    aiCallsPerMonth: 300,
    imageGenerationsPerMonth: 80,
  },
  growth: {
    aiCallsPerMonth: 1_500,
    imageGenerationsPerMonth: 300,
  },
} as const;

export type UserPlan = keyof typeof PLAN_QUOTAS;

export const AI_LIMITS = {
  REQUEST_TIMEOUT_MS: 20_000,
  IMAGE_TIMEOUT_MS: 30_000,
  MAX_RETRIES: 2,
  RETRY_BASE_DELAY_MS: 400,
  ORCHESTRATOR_MAX_STEPS: 6,
  ORCHESTRATOR_TIMEOUT_MS: 28_000,
  CACHE_TTL_MS: 5 * 60 * 1000, // 5 minutes
  CACHE_MAX_ENTRIES: 500,
} as const;

export const REPOSITORY_LIMITS = {
  MAX_ID_LENGTH: 128,
  DEFAULT_LIST_LIMIT: 50,
  MAX_LIST_LIMIT: 200,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
export const REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{8,64}$/;
