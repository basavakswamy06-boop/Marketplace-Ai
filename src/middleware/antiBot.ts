import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { AppConfig } from "../config/env";
import { errorResponse } from "../types/api";
import { BadRequestError, ForbiddenError } from "../types/errors";

const BLOCKED_BOT_UA_PATTERNS = [
  /sqlmap/i,
  /nikto/i,
  /nmap/i,
  /nuclei/i,
  /gobuster/i,
  /dirbuster/i,
  /masscan/i,
  /zgrab/i,
  /scrapy/i,
  /python-requests/i,
  /aiohttp/i,
  /go-http-client/i,
  /^curl\//i,
  /^wget\//i,
  /headlesschrome/i,
  /phantomjs/i,
  /\b(crawler|spider|scraper)\b/i,
];

const DANGEROUS_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "$where",
  "$ne",
  "$gt",
  "$gte",
  "$lt",
  "$lte",
  "$regex",
  "$in",
  "$nin",
]);

const DANGEROUS_STRING_PATTERNS = [
  /<\s*script\b/i,
  /javascript\s*:/i,
  /on(error|load|click|mouseover)\s*=/i,
];

export interface FraudStrikeRecord {
  strikes: number;
  resetAt: number;
}

/**
 * In-memory sliding-window fraud and bot velocity shield.
 * Tracks suspicious actions (bot hits, price tampering, SSRF probes, honeypots)
 * and quarantines repeat offenders before they can abuse endpoints.
 */
export class FraudShield {
  private readonly store = new Map<string, FraudStrikeRecord>();
  private readonly windowMs: number;
  private readonly threshold: number;

  constructor(options?: { windowMs?: number; threshold?: number }) {
    this.windowMs = options?.windowMs ?? 10 * 60 * 1000;
    this.threshold = options?.threshold ?? 7;
  }

  private getKey(req: Request): string {
    return req.user?.uid ? `uid:${req.user.uid}` : `ip:${req.ip || "unknown"}`;
  }

  recordStrike(req: Request, reason: string, weight = 1): number {
    const key = this.getKey(req);
    const now = Date.now();
    const current = this.store.get(key);
    const nextCount =
      !current || now > current.resetAt ? weight : current.strikes + weight;

    this.store.set(key, {
      strikes: nextCount,
      resetAt: current && now <= current.resetAt ? current.resetAt : now + this.windowMs,
    });

    // Bound memory cleanly under DoS spikes
    if (this.store.size > 5000) {
      for (const [k, v] of this.store.entries()) {
        if (now > v.resetAt) this.store.delete(k);
      }
    }

    req.log?.warn(
      { requestId: req.requestId, key, reason, strikes: nextCount },
      "Security fraud/bot strike recorded"
    );
    return nextCount;
  }

  isQuarantined(req: Request): boolean {
    const key = this.getKey(req);
    const record = this.store.get(key);
    if (!record) return false;
    if (Date.now() > record.resetAt) {
      this.store.delete(key);
      return false;
    }
    return record.strikes >= this.threshold;
  }

  middleware(): RequestHandler {
    return (req: Request, res: Response, next: NextFunction): void => {
      if (req.path === "/health" || req.path === "/v1/health") {
        next();
        return;
      }
      if (this.isQuarantined(req)) {
        res
          .status(429)
          .json(
            errorResponse(
              "RATE_LIMITED",
              "Suspicious automated activity detected. Access temporarily restricted."
            )
          );
        return;
      }
      next();
    };
  }
}

/**
 * Rejects known vulnerability scanners, headless scrapers, and automated bot UAs on API routes.
 */
export function createBotRejectionMiddleware(
  config: AppConfig,
  fraudShield?: FraudShield
): RequestHandler {
  const isVitest = process.env.VITEST === "true" || config.isTest;

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (req.path === "/health" || req.path === "/v1/health") {
      next();
      return;
    }

    const ua = (req.header("user-agent") || "").trim();

    if (!ua) {
      if (!isVitest) {
        fraudShield?.recordStrike(req, "missing_user_agent", 2);
        next(new ForbiddenError("Automated requests without a client User-Agent are rejected."));
        return;
      }
      next();
      return;
    }

    if (BLOCKED_BOT_UA_PATTERNS.some((re) => re.test(ua))) {
      fraudShield?.recordStrike(req, `blocked_bot_ua:${ua.slice(0, 48)}`, 2);
      next(new ForbiddenError("Automated bot or scanner requests are not permitted."));
      return;
    }

    next();
  };
}

function findUnsafeNode(value: unknown, depth = 0): string | null {
  if (depth > 8 || value == null) return null;

  if (typeof value === "string") {
    // Allow large verified raster base64 images without expensive full regex backtracking
    if (value.length > 1500 && value.startsWith("data:image/")) {
      return null;
    }
    if (DANGEROUS_STRING_PATTERNS.some((re) => re.test(value))) {
      return "Potentially unsafe script content detected.";
    }
    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findUnsafeNode(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }

  if (typeof value === "object") {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        return `Disallowed property key "${key}".`;
      }
      const hit = findUnsafeNode((value as Record<string, unknown>)[key], depth + 1);
      if (hit) return hit;
    }
  }

  return null;
}

/**
 * Recursively blocks prototype pollution keys, NoSQL operators, and inline script XSS payloads.
 */
export function createPayloadSanitizerMiddleware(fraudShield?: FraudShield): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const bodyIssue = findUnsafeNode(req.body);
    if (bodyIssue) {
      fraudShield?.recordStrike(req, "unsafe_payload", 2);
      next(new BadRequestError(bodyIssue));
      return;
    }

    const queryIssue = findUnsafeNode(req.query);
    if (queryIssue) {
      fraudShield?.recordStrike(req, "unsafe_query", 2);
      next(new BadRequestError(queryIssue));
      return;
    }

    next();
  };
}

/**
 * Verifies honeypot emptiness and plausible human interaction duration on public order forms.
 */
export function assertHumanSubmission(
  req: Request,
  input: { website?: string; clientRenderedAt?: number },
  fraudShield?: FraudShield
): void {
  if (input.website && input.website.trim().length > 0) {
    fraudShield?.recordStrike(req, "honeypot_triggered", 3);
    throw new ForbiddenError("Automated bot submission rejected.");
  }

  if (typeof input.clientRenderedAt === "number") {
    const elapsed = Date.now() - input.clientRenderedAt;
    if (elapsed < 600 || elapsed > 24 * 60 * 60 * 1000) {
      fraudShield?.recordStrike(req, `suspicious_timing:${elapsed}ms`, 2);
      throw new ForbiddenError("Submission failed anti-bot timing verification. Please try again.");
    }
  }
}
