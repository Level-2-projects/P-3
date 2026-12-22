import { describe, expect, it } from "vitest";
import { auditQuerySchema } from "../../src/modules/audit/schema.js";
import {
  assessmentSchema,
  consentSchema,
  createDonationSchema,
  createDonorSchema,
  donorDecisionSchema,
  updateDonorSchema,
} from "../../src/modules/donors/schema.js";
import {
  crossmatchSchema,
  patientSampleSchema,
  typingReviewSchema,
  typingSchema,
} from "../../src/modules/fulfillment/schema.js";
import {
  createCenterLicenseSchema,
  createCenterSchema,
  createInstitutionSchema,
  createUserSchema,
  loginSchema,
  updateUserStatusSchema,
} from "../../src/modules/identity/schema.js";
import {
  createTemperatureLogSchema,
  inventoryQuerySchema,
  unitEvaluationSchema,
} from "../../src/modules/inventory/schema.js";
import {
  createKbArticleSchema,
  kbListQuerySchema,
  kbReviewSchema,
} from "../../src/modules/kb/schema.js";
import {
  labResultReviewSchema,
  labResultSchema,
  unitDecisionSchema,
} from "../../src/modules/lab/schema.js";
import { policyDraftSchema, policySignoffSchema } from "../../src/modules/policy/schema.js";
import { publicCenterQuerySchema } from "../../src/modules/public/schema.js";
import {
  createOfferSchema,
  createRequestSchema,
  requestListQuerySchema,
} from "../../src/modules/requests/schema.js";
import {
  handoverSchema,
  recallSchema,
  receiveSchema,
} from "../../src/modules/transfers/schema.js";

const UUID = "00000000-0000-4000-8000-000000000001";
const ok = (schema: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) =>
  schema.safeParse(v).success;

describe("identity schemas", () => {
  it("login normalizes email and enforces the password length policy", () => {
    const parsed = loginSchema.parse({
      email: "  Doctor@Example.TEST ",
      password: "123456789012",
    });
    expect(parsed.email).toBe("doctor@example.test");
    expect(ok(loginSchema, { email: "not-an-email", password: "123456789012" })).toBe(false);
    expect(ok(loginSchema, { email: "a@b.test", password: "short" })).toBe(false);
    expect(ok(loginSchema, { email: "a@b.test", password: "x".repeat(19) })).toBe(false);
  });

  it("createUser refuses system_admin and requires a license for doctors", () => {
    const base = { institutionId: UUID, email: "a@b.test", password: "123456789012" };
    expect(ok(createUserSchema, { ...base, role: "system_admin" })).toBe(false);
    expect(ok(createUserSchema, { ...base, role: "treating_doctor" })).toBe(false);
    expect(
      ok(createUserSchema, {
        ...base,
        role: "treating_doctor",
        professionalLicenseNo: "LIC-1",
      }),
    ).toBe(true);
    expect(ok(createUserSchema, { ...base, role: "lab_tech" })).toBe(true);
    expect(ok(createUserSchema, { ...base, role: "lab_tech", institutionId: "x" })).toBe(false);
  });

  it("institution/center/license validation, including date order", () => {
    expect(ok(createInstitutionSchema, { name: "Hospital", kind: "hospital" })).toBe(true);
    expect(ok(createInstitutionSchema, { name: "H", kind: "hospital" })).toBe(false);
    expect(ok(createInstitutionSchema, { name: "Hospital", kind: "clinic" })).toBe(false);
    expect(
      ok(createCenterSchema, { name: "Center", type: "collection", latitude: 91 }),
    ).toBe(false);
    expect(
      ok(createCenterSchema, { name: "Center", type: "storage", latitude: 30, longitude: 31 }),
    ).toBe(true);
    const license = {
      activity: "collect",
      licenseNo: "LIC-1",
      validFrom: "2026-01-01T00:00:00.000Z",
      validTo: "2027-01-01T00:00:00.000Z",
    };
    expect(ok(createCenterLicenseSchema, license)).toBe(true);
    expect(
      ok(createCenterLicenseSchema, { ...license, validTo: license.validFrom }),
    ).toBe(false);
    expect(ok(updateUserStatusSchema, { status: "suspended" })).toBe(true);
    expect(ok(updateUserStatusSchema, { status: "deleted" })).toBe(false);
  });
});

describe("donor schemas", () => {
  it("creates a donor and rejects bad sex/birthDate/nationalId", () => {
    const donor = { nationalId: "TEST-NID-001", fullName: "Synthetic Donor" };
    expect(ok(createDonorSchema, donor)).toBe(true);
    expect(ok(createDonorSchema, { ...donor, sex: "other" })).toBe(false);
    expect(ok(createDonorSchema, { ...donor, birthDate: "01/01/2000" })).toBe(false);
    expect(ok(createDonorSchema, { ...donor, nationalId: " " })).toBe(false);
  });

  it("update requires at least one field and cannot change nationalId", () => {
    expect(ok(updateDonorSchema, {})).toBe(false);
    expect(ok(updateDonorSchema, { phone: "01000000000" })).toBe(true);
    const parsed = updateDonorSchema.parse({
      nationalId: "SHOULD-BE-DROPPED",
      phone: "01000000000",
    }) as Record<string, unknown>;
    expect(parsed.nationalId).toBeUndefined();
  });

  it("consent/assessment/decision/donation shapes and vital ranges", () => {
    expect(ok(consentSchema, { type: "donation", formVersion: "v1" })).toBe(true);
    expect(ok(consentSchema, { type: "marketing", formVersion: "v1" })).toBe(false);
    const assessment = { questionnaireVersion: "v1", answers: [] };
    expect(ok(assessmentSchema, { ...assessment, systolic: 120, temperatureC: 36.6 })).toBe(true);
    expect(ok(assessmentSchema, { ...assessment, systolic: 301 })).toBe(false);
    expect(ok(assessmentSchema, { ...assessment, temperatureC: 50 })).toBe(false);
    expect(ok(assessmentSchema, { ...assessment, glucoseContext: "after-meal" })).toBe(false);
    expect(ok(donorDecisionSchema, { decision: "accepted" })).toBe(true);
    expect(ok(donorDecisionSchema, { decision: "maybe" })).toBe(false);
    expect(
      ok(createDonationSchema, {
        visitId: UUID,
        unitNumber: "UNIT-1",
        expiryAt: "2027-01-01T00:00:00.000Z",
        responsiblePhysicianId: UUID,
      }),
    ).toBe(true);
    expect(
      ok(createDonationSchema, {
        visitId: UUID,
        unitNumber: "UNIT-1",
        expiryAt: "tomorrow",
        responsiblePhysicianId: UUID,
      }),
    ).toBe(false);
  });
});

describe("lab / inventory / fulfillment schemas", () => {
  it("lab result statuses come from the DB enum; review verbs normalize", () => {
    expect(
      ok(labResultSchema, { orderId: UUID, resultStatus: "negative" }),
    ).toBe(true);
    expect(ok(labResultSchema, { orderId: UUID, resultStatus: "positive" })).toBe(false);
    expect(labResultReviewSchema.parse({ decision: "confirm" }).decision).toBe("confirmed");
    expect(labResultReviewSchema.parse({ decision: "reject" }).decision).toBe("rejected");
    expect(
      ok(unitDecisionSchema, { decision: "retest_authorized", reasonCode: "R1" }),
    ).toBe(true);
    expect(ok(unitDecisionSchema, { decision: "release", reasonCode: "R1" })).toBe(false);
  });

  it("inventory query coerces limit and validates group/status", () => {
    expect(inventoryQuerySchema.parse({}).limit).toBe(50);
    expect(inventoryQuerySchema.parse({ limit: "10" }).limit).toBe(10);
    expect(ok(inventoryQuerySchema, { limit: 0 })).toBe(false);
    expect(ok(inventoryQuerySchema, { limit: 101 })).toBe(false);
    expect(ok(inventoryQuerySchema, { group: "O-" })).toBe(true);
    expect(ok(inventoryQuerySchema, { group: "C+" })).toBe(false);
    expect(ok(inventoryQuerySchema, { status: "released" })).toBe(true);
    expect(ok(inventoryQuerySchema, { status: "available" })).toBe(false);
    expect(
      ok(createTemperatureLogSchema, { deviceLabel: "FRIDGE-1", valueC: 4.2 }),
    ).toBe(true);
    expect(
      ok(createTemperatureLogSchema, { deviceLabel: "FRIDGE-1", valueC: 200 }),
    ).toBe(false);
    expect(
      ok(unitEvaluationSchema, { outcome: "pass", reasonCode: "OK" }),
    ).toBe(true);
  });

  it("fulfillment: EDTA tube, typing enums, crossmatch result", () => {
    expect(
      patientSampleSchema.parse({ tubeType: " edta ", labelVerified: true }).tubeType,
    ).toBe("EDTA");
    expect(ok(patientSampleSchema, { tubeType: "citrate", labelVerified: true })).toBe(false);
    expect(ok(typingSchema, { abo: "AB", rh: "negative" })).toBe(true);
    expect(ok(typingSchema, { abo: "C", rh: "negative" })).toBe(false);
    expect(typingReviewSchema.parse({ decision: "confirm" }).decision).toBe("confirmed");
    expect(ok(crossmatchSchema, { method: "gel", result: "compatible" })).toBe(true);
    expect(ok(crossmatchSchema, { method: "gel", result: "ok" })).toBe(false);
  });
});

describe("request / offer / transfer schemas", () => {
  const request = {
    patient: { nationalId: "TEST-PATIENT-001", fullName: "Synthetic Patient" },
    component: "red_cells",
    abo: "O",
    rh: "negative",
    qtyrequestedRequested: 2,
    priority: "urgent",
  };

  it("blood request quantity is 1..20 and priority is an enum", () => {
    expect(ok(createRequestSchema, request)).toBe(true);
    expect(ok(createRequestSchema, { ...request, qtyrequestedRequested: 0 })).toBe(false);
    expect(ok(createRequestSchema, { ...request, qtyrequestedRequested: 21 })).toBe(false);
    expect(ok(createRequestSchema, { ...request, qtyrequestedRequested: 1.5 })).toBe(false);
    expect(ok(createRequestSchema, { ...request, priority: "whenever" })).toBe(false);
  });

  it("offer decision union: partial must carry qtyrequestedOffered", () => {
    expect(ok(createOfferSchema, { decision: "accept" })).toBe(true);
    expect(ok(createOfferSchema, { decision: "partial", qtyrequestedOffered: 1 })).toBe(true);
    expect(ok(createOfferSchema, { decision: "partial" })).toBe(false);
    expect(ok(createOfferSchema, { decision: "decline", reason: "no stock" })).toBe(true);
    expect(ok(createOfferSchema, { decision: "maybe" })).toBe(false);
  });

  it("request list status uses the PascalCase workflow values", () => {
    expect(requestListQuerySchema.parse({}).limit).toBe(50);
    expect(ok(requestListQuerySchema, { status: "CancelRequested" })).toBe(true);
    expect(ok(requestListQuerySchema, { status: "cancelled" })).toBe(false);
  });

  it("handover needs idChecked=true; bad receipt condition needs a reason", () => {
    expect(
      ok(handoverSchema, { receiverType: "courier", idChecked: true }),
    ).toBe(true);
    expect(
      ok(handoverSchema, { receiverType: "courier", idChecked: false }),
    ).toBe(false);
    expect(ok(receiveSchema, { receivedCondition: "ok" })).toBe(true);
    expect(ok(receiveSchema, { receivedCondition: "damaged" })).toBe(false);
    expect(
      ok(receiveSchema, {
        receivedCondition: "damaged",
        discrepancyReason: "bag torn",
      }),
    ).toBe(true);
  });

  it("recall accepts reason as an alias for reasonCode, but requires one", () => {
    expect(recallSchema.parse({ reason: "RECALL-1" }).reasonCode).toBe("RECALL-1");
    expect(ok(recallSchema, {})).toBe(false);
  });
});

describe("kb / policy / audit / public schemas", () => {
  it("kb article is strict: unknown keys are rejected", () => {
    const article = {
      question: "How do I donate?",
      answer: "Visit a center.",
      keywords: ["donate"],
      sourceRef: "SRC-1",
    };
    expect(ok(createKbArticleSchema, article)).toBe(true);
    expect(ok(createKbArticleSchema, { ...article, status: "published" })).toBe(false);
    expect(ok(createKbArticleSchema, { ...article, keywords: [] })).toBe(false);
    expect(kbListQuerySchema.parse({}).limit).toBe(50);
    expect(ok(kbListQuerySchema, { status: "draft" })).toBe(true);
  });

  it("kb review: rejecting requires a reason; note alias normalizes", () => {
    expect(ok(kbReviewSchema, { decision: "approve" })).toBe(true);
    expect(ok(kbReviewSchema, { decision: "reject" })).toBe(false);
    expect(kbReviewSchema.parse({ decision: "reject", note: "unclear" }).notes).toBe(
      "unclear",
    );
  });

  it("policy draft needs a real change reason and at least one change", () => {
    const draft = {
      changeReason: "Tighten the donor interval",
      changes: [{ code: "donor.interval.days", value: "90" }],
    };
    expect(ok(policyDraftSchema, draft)).toBe(true);
    expect(ok(policyDraftSchema, { ...draft, changeReason: "short" })).toBe(false);
    expect(ok(policyDraftSchema, { ...draft, changes: [] })).toBe(false);
    expect(
      ok(policySignoffSchema, {
        clinicalSignoffName: "Dr Synthetic",
        clinicalSignoffRef: "SIGN-1",
      }),
    ).toBe(true);
  });

  it("audit query: limit bounds and from <= to", () => {
    expect(auditQuerySchema.parse({}).limit).toBe(50);
    expect(ok(auditQuerySchema, { limit: "5" })).toBe(true);
    expect(ok(auditQuerySchema, { limit: 1000 })).toBe(false);
    expect(
      ok(auditQuerySchema, {
        from: "2026-02-01T00:00:00.000Z",
        to: "2026-01-01T00:00:00.000Z",
      }),
    ).toBe(false);
    expect(ok(publicCenterQuerySchema, { governorate: "Cairo" })).toBe(true);
    expect(ok(publicCenterQuerySchema, { governorate: "" })).toBe(false);
  });
});
