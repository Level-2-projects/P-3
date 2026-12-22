import {sql} from "drizzle-orm";

import {
    check, // Check constraint
    integer,
    pgTable,
    timestamp,
    uniqueIndex, 
    uuid, // UUID column type
    varchar,
    text
} from "drizzle-orm/pg-core";

import {policyVersionStatusEnum} from "./enums.js";

import {users} from "../1-core/users.js";


export const policyVersions = pgTable(
    "policy_versions",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        
        versionNo: integer("version_no").notNull(),
        
        status : policyVersionStatusEnum("status").notNull().default("draft"),
        
        createdBy : uuid("created_by").notNull()
        .references(() => users.id,{onDelete: "restrict"}),
        
        approvedBy : uuid("approved_by")
        .references(() => users.id,{onDelete: "restrict"}),
    
        clinicalSignoffName : varchar("clinical_signoff_name", {length: 255}),

        clinicalSignoffRef: text("clinical_signoff_ref"),

        effectiveFrom: timestamp("effective_from",{
            withTimezone: true,
            mode : "date"
        }),

        changeReason: text("change_reason")},
        
        (table) => ({
            versionNoUnique: uniqueIndex(
                "policy_versions_version_no_unique",
            ).on(table.versionNo, table.id),
            differentApprover: check(
                "policy_versions_different_approver_check",
                sql`${table.approvedBy} is null or ${table.approvedBy} <> ${table.createdBy}`,
            ),
        })
);
export type PolicyVersion = typeof policyVersions.$inferSelect;
export type NewPolicyVersion = typeof policyVersions.$inferInsert;

