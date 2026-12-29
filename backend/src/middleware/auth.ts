import type { NextFunction, Request, Response } from "express";
import { verifyToken } from "../lib/auth";
import { forbidden, unauthorized } from "../lib/errors";

export interface AuthedRequest extends Request {
  user?: { userId: string; role: string };
}

/** Require a valid Bearer JWT; attaches req.user. */
export function authenticate(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next(unauthorized("Missing or invalid Authorization header"));
  }
  try {
    req.user = verifyToken(header.slice(7));
    return next();
  } catch {
    return next(unauthorized("Invalid or expired token"));
  }
}

/** Require one of the given roles (use after authenticate). */
export function requireRole(...roles: string[]) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(forbidden(`Requires role: ${roles.join(" or ")}`));
    }
    return next();
  };
}
