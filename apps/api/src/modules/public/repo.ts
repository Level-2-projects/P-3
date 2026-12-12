import {
  and,
  asc,
  eq,
  exists,
  gte,
  ilike,
  isNotNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { db } from "../../core/DB_connection.js";
import {
  bloodCenters,
  centerLicenses,
  institutions,
} from "../../core/db/schema/index.js";
import type { PublicCenterQuery } from "./schema.js";

export async function listPublicCenters(filters: PublicCenterQuery) {
  const now = new Date();
  const conditions = [
    eq(bloodCenters.type, "collection"),
    eq(bloodCenters.status, "active"),
    isNotNull(bloodCenters.latitude),
    isNotNull(bloodCenters.longitude),
    exists(
      db
        .select({ one: sql`1` })
        .from(centerLicenses)
        .where(
          and(
            eq(centerLicenses.centerId, bloodCenters.id),
            eq(centerLicenses.activity, "collect"),
            lte(centerLicenses.validFrom, now),
            gte(centerLicenses.validTo, now),
          ),
        ),
    ),
  ];

  if (filters.governorate) {
    conditions.push(ilike(institutions.governorate, `%${filters.governorate}%`));
  }
  if (filters.search) {
    const searchTerm = `%${filters.search}%`;
    conditions.push(
      or(
        ilike(bloodCenters.name, searchTerm),
        ilike(institutions.name, searchTerm),
      )!,
    );
  }

  const centers = await db
    .select({
      id: bloodCenters.id,
      name: bloodCenters.name,
      governorate: institutions.governorate,
      latitude: bloodCenters.latitude,
      longitude: bloodCenters.longitude,
    })
    .from(bloodCenters)
    .leftJoin(institutions, eq(bloodCenters.institutionId, institutions.id))
    .where(and(...conditions))
    .orderBy(asc(bloodCenters.name), asc(bloodCenters.id));

  return centers.map((center) => ({
    id: center.id,
    name: center.name,
    governorate: center.governorate,
    lat: Number(center.latitude),
    lng: Number(center.longitude),
  }));
}
