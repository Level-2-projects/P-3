import {
  and,
  desc,
  eq,
  gte,
  lt,
  lte,
  or,
} from "drizzle-orm";
import { db } from "../../core/DB_connection.js";
import { auditEvents } from "../../core/db/schema/index.js";
import type { AuditQuery } from "./schema.js";

export class InvalidAuditCursorError extends Error {
  constructor() {
    super("INVALID_CURSOR");
    this.name = "InvalidAuditCursorError";
  }
}

export async function listAuditEvents(input: AuditQuery) {
  const conditions = [];

  if (input.entityType) {
    conditions.push(eq(auditEvents.entityType, input.entityType));
  }
  if (input.entityId) {
    conditions.push(eq(auditEvents.entityId, input.entityId));
  }
  if (input.actorId) {
    conditions.push(eq(auditEvents.actorId, input.actorId));
  }
  if (input.from) {
    conditions.push(gte(auditEvents.eventAt, input.from));
  }
  if (input.to) {
    conditions.push(lte(auditEvents.eventAt, input.to));
  }

  if (input.cursor) {
    const [cursorEvent] = await db
      .select({
        id: auditEvents.id,
        eventAt: auditEvents.eventAt,
      })
      .from(auditEvents)
      .where(eq(auditEvents.id, input.cursor))
      .limit(1);

    if (!cursorEvent) {
      throw new InvalidAuditCursorError();
    }

    conditions.push(
      or(
        lt(auditEvents.eventAt, cursorEvent.eventAt),
        and(
          eq(auditEvents.eventAt, cursorEvent.eventAt),
          lt(auditEvents.id, cursorEvent.id),
        ),
      )!,
    );
  }

  const rows = await db
    .select()
    .from(auditEvents)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditEvents.eventAt), desc(auditEvents.id))
    .limit(input.limit + 1);

  const hasMore = rows.length > input.limit;
  const items = hasMore ? rows.slice(0, input.limit) : rows;
  const lastItem = items[items.length - 1];

  return {
    items,
    nextCursor: hasMore && lastItem ? lastItem.id : null,
  };
}
