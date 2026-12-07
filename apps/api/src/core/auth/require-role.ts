import type { NextFunction, Request, Response } from "express";

export function requireRole(...allowedRoles: string[]) {
  return (request: Request, response: Response, next: NextFunction): void => {
    if (!request.user || !allowedRoles.includes(request.user.role)) {
      response.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "You are not allowed to do this",
        },
      });
      return;
    }

    next();
  };
}