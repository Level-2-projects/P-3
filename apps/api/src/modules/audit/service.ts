import * as repo from "./repo.js";
import type { AuditQuery } from "./schema.js";

export { InvalidAuditCursorError } from "./repo.js";

export async function listAuditEvents(query: AuditQuery) {
  return repo.listAuditEvents(query);
}
