import argon2 from "argon2";
import {Request} from "express"
import { createSession } from "../../core/auth/session-service.js";
import * as repo from "./repo.js";
import { checkUserStatus,LoginError,CreateUserError,CreateCenterError } from "./errors.js";
import type { LoginInput,loginSchema,CreateInstitutionInput,CreateCenterInput,CreateUserInput } from "./schema.js";
import type { User } from "../../core/db/schema/index.js";

export async function loginUser(input: {
  credentials: LoginInput;
  requestId: string;
  ip?: string;
  userAgentHash?: string | null;
}) {

  // check user email 
  const user = await repo.findUserByEmail(input.credentials.email);
  const now = new Date();
  

  if (!user) {
    throw new LoginError("INVALID_CREDENTIALS");
  }
  if (!await repo.canLogIn(user)) {
        throw new LoginError("ACCOUNT_LOCKED");
  }
  //--------------------------------


  // check user password
  const passwordValid = await argon2.verify(
    user.passwordHash,
    input.credentials.password,
  );

  if (!passwordValid) {
    await repo.updateFailedLogin(user);
    
    await repo.updateFailedLoginAuditEvent(user , input.requestId);
    throw new LoginError("INVALID_CREDENTIALS");
  
  }
  
  checkUserStatus(user, now);

  // create password if he passed with all of that
  const session = await createSession({
    userId: user.id,
    ip: input.ip,
    userAgentHash: input.userAgentHash,
  });

  await repo.updateUserSession(user);
  await repo.createSessionAuditEvent(user, input.requestId);

  return {
    user,
    session,
  };
}

export async function createInstitution(input: {
  data: CreateInstitutionInput;
  actor: User;
  requestId: string;
}) {
  const institution = await repo.createInstitution(input.data);

  await repo.createInstitutionAuditEvent({
    actor: input.actor,
    action: "institution_create",
    entityType: "institution",
    entityId: institution.id,
    requestId: input.requestId,
  });

  return institution;
}
export async function createUser(input: {
  data: CreateUserInput;
  actor: User;
  requestId: string;
}) {
  const { data, actor } = input;

  // facility_admin يضيف لمؤسسته بس
  if (actor.role === "facility_admin" && data.institutionId !== actor.institutionId) {
    throw new CreateUserError("FORBIDDEN_INSTITUTION");
  }

  const passwordHash = await argon2.hash(data.password);

  let user;
  try {
    user = await repo.createUser({
      institutionId: data.institutionId,
      centerId : data.centerId!,
      role: data.role,
      email: data.email,
      passwordHash,
      professionalLicenseNo: data.professionalLicenseNo,
    });
  } catch (error) {
    // Violation of unique email on postgres
    if ((error as { code?: string }).code === "23505") {
      throw new CreateUserError("EMAIL_TAKEN");
    }
    throw error;
  }

  await repo.createAuditEvent({
    actor,
    action: "user_create",
    entityType: "user",
    entityId: user.id,
    requestId: input.requestId,
  });

  return user;
}
//-------------------------------------------------
// Audit Events
export async function getAuditEvents() {
  const auditEvents = await repo.readAuditEvent();
  return auditEvents;
}
//--------------------------------------------------

export async function createCenter(input: {
  data: CreateCenterInput;
  actor: User;
  requestId: string;
}) {
  let center;
  try {
    center = await repo.createCenter(input.data);
  } catch (error) {
    // Violation of foreign key constraint on institutionId
    if ((error as { code?: string }).code === "23503") {
      throw new CreateCenterError("INSTITUTION_NOT_FOUND");
    }
    throw error;
  }

  await repo.createAuditEvent({
    actor: input.actor,
    action: "center_create",
    entityType: "blood_center",
    entityId: center.id,
    requestId: input.requestId,
  });

  return center;
}
export async function getInstitutions() {
  const institutions = await repo.readInstitutions();
  return institutions;
}
export async function getCenters() {
  const centers = await repo.getCenters();
  return centers;
}

export async function getUsers() {
  const usersList = await repo.getUsers();
  return usersList;
}