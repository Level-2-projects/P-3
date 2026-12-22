import { describe, expect, it } from "vitest";
import { DonorError } from "../../src/modules/donors/errors.js";
import { FulfillmentError } from "../../src/modules/fulfillment/errors.js";
import { InventoryError } from "../../src/modules/inventory/errors.js";
import { KbError } from "../../src/modules/kb/errors.js";
import { LabError } from "../../src/modules/lab/errors.js";
import { PolicyError } from "../../src/modules/policy/errors.js";
import {
  InvalidRequestCursorError,
  OfferError,
  RequestCancellationBlockedError,
  RequestNotFoundError,
} from "../../src/modules/requests/errors.js";
import { TransferError } from "../../src/modules/transfers/errors.js";

describe("domain error -> HTTP status mapping", () => {
  it.each([
    [new DonorError("DONOR_NOT_FOUND"), 404],
    [new DonorError("DUPLICATE_DONOR"), 409],
    [new DonorError("CENTER_NOT_ELIGIBLE"), 403],
    [new DonorError("INVALID_DONATION_DATA"), 400],
    [new DonorError("ACTIVE_POLICY_NOT_FOUND"), 503],
    [new FulfillmentError("OFFER_NOT_FOUND"), 404],
    [new FulfillmentError("SECOND_REVIEWER_REQUIRED"), 403],
    [new FulfillmentError("PAPER_VERIFICATION_REQUIRED"), 409],
    [new FulfillmentError("INVALID_INPUT"), 400],
    [new InventoryError("UNIT_NOT_FOUND"), 404],
    [new InventoryError("INVALID_CURSOR"), 400],
    [new InventoryError("UNIT_STATE_CONFLICT"), 409],
    [new KbError("KB_SELF_REVIEW"), 403],
    [new KbError("KB_ARTICLE_NOT_FOUND"), 404],
    [new KbError("KB_INVALID_STATE"), 409],
    [new LabError("REVIEWER_CANNOT_BE_PERFORMER"), 403],
    [new LabError("RELEASE_GATE_FAILED"), 409],
    [new LabError("INVALID_RESULT"), 400],
    [new PolicyError("POLICY_AUTHOR_CANNOT_APPROVE"), 403],
    [new PolicyError("POLICY_TIGHTENING_VIOLATION"), 422],
    [new PolicyError("POLICY_HARD_LIMIT_VIOLATION"), 422],
    [new PolicyError("CLINICAL_SIGNOFF_REQUIRED"), 409],
    [new OfferError("INSUFFICIENT_STOCK"), 409],
    [new OfferError("INVALID_OFFER_QUANTITY"), 400],
    [new OfferError("IDEMPOTENCY_KEY_REUSED"), 409],
    [new TransferError("ISSUE_REQUIREMENTS_NOT_MET"), 409],
    [new TransferError("CENTER_SCOPE_DENIED"), 403],
    [new TransferError("INVALID_INPUT"), 400],
  ])("%s -> %i", (error, status) => {
    expect(error.status).toBe(status);
    expect(error.message).toBe(error.code);
    expect(error).toBeInstanceOf(Error);
  });

  it("lab errors can carry release-gate failure details", () => {
    const error = new LabError("RELEASE_GATE_FAILED", ["UNREVIEWED_RESULT:HIV"]);
    expect(error.details).toEqual(["UNREVIEWED_RESULT:HIV"]);
  });

  it("request helper errors keep stable messages", () => {
    expect(new RequestNotFoundError().message).toBe("REQUEST_NOT_FOUND");
    expect(new InvalidRequestCursorError().message).toBe("INVALID_CURSOR");
    expect(new RequestCancellationBlockedError().message).toBe(
      "REQUEST_CANCELLATION_BLOCKED_BY_ACTIVE_OFFERS",
    );
  });
});
