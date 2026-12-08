import type { NextFunction, Request, RequestHandler, Response } from "express";
import { getFirebaseAuth } from "../config/firebase";
import type { AuthenticatedUser } from "../types/api";
import { UnauthorizedError } from "../types/errors";

export type IdTokenVerifier = (token: string) => Promise<AuthenticatedUser>;

async function defaultVerifyFirebaseToken(token: string): Promise<AuthenticatedUser> {
  const decoded = await getFirebaseAuth().verifyIdToken(token);
  return {
    uid: decoded.uid,
    email: decoded.email,
    emailVerified: Boolean(decoded.email_verified),
    phoneNumber: decoded.phone_number,
  };
}

/**
 * Verifies a Firebase ID token from the Authorization: Bearer <token> header
 * on every private route and attaches req.user.
 */
export function createAuthMiddleware(
  verifier: IdTokenVerifier = defaultVerifyFirebaseToken
): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.header("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      next(new UnauthorizedError("Missing or malformed authorization token."));
      return;
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token || token.length > 4096) {
      next(new UnauthorizedError("Invalid authorization token."));
      return;
    }

    try {
      const user = await verifier(token);
      if (!user.uid) {
        next(new UnauthorizedError("Invalid authentication credentials."));
        return;
      }
      req.user = user;
      req.log = req.log.child({ uid: user.uid });
      next();
    } catch (err) {
      req.log.warn({ err: err instanceof Error ? err.message : "verify_failed" }, "Auth token verification failed");
      next(new UnauthorizedError("Invalid or expired authentication token."));
    }
  };
}

/**
 * Helper for route handlers that guarantees req.user exists after requireAuth middleware.
 */
export function requireAuthenticatedUser(req: Request): AuthenticatedUser {
  if (!req.user) {
    throw new UnauthorizedError("Authentication required.");
  }
  return req.user;
}
