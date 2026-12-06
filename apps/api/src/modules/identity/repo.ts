
import { User, users, auditEvents } from "../../core/db/schema/index.js"

import { db } from "../../core/DB_connection.js";
import { eq } from "drizzle-orm";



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
