import { db } from "../core/DB_connection.js";
import { policyVersions, policyParameters } from "../core/db/schema/2-policy/index.js";
import { ids } from "./ids.js";

export async function seedPolicy() {
  // policy-versions.ts  (اللي وافق لازم يبقى غير اللي عمل)
  await db.insert(policyVersions).values({
    id: ids.policy,
    versionNo: 1,
    status: "active",
    createdBy: ids.sysAdmin,
    approvedBy: ids.physician,
    clinicalSignoffName: "Demo Physician",
    effectiveFrom: new Date("2026-01-01T00:00:00Z"),
    changeReason: "Demo seed",
  }).onConflictDoNothing();

  // policy-parameters.ts  (قيم تجريبية، مش مرجع طبي)
  const base = {
    policyVersionId: ids.policy,
    verificationStatus: "unverified",
    sourceDocument: "demo seed",
  };
  await db.insert(policyParameters).values([
    { ...base, code: "donor.min_hb", class: "medical", appliesTo: "male", value: 13, unit: "g/dL" },
    { ...base, code: "donor.min_hb", class: "medical", appliesTo: "female", value: 12.5, unit: "g/dL" },
    { ...base, code: "donor.min_weight", class: "medical", appliesTo: "all", value: 50, unit: "kg" },
    { ...base, code: "unit.expiry_days", class: "medical", appliesTo: "red_cells", value: 35, unit: "days" },
  ]).onConflictDoNothing();
}
