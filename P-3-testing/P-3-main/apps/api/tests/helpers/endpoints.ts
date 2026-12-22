export const ALL_ROLES = [
  "treating_doctor",
  "center_physician",
  "blood_bank_manager",
  "lab_tech",
  "reception_nurse",
  "facility_admin",
  "system_admin",
] as const;

export type Role = (typeof ALL_ROLES)[number];

export interface Endpoint {
  method: "GET" | "POST" | "PATCH";
  path: string;
  roles: readonly Role[] | "any";
}

const ID = "00000000-0000-4000-8000-000000000001";

export const PROTECTED_ENDPOINTS: Endpoint[] = [

  { method: "GET", path: "/me", roles: "any" },
  { method: "POST", path: "/institutions", roles: ["system_admin"] },
  { method: "POST", path: "/users", roles: ["system_admin", "facility_admin"] },
  { method: "GET", path: "/audit-events", roles: ["system_admin"] },
  { method: "POST", path: "/centers", roles: ["system_admin"] },
  { method: "POST", path: `/centers/${ID}/licenses`, roles: ["system_admin"] },
  { method: "PATCH", path: `/users/${ID}/status`, roles: ["system_admin", "facility_admin"] },
  { method: "GET", path: "/institutions", roles: ["system_admin"] },
  { method: "GET", path: "/centers", roles: ["system_admin", "facility_admin"] },
  { method: "GET", path: `/centers/${ID}/licenses`, roles: ["system_admin", "facility_admin"] },
  { method: "GET", path: "/users", roles: ["system_admin", "facility_admin"] },

  { method: "GET", path: "/audit", roles: ["system_admin"] },
  { method: "GET", path: "/policy/active", roles: "any" },
  { method: "GET", path: "/policy/drafts", roles: ["system_admin"] },
  { method: "POST", path: "/policy/drafts", roles: ["system_admin"] },
  { method: "POST", path: `/policy/drafts/${ID}/approve`, roles: ["system_admin"] },
  { method: "POST", path: `/policy/drafts/${ID}/signoff`, roles: ["system_admin"] },
  { method: "GET", path: "/kb", roles: ["system_admin"] },
  { method: "POST", path: "/kb", roles: ["system_admin"] },
  { method: "POST", path: `/kb/${ID}/submit`, roles: ["system_admin"] },
  { method: "POST", path: `/kb/${ID}/review`, roles: ["system_admin"] },

  { method: "POST", path: "/donors/lookup", roles: ["reception_nurse"] },
  { method: "POST", path: "/donors", roles: ["reception_nurse"] },
  { method: "PATCH", path: `/donors/${ID}`, roles: ["reception_nurse"] },
  { method: "POST", path: "/visits", roles: ["reception_nurse"] },
  { method: "POST", path: `/visits/${ID}/consents`, roles: ["reception_nurse"] },
  { method: "POST", path: `/visits/${ID}/assessment`, roles: ["reception_nurse"] },
  { method: "POST", path: `/visits/${ID}/decision`, roles: ["center_physician"] },
  { method: "GET", path: "/visits", roles: ["center_physician"] },
  { method: "POST", path: "/donations", roles: ["reception_nurse", "center_physician"] },

  { method: "POST", path: "/requests", roles: ["treating_doctor"] },
  { method: "GET", path: "/requests", roles: ["treating_doctor"] },
  { method: "GET", path: `/requests/${ID}`, roles: ["treating_doctor"] },
  { method: "POST", path: `/requests/${ID}/cancel`, roles: ["treating_doctor"] },
  { method: "GET", path: "/inbox/requests", roles: ["blood_bank_manager"] },
  { method: "POST", path: `/requests/${ID}/offers`, roles: ["blood_bank_manager"] },
  { method: "POST", path: "/patients/lookup", roles: ["treating_doctor"] },

  { method: "GET", path: "/offers", roles: ["blood_bank_manager"] },
  { method: "POST", path: `/offers/${ID}/approve`, roles: ["treating_doctor"] },
  { method: "POST", path: `/offers/${ID}/paper-verification`, roles: ["blood_bank_manager"] },
  { method: "POST", path: `/offers/${ID}/patient-sample`, roles: ["blood_bank_manager"] },
  { method: "GET", path: `/offers/${ID}/patient-identity`, roles: ["blood_bank_manager", "lab_tech"] },
  { method: "POST", path: `/samples/${ID}/typing`, roles: ["lab_tech"] },
  { method: "POST", path: `/typing/${ID}/review`, roles: ["lab_tech"] },
  { method: "POST", path: `/reservations/${ID}/crossmatch`, roles: ["lab_tech"] },
  { method: "POST", path: `/crossmatch/${ID}/review`, roles: ["lab_tech"] },
  { method: "GET", path: "/lab/crossmatches", roles: ["lab_tech"] },
  { method: "GET", path: `/requests/${ID}/form`, roles: ["treating_doctor"] },

  { method: "GET", path: "/units/TEST-UNIT-0001", roles: ["blood_bank_manager"] },
  { method: "GET", path: `/donations/${ID}/units`, roles: ["blood_bank_manager"] },
  { method: "GET", path: "/inventory/expired", roles: ["blood_bank_manager"] },
  { method: "GET", path: "/inventory", roles: ["blood_bank_manager"] },
  { method: "POST", path: `/units/${ID}/removal`, roles: ["blood_bank_manager"] },
  { method: "POST", path: `/units/${ID}/evaluation`, roles: ["blood_bank_manager", "center_physician"] },
  { method: "POST", path: "/temperature-logs", roles: ["blood_bank_manager"] },
  { method: "GET", path: "/temperature-logs", roles: ["blood_bank_manager"] },

  { method: "POST", path: `/units/${ID}/results`, roles: ["lab_tech"] },
  { method: "POST", path: `/results/${ID}/review`, roles: ["lab_tech"] },
  { method: "POST", path: `/units/${ID}/approve-and-release`, roles: ["center_physician"] },
  { method: "POST", path: `/units/${ID}/decisions`, roles: ["center_physician"] },
  { method: "GET", path: "/lab/units", roles: ["lab_tech"] },
  { method: "GET", path: "/lab/typing", roles: ["lab_tech"] },
  { method: "GET", path: "/release-queue", roles: ["center_physician"] },

  { method: "POST", path: `/offers/${ID}/issue`, roles: ["blood_bank_manager"] },
  { method: "POST", path: `/offers/${ID}/dispatch`, roles: ["blood_bank_manager"] },
  { method: "POST", path: `/offers/${ID}/handover`, roles: ["blood_bank_manager"] },
  { method: "POST", path: `/transfer-items/${ID}/receive`, roles: ["treating_doctor"] },
  { method: "POST", path: `/transfer-items/${ID}/return`, roles: ["treating_doctor", "blood_bank_manager"] },
  { method: "POST", path: `/donations/${ID}/recall`, roles: ["blood_bank_manager", "center_physician"] },
  { method: "GET", path: `/documents/receipt/${ID}`, roles: ["blood_bank_manager", "treating_doctor"] },
];

export const PUBLIC_ENDPOINTS: Endpoint[] = [
  { method: "POST", path: "/auth/login", roles: "any" },
  { method: "POST", path: "/auth/logout", roles: "any" },
  { method: "GET", path: "/public/centers", roles: "any" },
  { method: "GET", path: "/kb/published", roles: "any" },
];

export function fakeUser(role: Role) {
  return {
    id: "00000000-0000-4000-8000-0000000000aa",
    institutionId: "00000000-0000-4000-8000-0000000000bb",
    centerId: "00000000-0000-4000-8000-0000000000cc",
    role,
    email: `${role}@example.test`,
    status: "active",
  };
}
