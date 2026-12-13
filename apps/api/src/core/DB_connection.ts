import "dotenv/config";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

export const sql = postgres(databaseUrl, {
  max: 10,
  prepare: false,
});

export const db = drizzle(sql);

// Keep encoded values unchanged; serialize raw timestamp Date parameters.
sql.options.serializers[1184] = (value) =>
  value instanceof Date ? value.toISOString() : value;