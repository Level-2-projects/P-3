import argon2 from "argon2";
import {Request} from "express"
import { createSession } from "../../core/auth/session-service.js";
import * as repo from "./repo.js";
import type { LoginInput } from "./schema.js";
import { loginSchema } from "./schema.js";
import { checkUserStatus,LoginError } from "./errors.js";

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


