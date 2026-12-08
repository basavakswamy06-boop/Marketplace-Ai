import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodType } from "zod";
import { ValidationError } from "../types/errors";

export interface ValidationSchemas {
  body?: ZodType<unknown>;
  query?: ZodType<unknown>;
  params?: ZodType<unknown>;
}

/**
 * Strict Zod request validation middleware for body, query, and params.
 * Strips unknown keys (when schemas use .strict() or object defaults) and forwards
 * a structured ValidationError without leaking internal server details.
 */
export function validateRequest(schemas: ValidationSchemas): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const issues: Array<{ target: string; path: string; message: string }> = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({
            target: "params",
            path: issue.path.join("."),
            message: issue.message,
          });
        }
      } else {
        req.params = result.data as Request["params"];
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({
            target: "query",
            path: issue.path.join("."),
            message: issue.message,
          });
        }
      } else {
        Object.defineProperty(req, "query", {
          value: result.data,
          writable: true,
          configurable: true,
        });
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({
            target: "body",
            path: issue.path.join("."),
            message: issue.message,
          });
        }
      } else {
        req.body = result.data;
      }
    }

    if (issues.length > 0) {
      const first = issues[0];
      const fieldPrefix = first.path ? `${first.path}: ` : "";
      next(
        new ValidationError(`Invalid request (${fieldPrefix}${first.message})`, {
          issues,
        })
      );
      return;
    }

    next();
  };
}
