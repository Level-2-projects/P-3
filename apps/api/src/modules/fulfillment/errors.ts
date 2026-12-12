const STATUS_BY_CODE = {
  OFFER_NOT_FOUND: 404,
  REQUEST_NOT_FOUND: 404,
  SAMPLE_NOT_FOUND: 404,
  CROSSMATCH_NOT_FOUND: 404,
  RESERVATION_NOT_FOUND: 404,
  CENTER_NOT_ASSIGNED: 403,
  OFFER_STATE_CONFLICT: 409,
  REQUEST_STATE_CONFLICT: 409,
  SAMPLE_STATE_CONFLICT: 409,
  CROSSMATCH_STATE_CONFLICT: 409,
  SECOND_REVIEWER_REQUIRED: 403,
  PAPER_VERIFICATION_REQUIRED: 409,
  OFFER_HOLD_EXPIRED: 409,
  ACTIVE_POLICY_NOT_CONFIGURED: 503,
  INVALID_INPUT: 400,
} as const;

export type FulfillmentErrorCode = keyof typeof STATUS_BY_CODE;

export class FulfillmentError extends Error {
  readonly status: number;

  constructor(public readonly code: FulfillmentErrorCode) {
    super(code);
    this.name = "FulfillmentError";
    this.status = STATUS_BY_CODE[code];
  }
}
