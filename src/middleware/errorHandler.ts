import type { NextFunction, Request, Response } from "express";
import { getLogger } from "../config/logger";
import { errorResponse } from "../types/api";
import { AppError } from "../types/errors";

interface BodyParserSyntaxError extends SyntaxError {
  status?: number;
  type?: string;
}

/**
 * Handles unknown /api/* routes with a consistent 404 JSON envelope.
 */
export function apiNotFoundHandler(
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  res
    .status(404)
    .json(errorResponse("NOT_FOUND", `Endpoint ${req.method} ${req.path} not found.`));
}

/**
 * Central Express error handler.
 * - Logs detailed diagnostics server-side with requestId (redacted by pino).
 * - Always returns safe, generic error messages in the {ok, data, error, warnings} envelope.
 * - Never returns stack traces, raw upstream errors, or HTML.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const logger = req.log ?? getLogger();

  if (err instanceof AppError) {
    const logPayload = {
      requestId: req.requestId,
      code: err.code,
      statusCode: err.statusCode,
      internalMessage: err.message,
      details: err.details,
    };

    if (err.statusCode >= 500) {
      logger.error(logPayload, "Server operational error");
    } else {
      logger.warn(logPayload, "Client request error");
    }

    res.status(err.statusCode).json(errorResponse(err.code, err.publicMessage));
    return;
  }

  // Handle Express JSON body-parser errors (malformed JSON or payload too large)
  const bodyErr = err as BodyParserSyntaxError | undefined;
  if (bodyErr && bodyErr.type === "entity.too.large") {
    logger.warn({ requestId: req.requestId }, "Request body exceeded size limit");
    res
      .status(413)
      .json(errorResponse("PAYLOAD_TOO_LARGE", "Request payload is too large."));
    return;
  }

  if (bodyErr instanceof SyntaxError && bodyErr.status === 400) {
    logger.warn({ requestId: req.requestId }, "Malformed JSON request body");
    res
      .status(400)
      .json(errorResponse("BAD_REQUEST", "Request body must be valid JSON."));
    return;
  }

  // Unexpected error: log full error internally, return generic 500 to client
  logger.error(
    {
      requestId: req.requestId,
      err: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : { raw: String(err) },
    },
    "Unhandled server error"
  );

  res
    .status(500)
    .json(
      errorResponse(
        "INTERNAL_ERROR",
        "Something went wrong on our side. Please try again shortly."
      )
    );
}
