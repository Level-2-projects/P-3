import { describe, expect, it } from "vitest";
import { readAssistantPrefill } from "../src/general/assistant/prefill";
import {
  BLOOD_GROUPS,
  componentLabel,
  isBloodGroup,
  isComponent,
  isPriority,
  splitGroup,
} from "../src/general/constants/blood";
import { CENTER_ROLES, LICENSE_ROLES, ROLES, ROLE_META } from "../src/general/constants/roles";
import { formatDateTime } from "../src/general/utils/formatters";
import { prepareAssistantMessage, redactIdentifiers } from "../src/lib/api/redact";
import { ApiError } from "../src/lib/api/client";
import { errorText } from "../src/lib/apiErrors";
import { MOCK_ACCOUNTS, findMockuserByLogin } from "../src/features/mockuser";
import { queryErrorMessage } from "../src/general/assistant/queryRunner";
import arMessages from "../messages/ar/assistant.json";

describe("redactIdentifiers (T-24, browser side)", () => {
  it("removes national-ID / phone length digit runs, incl. Arabic digits", () => {
    expect(redactIdentifiers("رقمي 12345678901234 شكرا")).toEqual({
      text: "رقمي [removed] شكرا",
      redacted: true,
    });
    expect(redactIdentifiers("0100 123 4567").redacted).toBe(true);
    expect(redactIdentifiers("١٢٣٤٥٦٧٨٩٠١٢٣٤").redacted).toBe(true);
    expect(redactIdentifiers("1234-5678-9012").redacted).toBe(true);
  });

  it("leaves short numbers (quantities, request ids) alone", () => {
    expect(redactIdentifiers("محتاج 2 كيس وطلب 12345")).toEqual({
      text: "محتاج 2 كيس وطلب 12345",
      redacted: false,
    });
  });

  it("prepareAssistantMessage trims and caps at 1000 chars before redacting", () => {
    const prepared = prepareAssistantMessage(`  ${"x".repeat(2000)}  `);
    expect(prepared.text).toHaveLength(1000);
    expect(prepared.redacted).toBe(false);
  });
});

describe("blood constants", () => {
  it("has exactly the 8 blood groups and splits ABO/Rh", () => {
    expect(BLOOD_GROUPS).toEqual(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]);
    expect(splitGroup("AB+")).toEqual({ abo: "AB", rh: "+" });
    expect(splitGroup("O-")).toEqual({ abo: "O", rh: "-" });
  });

  it("guards reject unknown values; componentLabel falls back to the code", () => {
    expect(isBloodGroup("O-")).toBe(true);
    expect(isBloodGroup("C+")).toBe(false);
    expect(isComponent("red_cells")).toBe(true);
    expect(isComponent("blood")).toBe(false);
    expect(isPriority("emergency")).toBe(true);
    expect(isPriority("whenever")).toBe(false);
    expect(componentLabel("plasma")).toBe("Plasma");
    expect(componentLabel("mystery")).toBe("mystery");
  });
});

describe("roles", () => {
  it("covers all 7 roles with labels, and center/license subsets are valid", () => {
    expect(ROLES).toHaveLength(7);
    for (const role of ROLES) expect(ROLE_META[role].label.length).toBeGreaterThan(0);
    for (const role of [...CENTER_ROLES, ...LICENSE_ROLES]) {
      expect(ROLES).toContain(role);
    }
  });
});

describe("formatDateTime", () => {
  it("formats a valid ISO date and shows a dash for garbage", () => {
    expect(formatDateTime("2026-12-22T10:30:00.000Z")).toContain("2026");
    expect(formatDateTime("not-a-date")).toBe("—");
  });
});

describe("errorText", () => {
  const dict = { FORBIDDEN: "nope", HTTP_500: "server", UNKNOWN: "unknown" };
  it("prefers the error code, then HTTP status, then UNKNOWN", () => {
    expect(errorText(dict, new ApiError({ message: "x", status: 403, code: "FORBIDDEN" }))).toBe("nope");
    expect(errorText(dict, new ApiError({ message: "x", status: 500, code: "OTHER" }))).toBe("server");
    expect(errorText(dict, new Error("boom"))).toBe("unknown");
    expect(errorText(dict, null)).toBe("unknown");
  });
});

describe("readAssistantPrefill (Action Card -> form defaults)", () => {
  const valid = {
    assistantPrefill: {
      component_type: "red_cells",
      abo: "O",
      rh: "-",
      qtyrequested_requested: 3,
      priority: "urgent",
      patient_national_id: "must-be-ignored",
    },
  };

  it("reads only the four allowed keys and re-validates them", () => {
    expect(readAssistantPrefill(valid)).toEqual({
      component: "red_cells",
      group: "O-",
      qtyrequested: 3,
      priority: "urgent",
    });
  });

  it("clamps quantity to 1..20 and truncates fractions", () => {
    const withQty = (qtyrequested_requested: unknown) =>
      readAssistantPrefill({ assistantPrefill: { ...valid.assistantPrefill, qtyrequested_requested } });
    expect(withQty(0)?.qtyrequested).toBe(1);
    expect(withQty(99)?.qtyrequested).toBe(20);
    expect(withQty(3.9)?.qtyrequested).toBe(3);
    expect(withQty("abc")).toBeNull();
  });

  it("returns null for missing/invalid card data", () => {
    expect(readAssistantPrefill(null)).toBeNull();
    expect(readAssistantPrefill({})).toBeNull();
    expect(
      readAssistantPrefill({
        assistantPrefill: { ...valid.assistantPrefill, component_type: "hack" },
      }),
    ).toBeNull();
    expect(
      readAssistantPrefill({
        assistantPrefill: { ...valid.assistantPrefill, abo: "C" },
      }),
    ).toBeNull();
  });
});

describe("mock accounts (dev only)", () => {
  it("has one account per role and matches email case-insensitively", () => {
    expect(Object.keys(MOCK_ACCOUNTS)).toHaveLength(7);
    const doctor = MOCK_ACCOUNTS.treating_doctor;
    const found = findMockuserByLogin({
      email: `  ${doctor.user.email.toUpperCase()} `,
      password: doctor.password,
    });
    expect(found?.role).toBe("treating_doctor");
    expect(
      findMockuserByLogin({ email: doctor.user.email, password: "wrong-password" }),
    ).toBeNull();
  });
});

describe("queryErrorMessage (assistant read tools)", () => {
  const m = arMessages.assistant.queryErrors;
  it("maps statuses to the Arabic assistant messages", () => {
    expect(queryErrorMessage(new ApiError({ message: "x", status: 403 }))).toBe(m.forbidden);
    expect(queryErrorMessage(new ApiError({ message: "x", status: 429 }))).toBe(m.rateLimited);
    expect(
      queryErrorMessage(new ApiError({ message: "x", status: 0, code: "NETWORK_ERROR" })),
    ).toBe(m.network);
    expect(
      queryErrorMessage(new ApiError({ message: "x", status: 400, code: "CLIENT_VALIDATION" })),
    ).toBe(m.badId);
    expect(queryErrorMessage(new Error("boom"))).toBe(m.generic);
  });

  it("404 means not-yours for request tools, not-ready elsewhere (T-25 wording)", () => {
    const notFound = new ApiError({ message: "x", status: 404 });
    expect(queryErrorMessage(notFound, "request.status")).toBe(m.requestNotFound);
    expect(queryErrorMessage(notFound, "stock.summary")).toBe(m.notReady);
  });
});
