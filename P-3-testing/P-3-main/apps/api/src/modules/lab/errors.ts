const STATUS_BY_CODE = {
  CENTER_NOT_ASSIGNED: 403,
  UNIT_NOT_FOUND: 404,
  RESULT_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  UNIT_STATE_CONFLICT: 409,
  RETEST_NOT_AUTHORIZED: 409,
  RETEST_REASON_REQUIRED: 400,
  INVALID_RESULT: 400,
  RESULT_ALREADY_REVIEWED: 409,
  REVIEWER_CANNOT_BE_PERFORMER: 403,
  RELEASE_GATE_FAILED: 409,
  DECISION_STATE_CONFLICT: 409,
  ACTIVE_POLICY_NOT_FOUND: 503,
} as const;

export type LabErrorCode = keyof typeof STATUS_BY_CODE;

export class LabError extends Error {
  readonly status: number;

  constructor(
    public readonly code: LabErrorCode,
    public readonly details?: unknown,
  ) {
    super(code);
    this.name = "LabError";
    this.status = STATUS_BY_CODE[code];
  }
}
