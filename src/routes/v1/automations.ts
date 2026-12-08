import dns from "node:dns/promises";
import net from "node:net";
import { Router, type RequestHandler } from "express";
import { z } from "zod";
import type { AppConfig } from "../../config/env";
import { validateRequest } from "../../middleware";
import { okResponse } from "../../types/api";
import { BadRequestError, ExternalServiceError } from "../../types/errors";
import { asyncHandler } from "./asyncHandler";

const dispatchSchema = z
  .object({
    agentId: z.string().trim().min(1).max(128),
    agentName: z.string().trim().min(1).max(120),
    shopName: z.string().trim().min(1).max(120),
    shopHandle: z.string().trim().min(1).max(80),
    generatedMessage: z.string().trim().min(1).max(2000),
    audience: z.string().trim().min(1).max(80),
    scheduleTime: z.string().trim().max(32).optional(),
    cadence: z.string().trim().max(40).optional(),
    recipients: z
      .array(
        z.object({
          name: z.string().trim().max(100),
          phone: z.string().trim().max(32),
        })
      )
      .max(200)
      .default([]),
    webhookUrl: z.string().trim().max(500).optional().default(""),
    webhookSecret: z.string().trim().max(200).optional().default(""),
  })
  .strict();

function isBlockedIpAddress(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, "").toLowerCase();
  if (clean === "::1" || clean === "::" || clean.startsWith("fc") || clean.startsWith("fd") || clean.startsWith("fe80")) {
    return true;
  }
  if (net.isIPv4(clean)) {
    const [a, b] = clean.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // Carrier-grade NAT
  }
  return false;
}

function isPrivateOrBlockedHost(hostname: string, isProduction: boolean): boolean {
  const lower = hostname.toLowerCase();
  if (lower === "169.254.169.254" || lower.endsWith(".internal") || lower.endsWith(".local")) {
    return true;
  }

  if (!isProduction && (lower === "localhost" || lower === "127.0.0.1")) {
    return false;
  }

  if (lower === "localhost" || lower === "::1" || lower === "0.0.0.0") return true;

  return isBlockedIpAddress(lower);
}

async function assertSafeResolvedHostname(hostname: string, isProduction: boolean): Promise<void> {
  if (!isProduction && (hostname === "localhost" || hostname === "127.0.0.1")) return;
  if (net.isIP(hostname)) {
    if (isBlockedIpAddress(hostname)) {
      throw new BadRequestError("Private or restricted webhook IP is not allowed.");
    }
    return;
  }
  try {
    const records = await dns.lookup(hostname, { all: true });
    for (const rec of records) {
      if (isBlockedIpAddress(rec.address)) {
        throw new BadRequestError("Webhook host resolved to a restricted private IP address.");
      }
    }
  } catch (err) {
    if (err instanceof BadRequestError) throw err;
    throw new BadRequestError("Unable to resolve n8n webhook hostname safely.");
  }
}

export function assertSafeWebhookUrl(rawUrl: string, isProduction: boolean): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new BadRequestError("Invalid n8n webhook URL.");
  }

  const allowHttpLocal =
    !isProduction &&
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");

  if (parsed.protocol !== "https:" && !allowHttpLocal) {
    throw new BadRequestError("n8n webhook URL must use HTTPS.");
  }

  if (isPrivateOrBlockedHost(parsed.hostname, isProduction)) {
    throw new BadRequestError("Private or restricted webhook host is not allowed.");
  }

  return parsed;
}

export function createAutomationsRouter(deps: {
  config: AppConfig;
  requireAuth: RequestHandler;
  aiRateLimiter: RequestHandler;
}): Router {
  const router = Router();

  const handleDispatch = asyncHandler(async (req, res) => {
    const payload = req.body as z.infer<typeof dispatchSchema>;
    const timestamp = new Date().toISOString();

    if (!payload.webhookUrl) {
      res.status(200).json(
        okResponse({
          mode: "dry_run" as const,
          dispatchedAt: timestamp,
          recipientCount: payload.recipients.length,
          deliveryStatus: `Dry-run simulated for ${payload.recipients.length} consented recipient(s). Add your n8n Webhook URL for live WhatsApp delivery.`,
        })
      );
      return;
    }

    const safeUrl = assertSafeWebhookUrl(payload.webhookUrl, deps.config.isProduction);
    await assertSafeResolvedHostname(safeUrl.hostname, deps.config.isProduction);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const n8nResponse = await fetch(safeUrl.toString(), {
        method: "POST",
        redirect: "manual",
        headers: {
          "Content-Type": "application/json",
          ...(payload.webhookSecret
            ? { "X-MarketMate-Secret": payload.webhookSecret }
            : {}),
        },
        body: JSON.stringify({
          event: "marketmate.whatsapp.scheduled",
          agentId: payload.agentId,
          agentName: payload.agentName,
          shopName: payload.shopName,
          shopHandle: payload.shopHandle,
          audience: payload.audience,
          cadence: payload.cadence,
          scheduleTime: payload.scheduleTime,
          generatedMessage: payload.generatedMessage,
          recipients: payload.recipients,
          timestamp,
        }),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!n8nResponse.ok) {
        throw new ExternalServiceError(
          `n8n webhook returned HTTP ${n8nResponse.status}.`,
          `n8n status ${n8nResponse.status}`
        );
      }

      res.status(200).json(
        okResponse({
          mode: "live_webhook" as const,
          dispatchedAt: timestamp,
          recipientCount: payload.recipients.length,
          deliveryStatus: `Delivered to n8n webhook (HTTP ${n8nResponse.status}) for ${payload.recipients.length} recipient(s).`,
        })
      );
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof ExternalServiceError || err instanceof BadRequestError) {
        throw err;
      }
      throw new ExternalServiceError(
        "Could not reach your n8n webhook URL. Check that your n8n workflow is active.",
        err instanceof Error ? err.message : String(err),
        err
      );
    }
  });

  router.post(
    "/v1/automations/n8n/dispatch",
    deps.requireAuth,
    deps.aiRateLimiter,
    validateRequest({ body: dispatchSchema }),
    handleDispatch
  );

  router.post(
    "/automations/n8n/dispatch",
    deps.requireAuth,
    deps.aiRateLimiter,
    validateRequest({ body: dispatchSchema }),
    handleDispatch
  );

  return router;
}
