const STATUS_BY_CODE = {
  CENTER_NOT_ASSIGNED: 403,
  UNIT_NOT_FOUND: 404,
  DONATION_NOT_FOUND: 404,
  INVALID_CURSOR: 400,
  TEMPERATURE_POLICY_NOT_CONFIGURED: 503,
  UNIT_STATE_CONFLICT: 409,
  INVALID_UNIT_ACTION: 400,
} as const;

export type InventoryErrorCode = keyof typeof STATUS_BY_CODE;

export class InventoryError extends Error {
  readonly status: number;

  constructor(public readonly code: InventoryErrorCode) {
    super(code);
    this.name = "InventoryError";
    this.status = STATUS_BY_CODE[code];
  }
}
