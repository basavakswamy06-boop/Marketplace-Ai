import type { ApiErrorCode } from "./api";

export interface AppErrorOptions {
  statusCode: number;
  code: ApiErrorCode;
  /** Safe, generic message sent to API clients (never leaks internals or secrets). */
  publicMessage: string;
  /** Optional internal diagnostic message logged server-side only. */
  internalMessage?: string;
  /** Optional structured metadata for server-side logs (never sent to client). */
  details?: Record<string, unknown>;
  cause?: unknown;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode;
  public readonly publicMessage: string;
  public readonly details?: Record<string, unknown>;
  public readonly isOperational = true;

  constructor(options: AppErrorOptions) {
    super(options.internalMessage ?? options.publicMessage, { cause: options.cause });
    this.name = new.target.name;
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.publicMessage = options.publicMessage;
    this.details = options.details;
  }
}

export class BadRequestError extends AppError {
  constructor(
    publicMessage = "The request could not be processed.",
    details?: Record<string, unknown>
  ) {
    super({
      statusCode: 400,
      code: "BAD_REQUEST",
      publicMessage,
      details,
    });
  }
}

export class ValidationError extends AppError {
  constructor(
    publicMessage = "One or more request fields are invalid.",
    details?: Record<string, unknown>
  ) {
    super({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      publicMessage,
      details,
    });
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    publicMessage = "Authentication required.",
    internalMessage?: string
  ) {
    super({
      statusCode: 401,
      code: "UNAUTHORIZED",
      publicMessage,
      internalMessage,
    });
  }
}

export class ForbiddenError extends AppError {
  constructor(
    publicMessage = "You do not have permission to access this resource.",
    internalMessage?: string
  ) {
    super({
      statusCode: 403,
      code: "FORBIDDEN",
      publicMessage,
      internalMessage,
    });
  }
}

export class NotFoundError extends AppError {
  constructor(
    publicMessage = "The requested resource was not found.",
    internalMessage?: string
  ) {
    super({
      statusCode: 404,
      code: "NOT_FOUND",
      publicMessage,
      internalMessage,
    });
  }
}

export class ConflictError extends AppError {
  constructor(
    publicMessage = "The resource already exists or conflicts with current state.",
    internalMessage?: string
  ) {
    super({
      statusCode: 409,
      code: "CONFLICT",
      publicMessage,
      internalMessage,
    });
  }
}

export class RateLimitError extends AppError {
  constructor(
    publicMessage = "Too many requests. Please wait a moment and try again."
  ) {
    super({
      statusCode: 429,
      code: "RATE_LIMITED",
      publicMessage,
    });
  }
}

export class QuotaExceededError extends AppError {
  constructor(
    publicMessage = "Monthly plan limit reached. Please try again next month or upgrade your plan."
  ) {
    super({
      statusCode: 429,
      code: "QUOTA_EXCEEDED",
      publicMessage,
    });
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    publicMessage = "An external service is temporarily unavailable. Please try again shortly.",
    internalMessage?: string,
    cause?: unknown
  ) {
    super({
      statusCode: 503,
      code: "AI_UNAVAILABLE",
      publicMessage,
      internalMessage,
      cause,
    });
  }
}

export class ConfigurationError extends AppError {
  constructor(internalMessage: string) {
    super({
      statusCode: 500,
      code: "CONFIGURATION_ERROR",
      publicMessage: "Server configuration error.",
      internalMessage,
    });
  }
}
