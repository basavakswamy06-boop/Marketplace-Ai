import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import { REQUEST_ID_PATTERN } from "../config/constants";
import { getLogger } from "../config/logger";

/**
 * Attaches a sanitized request ID and scoped child pino logger to every incoming request.
 * Prevents header/log injection by rejecting inbound X-Request-Id values that fail strict format checks.
 */
export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const inbound = req.header("x-request-id");
  const requestId =
    inbound && REQUEST_ID_PATTERN.test(inbound) ? inbound : crypto.randomUUID();

  req.requestId = requestId;
  req.log = getLogger().child({
    requestId,
    method: req.method,
    path: req.path,
  });

  res.setHeader("X-Request-Id", requestId);
  next();
}
