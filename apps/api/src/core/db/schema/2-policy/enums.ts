import {pgEnum} from "drizzle-orm/pg-core";

export const policyVersionStatusEnum = pgEnum(
    "policy_version_status", 
    ["draft", "pending", "active", "archived"]
);



