
import { User, users, auditEvents, institutions, AuditEvent,bloodCenters  } from "../../core/db/schema/index.js"

import { db } from "../../core/DB_connection.js";
import { eq } from "drizzle-orm";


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
  centerId: string;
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
export async function getUsers(){
  const usersList = await db.select().from(users);
  return usersList;
}
//-------------------------------------------------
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
export async function getCenters() {
  const centers = await db.select().from(bloodCenters);
  return centers;
}
