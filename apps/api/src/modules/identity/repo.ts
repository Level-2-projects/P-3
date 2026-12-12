
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  auditEvents,
  bloodCenters,
  centerLicenses,
  institutions,
  users,
  type User,
} from "../../core/db/schema/index.js";

import { db } from "../../core/DB_connection.js";


// find user (><)
export async function findUserByEmail(email: string) : 
Promise<User | null>
{
    const now = new Date();
    const [user] = await db.select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1); // limit used to ensure only one user is returned, even if multiple users have the same email (which should not happen in a well-designed system :)) 

    return user || null;
}


const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;

// logins----------------------------------------------------------
export async function canLogIn(user: User): Promise<boolean> {
  if (!user.lockedUntil) return true;
  if (user.lockedUntil > new Date()) return false; 

  await db.update(users)
    .set({ failedLogins: 0, lockedUntil: null, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  user.failedLogins = 0; 
  user.lockedUntil = null;
  return true;
}

export async function updateFailedLogin(user: User): Promise<void> {
  const failed = user.failedLogins + 1;

  await db.update(users)
    .set({
      failedLogins: failed,
      lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MS) : null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));
}


export async function updateFailedLoginAuditEvent(user : User, requestId : string):
Promise<void>{

    await db.insert(auditEvents).values({
      actorId: user.id,
      actorRole: user.role,
      institutionId: user.institutionId,
      centerId: user.centerId,
      action: user.failedLogins + 1 >= MAX_FAILED ? "login_lockout" : "login",
      entityType: "user",
      entityId: user.id,
      outcome: "failed",
      requestId: requestId,
      meta: {
        reason: "invalid_password",
      },
    });

}
// sessions
export async function updateUserSession(user:User):Promise<void>
{
  const now = new Date();

     await db
    .update(users)
    .set({
      failedLogins: 0,
      lockedUntil: null,
      lastLoginAt: now,
      updatedAt: now,
    })
    .where(eq(users.id, user.id));
}

export async function createSessionAuditEvent(user : User, requestId : string):Promise<void>
{
    await db.insert(auditEvents).values({
    actorId: user.id,
    actorRole: user.role,
    institutionId: user.institutionId,
    centerId: user.centerId,
    action: "login",
    entityType: "user",
    entityId: user.id,
    outcome: "success",
    requestId: requestId,
  });
}

// ------------institution related functions----------------
export async function createInstitution(data: {
  name: string;
  kind: "hospital" | "university" | "health_body";
  governorate?: string;
}) {
  const [institution] = await db
    .insert(institutions)
    .values(data)
    .returning();
  
    if (!institution) {
    throw new Error("Failed to create institution");
  }

  return institution;
}
export async function createInstitutionAuditEvent(input: {
  actor: User;
  action: string;
  entityType: string;
  entityId: string;
  requestId: string;
}): Promise<void> {
  await db.insert(auditEvents).values({
    actorId: input.actor.id,
    actorRole: input.actor.role,
    institutionId: input.actor.institutionId,
    centerId: input.actor.centerId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    outcome: "success",
    requestId: input.requestId,
  });
}
export async function readInstitutions() {
  return await db.select().from(institutions);
}
//-------------------------------------------------
//users
export async function createUser(data: {
  institutionId: string;
  centerId: string | null;
  role:
    | "treating_doctor"
    | "center_physician"
    | "blood_bank_manager"
    | "lab_tech"
    | "reception_nurse"
    | "facility_admin";
  email: string;
  passwordHash: string;
  professionalLicenseNo?: string;
}) {
  const [user] = await db.insert(users).values(data).returning({
    id: users.id,
    email: users.email,
    role: users.role,
    institutionId: users.institutionId,
    centerId: users.centerId,
  });

  if (!user) {
    throw new Error("Failed to create user");
  }

  return user;
}
export async function findInstitutionById(institutionId: string) {
  const [institution] = await db
    .select({ id: institutions.id })
    .from(institutions)
    .where(eq(institutions.id, institutionId))
    .limit(1);
  return institution ?? null;
}

export async function findCenterById(centerId: string) {
  const [center] = await db
    .select({
      id: bloodCenters.id,
      institutionId: bloodCenters.institutionId,
    })
    .from(bloodCenters)
    .where(eq(bloodCenters.id, centerId))
    .limit(1);
  return center ?? null;
}
export async function createAuditEvent(input: {
  actor: User;
  action: string;
  entityType: string;
  entityId: string;
  requestId: string;
}): Promise<void> {
  await db.insert(auditEvents).values({
    actorId: input.actor.id,
    actorRole: input.actor.role,
    institutionId: input.actor.institutionId,
    centerId: input.actor.centerId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    outcome: "success",
    requestId: input.requestId,
  });
}
//------------------------------------------------------------------

export async function readAuditEvent(){

  const AuditEvent = await db.select().from(auditEvents);

  return AuditEvent;

}
//-------------------------------------------------------------

export async function createCenter(data: {
  name: string;
  type: "collection" | "storage";
  institutionId?: string | null;
  latitude?: number;
  longitude?: number;
}) {
  const [center] = await db
    .insert(bloodCenters)
    .values({
      name: data.name,
      type: data.type,
      institutionId: data.institutionId ?? null,
      latitude: data.latitude !== undefined ? String(data.latitude) : null,
      longitude: data.longitude !== undefined ? String(data.longitude) : null,
    })
    .returning();

  if (!center) {
    throw new Error("Failed to create center");
  }

  return center;
}
export async function listInstitutions(limit: number) {
  const rows = await db
    .select({
      id: institutions.id,
      name: institutions.name,
      kind: institutions.kind,
      governorate: institutions.governorate,
      status: institutions.status,
      createdAt: institutions.createdAt,
    })
    .from(institutions)
    .orderBy(asc(institutions.name), asc(institutions.id))
    .limit(limit);

  const centerCounts = await db
    .select({
      institutionId: bloodCenters.institutionId,
      count: sql<number>`count(*)::int`,
    })
    .from(bloodCenters)
    .groupBy(bloodCenters.institutionId);
  const userCounts = await db
    .select({
      institutionId: users.institutionId,
      count: sql<number>`count(*)::int`,
    })
    .from(users)
    .groupBy(users.institutionId);
  const centersByInstitution = new Map(
    centerCounts
      .filter((row) => row.institutionId !== null)
      .map((row) => [row.institutionId!, row.count]),
  );
  const usersByInstitution = new Map(
    userCounts.map((row) => [row.institutionId, row.count]),
  );

  return rows.map((row) => ({
    ...row,
    status: row.status === "inactive" ? "suspended" : row.status,
    centersCount: centersByInstitution.get(row.id) ?? 0,
    usersCount: usersByInstitution.get(row.id) ?? 0,
  }));
}

export async function listCenters(input: {
  limit: number;
  institutionId?: string;
}) {
  const selection = {
    id: bloodCenters.id,
    name: bloodCenters.name,
    type: bloodCenters.type,
    institutionId: bloodCenters.institutionId,
    latitude: bloodCenters.latitude,
    longitude: bloodCenters.longitude,
    status: bloodCenters.status,
    createdAt: bloodCenters.createdAt,
    institutionName: institutions.name,
  };
  const query = db
    .select(selection)
    .from(bloodCenters)
    .leftJoin(institutions, eq(bloodCenters.institutionId, institutions.id));

  let centers;
  if (input.institutionId) {
    centers = await query
      .where(eq(bloodCenters.institutionId, input.institutionId))
      .orderBy(asc(bloodCenters.name), asc(bloodCenters.id))
      .limit(input.limit);
  } else {
    centers = await query
      .orderBy(asc(bloodCenters.name), asc(bloodCenters.id))
      .limit(input.limit);
  }

  if (centers.length === 0) {
    return [];
  }

  const centerIds = centers.map((center) => center.id);
  const licenses = await db
    .select()
    .from(centerLicenses)
    .where(inArray(centerLicenses.centerId, centerIds))
    .orderBy(desc(centerLicenses.validTo), asc(centerLicenses.activity));
  const licensesByCenter = new Map<string, typeof licenses>();

  for (const license of licenses) {
    const centerLicensesForCenter =
      licensesByCenter.get(license.centerId) ?? [];
    centerLicensesForCenter.push(license);
    licensesByCenter.set(license.centerId, centerLicensesForCenter);
  }

  return centers.map((center) => ({
    id: center.id,
    name: center.name,
    type: center.type,
    institutionId: center.institutionId,
    institutionName: center.institutionName,
    lat: center.latitude === null ? null : Number(center.latitude),
    lng: center.longitude === null ? null : Number(center.longitude),
    status: center.status === "inactive" ? "suspended" : center.status,
    licenses: licensesByCenter.get(center.id) ?? [],
  }));
}

export async function listUsers(input: {
  limit: number;
  institutionId?: string;
}) {
  const selection = {
    id: users.id,
    institutionId: users.institutionId,
    centerId: users.centerId,
    role: users.role,
    email: users.email,
    professionalLicenseNo: users.professionalLicenseNo,
    status: users.status,
    lockedUntil: users.lockedUntil,
    createdAt: users.createdAt,
    institutionName: institutions.name,
    centerName: bloodCenters.name,
  };
  const query = db
    .select(selection)
    .from(users)
    .innerJoin(institutions, eq(users.institutionId, institutions.id))
    .leftJoin(bloodCenters, eq(users.centerId, bloodCenters.id));

  let rows;
  if (input.institutionId) {
    rows = await query
      .where(eq(users.institutionId, input.institutionId))
      .orderBy(desc(users.createdAt), asc(users.id))
      .limit(input.limit);
  } else {
    rows = await query
      .orderBy(desc(users.createdAt), asc(users.id))
      .limit(input.limit);
  }

  return rows.map((row) => ({
    ...row,
    status:
      row.lockedUntil && row.lockedUntil > new Date()
        ? "locked"
        : row.status === "active"
          ? "active"
          : "suspended",
  }));
}

export async function listCenterLicenses(input: {
  centerId: string;
  institutionId?: string;
}) {
  const centerConditions = [eq(bloodCenters.id, input.centerId)];
  if (input.institutionId) {
    centerConditions.push(
      eq(bloodCenters.institutionId, input.institutionId),
    );
  }

  const [center] = await db
    .select({ id: bloodCenters.id })
    .from(bloodCenters)
    .where(and(...centerConditions))
    .limit(1);

  if (!center) {
    return null;
  }

  return db
    .select()
    .from(centerLicenses)
    .where(eq(centerLicenses.centerId, input.centerId))
    .orderBy(desc(centerLicenses.validTo), asc(centerLicenses.activity));
}

export async function createCenterLicense(input: {
  centerId: string;
  activity: "collect" | "test" | "store" | "issue";
  licenseNo: string;
  validFrom: Date;
  validTo: Date;
  actor: User;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    const [center] = await tx
      .select({ id: bloodCenters.id })
      .from(bloodCenters)
      .where(eq(bloodCenters.id, input.centerId))
      .limit(1);

    if (!center) {
      return null;
    }

    const [license] = await tx
      .insert(centerLicenses)
      .values({
        centerId: input.centerId,
        activity: input.activity,
        licenseNo: input.licenseNo,
        validFrom: input.validFrom,
        validTo: input.validTo,
        verifiedBy: input.actor.id,
      })
      .returning();

    if (!license) {
      throw new Error("Failed to create center license");
    }

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.centerId,
      action: "center_license_create",
      entityType: "center_license",
      entityId: license.id,
      outcome: "success",
      requestId: input.requestId,
    });

    return license;
  });
}

export async function updateUserStatus(input: {
  userId: string;
  status: "active" | "inactive" | "suspended";
  institutionId?: string;
  actor: User;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    const conditions = [eq(users.id, input.userId)];
    if (input.institutionId) {
      conditions.push(eq(users.institutionId, input.institutionId));
    }

    const [user] = await tx
      .update(users)
      .set({ status: input.status, updatedAt: new Date() })
      .where(and(...conditions))
      .returning({
        id: users.id,
        institutionId: users.institutionId,
        centerId: users.centerId,
        role: users.role,
        email: users.email,
        status: users.status,
      });

    if (!user) {
      return null;
    }

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.actor.centerId,
      action: "user_status_update",
      entityType: "user",
      entityId: user.id,
      outcome: "success",
      requestId: input.requestId,
      meta: { status: input.status },
    });

    return user;
  });
}
