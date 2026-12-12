import { db } from "../core/DB_connection.js";
import {
  bloodUnits, unitEvents, unitStatusTransitions,
} from "../core/db/schema/4-units/index.js";
import { ids } from "./ids.js";

export async function seedUnits() {
  // unit-status-transitions.ts  (من جدول 7.1 في الأركتكتشر)
  const CP = "center_physician" as const;
  const BM = "blood_bank_manager" as const;
  const TD = "treating_doctor" as const;
  const t = <F, T, R>(fromStatus: F, toStatus: T, allowedRoles: R[]) =>
    ({ fromStatus, toStatus, allowedRoles });

  await db.insert(unitStatusTransitions).values([
    t("quarantined" as const, "released" as const, [CP]),
    t("quarantined" as const, "blocked" as const, []), // [] = النظام بس
    t("blocked" as const, "quarantined" as const, [CP]),
    t("blocked" as const, "discarded" as const, [CP]),
    t("released" as const, "reserved" as const, [BM]),
    t("released" as const, "blocked" as const, [BM, CP]),
    t("released" as const, "expired" as const, []),
    t("reserved" as const, "expired" as const, []),
    t("quarantined" as const, "expired" as const, []),
    t("released" as const, "recalled" as const, [BM, CP]),
    t("reserved" as const, "recalled" as const, [BM, CP]),
    t("reserved" as const, "released" as const, [BM]),
    t("reserved" as const, "issued" as const, [BM]),
    t("issued" as const, "in_transit" as const, [BM]),
    t("issued" as const, "returned" as const, [BM]),
    t("in_transit" as const, "received" as const, [TD, BM]),
    t("in_transit" as const, "returned" as const, [TD, BM]),
    t("returned" as const, "quarantined" as const, [BM, CP]),
    t("returned" as const, "discarded" as const, [CP]),
    t("expired" as const, "discarded" as const, [BM, CP]),
    t("recalled" as const, "discarded" as const, [BM, CP]),
    t("recalled" as const, "quarantined" as const, [CP]),
  ]).onConflictDoNothing();

  // blood-units.ts  (وحدة متاحة ووحدة لسه في الحجر)
  const common = {
    donationId: ids.donation1, abo: "O" as const, rh: "positive" as const,
    centerId: ids.centerMain,
  };
  await db.insert(bloodUnits).values([
    { ...common, id: ids.unit1, unitNumber: "DEMO-U-0001", labelCode: "LBL-0001",
      component: "red_cells", status: "released",
      expiryAt: new Date("2027-01-14T09:30:00Z") },
    { ...common, id: ids.unit2, unitNumber: "DEMO-U-0002",
      component: "plasma", status: "quarantined",
      expiryAt: new Date("2027-12-10T09:30:00Z") },
  ]).onConflictDoNothing();

  // unit-events.ts  (IDs ثابتة عشان ما تتكررش)
  const event = (n: number) => `00000000-0000-4000-8300-0000000001${String(n).padStart(2, "0")}`;
  const collected = new Date("2026-12-10T09:30:00Z");
  await db.insert(unitEvents).values([
    { id: event(1), unitId: ids.unit1, eventType: "collected", toStatus: "quarantined",
      actorId: ids.nurse, eventAt: collected },
    { id: event(2), unitId: ids.unit2, eventType: "collected", toStatus: "quarantined",
      actorId: ids.nurse, eventAt: collected },
    { id: event(3), unitId: ids.unit1, eventType: "status_change",
      fromStatus: "quarantined", toStatus: "released",
      actorId: ids.physician, eventAt: new Date("2026-12-11T12:00:00Z") },
  ]).onConflictDoNothing();
}
