
  import { User } from "../../core/db/schema/1-core/users.js"

  //errors
  export type LoginErrorCode =
    | "INVALID_CREDENTIALS"
    | "ACCOUNT_INACTIVE"
    | "ACCOUNT_LOCKED";

  export class LoginError extends Error {
    constructor(public readonly code: LoginErrorCode) {
      super(code); // prints the error message to the console
      this.name = "LoginError"; // sets the error name to "LoginError"
    }
  }


  export function checkUserStatus(user : User,now : Date): void { 
      if (user.status !== "active") {
          throw new LoginError("ACCOUNT_INACTIVE");
      }
  }

export type CreateUserErrorCode =
  | "EMAIL_TAKEN"
  | "FORBIDDEN_INSTITUTION"
  | "INSTITUTION_NOT_FOUND"
  | "CENTER_NOT_FOUND"
  | "CENTER_INSTITUTION_MISMATCH";
export class CreateUserError extends Error {
  constructor(public readonly code: CreateUserErrorCode) {
    super(code);
    this.name = "CreateUserError";
  }
}
export class CreateCenterError extends Error {
  constructor(public readonly code: "INSTITUTION_NOT_FOUND") {
    super(code);
    this.name = "CreateCenterError";
  }
}

export type IdentityConflictCode =
  | "DUPLICATE_LICENSE"
  | "CANNOT_CHANGE_OWN_STATUS";

export class IdentityConflictError extends Error {
  constructor(public readonly code: IdentityConflictCode) {
    super(code);
    this.name = "IdentityConflictError";
  }
}
