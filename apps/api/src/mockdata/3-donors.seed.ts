import { db } from "../core/DB_connection.js";
import {
  donors, donorRegistry, visits, consents, assessments, donations,
} from "../core/db/schema/3-donors/index.js";
import { ids } from "./ids.js";

export async function seedDonors() {
  // donors.ts  (القيم اللي آخرها Enc وهمية، مش متشفرة بجد)
  await db.insert(donors).values([
    { id: ids.donor1, centerId: ids.centerMain, donorCardNo: "DEMO-D-0001",
      fullNameEnc: "enc:demo-name-1", nationalIdEnc: "enc:demo-nid-1",
      nationalIdIdx: "idx-demo-0001", phoneEnc: "enc:demo-phone-1",
      birthDate: "1998-05-14", sex: "male", addressGovernorate: "Cairo" },
    { id: ids.donor2, centerId: ids.centerMain,
      fullNameEnc: "enc:demo-name-2", nationalIdEnc: "enc:demo-nid-2",
      nationalIdIdx: "idx-demo-0002", birthDate: "2001-11-02",
      sex: "female", addressGovernorate: "Giza" },
  ]).onConflictDoNothing();

  // donor-registry.ts
  await db.insert(donorRegistry).values([
    { idIdx: "idx-demo-0001", fitness: "fit",
      lastDonationAt: new Date("2026-12-10T09:30:00Z"), lastCenterId: ids.centerMain },
    { idIdx: "idx-demo-0002", fitness: "deferred_temp",
      deferredUntil: new Date("2027-03-01T00:00:00Z"), lastCenterId: ids.centerMain },
  ]).onConflictDoNothing();

  // visits.ts
  await db.insert(visits).values([
    { id: ids.visit1, donorId: ids.donor1, centerId: ids.centerMain,
      visitAt: new Date("2026-12-10T09:00:00Z"), status: "collected" },
    { id: ids.visit2, donorId: ids.donor2, centerId: ids.centerMain,
      visitAt: new Date("2026-12-11T10:00:00Z"), status: "deferred" },
  ]).onConflictDoNothing();

  // consents.ts
  const signed = { visitId: ids.visit1, formVersion: "v1", recordedBy: ids.nurse };
  await db.insert(consents).values([
    { ...signed, type: "donation" },
    { ...signed, type: "testing_notification" },
  ]).onConflictDoNothing();

  // assessments.ts  (الأعمدة الـ numeric بتتكتب string)
  await db.insert(assessments).values([
    { visitId: ids.visit1, questionnaireVersion: "v1", answers: { recentSurgery: false },
      systolic: "120", diastolic: "80", pulse: "72", temperatureC: "36.80",
      weightKg: "78.50", hbGDl: "14.20", glucoseMgDl: "95", glucoseContext: "random",
      ruleResults: [{ code: "donor.min_hb", passed: true }],
      policyVersionId: ids.policy, decision: "accepted", decidedBy: ids.physician },
    { visitId: ids.visit2, questionnaireVersion: "v1", answers: { recentSurgery: false },
      hbGDl: "10.80", weightKg: "55",
      ruleResults: [{ code: "donor.min_hb", passed: false }],
      policyVersionId: ids.policy, decision: "deferred", decidedBy: ids.physician,
      medicalReasonCode: "LOW_HB", deferredUntil: new Date("2027-03-01T00:00:00Z") },
  ]).onConflictDoNothing();

  // donations.ts
  await db.insert(donations).values({
    id: ids.donation1,
    visitId: ids.visit1,
    collectedAt: new Date("2026-12-10T09:30:00Z"),
    collectedBy: ids.nurse,
    responsiblePhysicianId: ids.physician,
    bagType: "triple",
    anticoagulantSolution: "CPDA-1",
    lotNo: "DEMO-LOT-01",
  }).onConflictDoNothing();
}
