import { db } from "../core/DB_connection.js";
import {
  institutions, bloodCenters, centerLicenses, users, sessions, auditEvents,
} from "../core/db/schema/1-core/index.js";
import { ids } from "./ids.js";

export async function seedCore() {
  // institutions.ts
  await db.insert(institutions).values([
    { id: ids.hospital, name: "Demo General Hospital", kind: "hospital", governorate: "Cairo" },
    { id: ids.university, name: "Demo University", kind: "university", governorate: "Giza" },
  ]).onConflictDoNothing();

  // blood-centers.ts
  await db.insert(bloodCenters).values([
    { id: ids.centerMain, name: "Demo Blood Center", type: "collection",
      institutionId: ids.hospital, latitude: "30.0444", longitude: "31.2357" },
    { id: ids.centerStorage, name: "Demo Storage Bank", type: "storage",
      institutionId: ids.university, latitude: "30.0131", longitude: "31.2089" },
  ]).onConflictDoNothing();

  // users.ts  (الـ passwordHash وهمي، مش هينفع تعمل بيه login)
  const hash = "demo-not-a-real-hash";
  const inMain = { institutionId: ids.hospital, centerId: ids.centerMain, passwordHash: hash };
  await db.insert(users).values([
    { ...inMain, id: ids.sysAdmin, role: "system_admin", email: "admin@demo.test" },
    { ...inMain, id: ids.physician, role: "center_physician", email: "physician@demo.test",
      professionalLicenseNo: "DEMO-CP-001" },
    { ...inMain, id: ids.nurse, role: "reception_nurse", email: "nurse@demo.test" },
    { ...inMain, id: ids.labTech, role: "lab_tech", email: "lab@demo.test" },
    { ...inMain, id: ids.bankManager, role: "blood_bank_manager", email: "manager@demo.test" },
    { id: ids.doctor, institutionId: ids.hospital, passwordHash: hash,
      role: "treating_doctor", email: "doctor@demo.test", professionalLicenseNo: "DEMO-TD-001" },
  ]).onConflictDoNothing();

  // center-licenses.ts
  const dates = {
    validFrom: new Date("2026-01-01T00:00:00Z"),
    validTo: new Date("2027-12-31T00:00:00Z"),
    verifiedBy: ids.sysAdmin,
  };
  await db.insert(centerLicenses).values([
    { ...dates, centerId: ids.centerMain, activity: "collect", licenseNo: "DEMO-LIC-C1" },
    { ...dates, centerId: ids.centerMain, activity: "test", licenseNo: "DEMO-LIC-T1" },
    { ...dates, centerId: ids.centerMain, activity: "issue", licenseNo: "DEMO-LIC-I1" },
    { ...dates, centerId: ids.centerStorage, activity: "store", licenseNo: "DEMO-LIC-S1" },
  ]).onConflictDoNothing();

  // sessions.ts
  await db.insert(sessions).values({
    userId: ids.nurse,
    tokenHash: "demo-token-hash-0001",
    expiresAt: new Date("2027-01-01T00:00:00Z"),
    ip: "127.0.0.1",
  }).onConflictDoNothing();

  // audit-events.ts  (ID ثابت عشان ما يتكررش)
  await db.insert(auditEvents).values({
    id: "00000000-0000-4000-8000-000000000031",
    actorId: ids.nurse,
    actorRole: "reception_nurse",
    institutionId: ids.hospital,
    centerId: ids.centerMain,
    action: "donor.register",
    entityType: "donor",
    entityId: ids.donor1,
    outcome: "success",
    meta: { synthetic: true },
  }).onConflictDoNothing();
}
