import type { User } from "../core/db/schema/1-core/users.ts";

// for express Request type declaration merging
declare global {
  namespace Express {
    interface Request {
      user?: User;
      sessionId?: string;
    }
  }
}

export {};
