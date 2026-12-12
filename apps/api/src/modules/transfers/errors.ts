const STATUS_BY_CODE = {
  OFFER_NOT_FOUND: 404,
  TRANSFER_NOT_FOUND: 404,
  TRANSFER_ITEM_NOT_FOUND: 404,
  DONATION_NOT_FOUND: 404,
  UNIT_NOT_FOUND: 404,
  REQUEST_NOT_FOUND: 404,
  CENTER_NOT_ASSIGNED: 403,
  INSTITUTION_SCOPE_DENIED: 403,
  CENTER_SCOPE_DENIED: 403,
  IDEMPOTENCY_KEY_REUSED: 409,
  OFFER_STATE_CONFLICT: 409,
  TRANSFER_STATE_CONFLICT: 409,
  TRANSFER_ITEM_STATE_CONFLICT: 409,
  ISSUE_REQUIREMENTS_NOT_MET: 409,
  HANDOVER_REQUIRED: 409,
  INVALID_INPUT: 400,
} as const;

export type TransferErrorCode = keyof typeof STATUS_BY_CODE;

export class TransferError extends Error {
  readonly status: number;

  constructor(public readonly code: TransferErrorCode) {
    super(code);
    this.name = "TransferError";
    this.status = STATUS_BY_CODE[code];
  }
}
