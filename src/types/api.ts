import type { Logger } from "pino";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "QUOTA_EXCEEDED"
  | "AI_UNAVAILABLE"
  | "PAYLOAD_TOO_LARGE"
  | "INTERNAL_ERROR"
  | "CONFIGURATION_ERROR";

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
}

export interface ApiWarning {
  code: string;
  message: string;
  field?: string;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T | null;
  error: ApiErrorBody | null;
  warnings: ApiWarning[];
}

export interface AuthenticatedUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  phoneNumber?: string;
}

export function okResponse<T>(
  data: T,
  warnings: ApiWarning[] = []
): ApiEnvelope<T> {
  return {
    ok: true,
    data,
    error: null,
    warnings,
  };
}

export function errorResponse(
  code: ApiErrorCode,
  message: string,
  warnings: ApiWarning[] = []
): ApiEnvelope<null> {
  return {
    ok: false,
    data: null,
    error: { code, message },
    warnings,
  };
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId: string;
      log: Logger;
      user?: AuthenticatedUser;
    }
  }
}
