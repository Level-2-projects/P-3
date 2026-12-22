export type OfferErrorCode =
  | "IDEMPOTENCY_KEY_REUSED"
  | "REQUEST_NOT_FOUND"
  | "REQUEST_NOT_OPEN"
  | "TARGET_ALREADY_RESPONDED"
  | "INVALID_OFFER_QUANTITY"
  | "CENTER_NOT_ELIGIBLE"
  | "INSUFFICIENT_STOCK";

const OFFER_ERROR_STATUS: Record<OfferErrorCode, number> = {
  IDEMPOTENCY_KEY_REUSED: 409,
  REQUEST_NOT_FOUND: 404,
  REQUEST_NOT_OPEN: 409,
  TARGET_ALREADY_RESPONDED: 409,
  INVALID_OFFER_QUANTITY: 400,
  CENTER_NOT_ELIGIBLE: 403,
  INSUFFICIENT_STOCK: 409,
};

export class OfferError extends Error {
  readonly status: number;

  constructor(public readonly code: OfferErrorCode) {
    super(code);
    this.name = "OfferError";
    this.status = OFFER_ERROR_STATUS[code];
  }
}

export class RequestNotFoundError extends Error {
  constructor() {
    super("REQUEST_NOT_FOUND");
    this.name = "RequestNotFoundError";
  }
}

export class InvalidRequestCursorError extends Error {
  constructor() {
    super("INVALID_CURSOR");
    this.name = "InvalidRequestCursorError";
  }
}

export class RequestCancellationBlockedError extends Error {
  constructor() {
    super("REQUEST_CANCELLATION_BLOCKED_BY_ACTIVE_OFFERS");
    this.name = "RequestCancellationBlockedError";
  }
}
