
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


