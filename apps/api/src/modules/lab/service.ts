import type { User } from "../../core/db/schema/index.js";
import { LabError } from "./errors.js";
import * as repo from "./repo.js";
import type {
  LabResultInput,
  LabResultReviewInput,
  ReleaseApprovalInput,
  UnitDecisionInput,
} from "./schema.js";

function requireCenterId(actor: User): string {
  if (!actor.centerId) {
    throw new LabError("CENTER_NOT_ASSIGNED");
  }
  return actor.centerId;
}

export async function recordLabResult(input: {
  actor: User;
  unitId: string;
  data: LabResultInput;
  requestId: string;
}) {
  return repo.recordLabResult(input);
}

export async function reviewLabResult(input: {
  actor: User;
  resultId: string;
  data: LabResultReviewInput;
  requestId: string;
}) {
  return repo.reviewLabResult(input);
}

function formatGroup(value: unknown) {
  const { abo, rh } = value as { abo: string; rh: string };
  return `${abo}${rh === "positive" ? "+" : "-"}`;
}

export async function listLabUnits(actor: User) {
  const rows = await repo.listLabUnits(requireCenterId(actor));
  const units = new Map<string, {
    id: string;
    unitNumber: string;
    component: string | null;
    status: string;
    expiryAt: Date;
    orders: Array<{
      id: string;
      testCode: string;
      current: null | {
        id: string;
        resultStatus: string;
        value: string | null;
        performedById: string;
        performedAt: Date;
        retestRound: number;
        review: null | {
          reviewerId: string;
          decision: string;
          reviewedAt: Date;
        };
      };
    }>;
  }>();
  const superseded = new Set(rows.flatMap(({ result }) =>
    result?.supersedesId ? [result.supersedesId] : [],
  ));
  for (const row of rows) {
    let unit = units.get(row.unit.id);
    if (!unit) {
      unit = {
        id: row.unit.id,
        unitNumber: row.unit.unitNumber,
        component: row.unit.component,
        status: row.unit.status === "quarantined" ? "Quarantined" : "Blocked",
        expiryAt: row.unit.expiryAt,
        orders: [],
      };
      units.set(unit.id, unit);
    }
    let order = unit.orders.find((entry) => entry.id === row.order.id);
    if (!order) {
      order = { id: row.order.id, testCode: row.order.testCode, current: null };
      unit.orders.push(order);
    }
    const result = row.result;
    if (!result || superseded.has(result.id)) continue;
    const current = order.current;
    const newer = !current || result.retestRound > current.retestRound ||
      (result.retestRound === current.retestRound &&
        result.performedAt.getTime() > current.performedAt.getTime());
    if (newer) {
      order.current = {
        id: result.id,
        resultStatus: result.resultStatus,
        value: result.value == null ? null : formatGroup(result.value),
        performedById: result.performedBy,
        performedAt: result.performedAt,
        retestRound: result.retestRound,
        review: null,
      };
    }
    if (order.current?.id === result.id && row.review &&
      (!order.current.review || row.review.reviewedAt > order.current.review.reviewedAt)) {
      order.current.review = {
        reviewerId: row.review.reviewerId,
        decision: row.review.decision,
        reviewedAt: row.review.reviewedAt,
      };
    }
  }
  return [...units.values()];
}

export async function listTypingUnits(actor: User) {
  return repo.listTypingUnits(requireCenterId(actor));
}

export async function approveAndReleaseUnit(input: {
  actor: User;
  unitId: string;
  data: ReleaseApprovalInput;
  requestId: string;
}) {
  requireCenterId(input.actor);
  return repo.approveAndReleaseUnit(input);
}

export async function decideUnit(input: {
  actor: User;
  unitId: string;
  data: UnitDecisionInput;
  requestId: string;
}) {
  requireCenterId(input.actor);
  return repo.decideUnit(input);
}
