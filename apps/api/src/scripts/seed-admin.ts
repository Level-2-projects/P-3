import "dotenv/config";
import argon2 from "argon2";
import { db } from "../core/DB_connection.js";
import { institutions, users } from "../core/db/schema/index.js";

const email = process.env.SEED_ADMIN_EMAIL!;
const password = process.env.SEED_ADMIN_PASSWORD!;

const [institution] = await db
  .insert(institutions)
  .values({ name: "BloodNet Admin", kind: "health_body" })
  .returning({ id: institutions.id });
    
if (!institution) {
  console.error("Failed to create institution");
  process.exit(1);
}

await db.insert(users).values({
  institutionId: institution?.id,
  role: "system_admin",
  email,
  passwordHash: await argon2.hash(password),
  status: "active",
});

console.log("system admin created:", email);
process.exit(0);