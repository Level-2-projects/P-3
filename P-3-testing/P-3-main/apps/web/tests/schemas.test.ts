import { describe, expect, it } from "vitest";
import { buildBody, digits, schema } from "../src/roles/doctor/newRequest.schema";
import { assessmentSchema, donorSchema } from "../src/roles/nurse/schema";
import { ActionCardSchema, UserRoleSchema } from "../../../packages/shared/index";

const validRequest = {
  nationalId: "12345678901234",
  fullName: "Synthetic Patient Name Here",
  address: "Synthetic address",
  component: "red_cells",
  group: "O-",
  qtyrequested: "2",
  priority: "urgent",
  hb: "9.5",
  indication: "anemia",
  indicationNote: "",
};

describe("doctor new-request form schema", () => {
  it("digits() converts Arabic-Indic digits and strips everything else", () => {
    expect(digits("١٢٣٤٥٦٧٨٩٠١٢٣٤")).toBe("12345678901234");
    expect(digits("1234-5678 9012.34")).toBe("12345678901234");
    expect(digits("no digits")).toBe("");
  });

  it("accepts a valid request and rejects each broken field", () => {
    expect(schema.safeParse(validRequest).success).toBe(true);
    const broken: [string, Record<string, string>][] = [
      ["short nationalId", { nationalId: "123" }],
      ["name under 4 words", { fullName: "Two Words" }],
      ["short address", { address: "abc" }],
      ["unknown component", { component: "blood" }],
      ["unknown group", { group: "C+" }],
      ["qty 0", { qtyrequested: "0" }],
      ["qty over max", { qtyrequested: "21" }],
      ["unknown priority", { priority: "whenever" }],
      ["hb out of range", { hb: "40" }],
      ["note too long", { indicationNote: "x".repeat(301) }],
    ];
    for (const [label, patch] of broken) {
      expect(schema.safeParse({ ...validRequest, ...patch }).success, label).toBe(false);
    }

    expect(schema.safeParse({ ...validRequest, hb: "" }).success).toBe(true);
  });

  it("buildBody matches the API contract (qtyrequestedRequested / patientHbGdl)", () => {
    const body = buildBody(validRequest);
    expect(body).toMatchObject({
      patient: { nationalId: "12345678901234", fullName: "Synthetic Patient Name Here" },
      component: "red_cells",
      abo: "O",
      rh: "-",
      qtyrequestedRequested: 2,
      priority: "urgent",
      patientHbGdl: 9.5,
      indication: "anemia",
    });
    const minimal = buildBody({ ...validRequest, hb: "", indication: "", indicationNote: "" });
    expect(minimal.patientHbGdl).toBeUndefined();
    expect(minimal.indication).toBeUndefined();
  });
});

describe("nurse intake schemas", () => {
  const donor = {
    nationalId: "12345678901234",
    fullName: "Synthetic Donor Name Here",
    address: "Synthetic address",
    phone: "01012345678",
    birthDate: "2000-01-01",
    sex: "female",
  };

  it("donor: Egyptian mobile pattern, sex enum, 14-digit id", () => {
    expect(donorSchema.safeParse(donor).success).toBe(true);
    expect(donorSchema.safeParse({ ...donor, phone: "01312345678" }).success).toBe(false);
    expect(donorSchema.safeParse({ ...donor, phone: "0101234567" }).success).toBe(false);
    expect(donorSchema.safeParse({ ...donor, sex: "other" }).success).toBe(false);
    expect(donorSchema.safeParse({ ...donor, nationalId: "123" }).success).toBe(false);
  });

  it("assessment: plausibility ranges, empty values rejected", () => {
    const vitals = {
      weight: "70",
      hb: "14",
      systolic: "120",
      diastolic: "80",
      pulse: "72",
      temperature: "36.6",
    };
    expect(assessmentSchema.safeParse(vitals).success).toBe(true);
    expect(assessmentSchema.safeParse({ ...vitals, weight: "" }).success).toBe(false);
    expect(assessmentSchema.safeParse({ ...vitals, systolic: "300" }).success).toBe(false);
    expect(assessmentSchema.safeParse({ ...vitals, temperature: "20" }).success).toBe(false);
    expect(assessmentSchema.safeParse({ ...vitals, hb: "abc" }).success).toBe(false);
  });
});

describe("packages/shared schemas", () => {
  it("UserRoleSchema accepts exactly the 7 roles", () => {
    expect(UserRoleSchema.safeParse("lab_tech").success).toBe(true);
    expect(UserRoleSchema.safeParse("admin").success).toBe(false);
  });

  it("ActionCardSchema only allows the two navigation cards", () => {
    expect(
      ActionCardSchema.safeParse({
        action: "open_screen",
        label: "Open",
        screenKey: "offers",
      }).success,
    ).toBe(true);
    expect(
      ActionCardSchema.safeParse({
        action: "open_request_form",
        label: "Open",
        defaults: {
          component_type: "red_cells",
          abo: "O",
          rh: "NEGATIVE",
          qtyrequested_requested: 2,
          priority: "urgent",
        },
      }).success,
    ).toBe(true);

    expect(
      ActionCardSchema.safeParse({ action: "approve_offer", label: "Approve" }).success,
    ).toBe(false);
    expect(
      ActionCardSchema.safeParse({
        action: "open_screen",
        label: "Open",
        screenKey: "https://evil.example",
      }).success,
    ).toBe(false);
  });
});
