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

const governorateNames: Record<string, string> = {
  alexandria: "الإسكندرية",
  cairo: "القاهرة",
  giza: "الجيزة",
  aswan: "أسوان",
  qena: "قنا",
  luxor: "الأقصر",
  sohag: "سوهاج",
  beheira: "البحيرة",
  north_sinai: "شمال سيناء",
  south_sinai: "جنوب سيناء",
  suez: "السويس",
  ismailia: "الإسماعيلية",
  port_said: "بورسعيد",
  damietta: "دمياط",
  new_valley: "الوادي الجديد",
  kafr_el_sheikh: "كفر الشيخ",
  sharqia: "الشرقية",
  gharbia: "الغربية",
  matrouh: "مطروح",
  asyut: "أسيوط",
  minya: "المنيا",
  beni_suef: "بني سويف",
  faiyum: "الفيوم",
  monufia: "المنوفية",
  qalyubia: "القليوبية",
  red_sea: "البحر الأحمر",
};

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
    const governorate = filters.governorate.trim();
    const code = governorate.toLowerCase();
    const arabicName = governorateNames[code];
    conditions.push(
      or(
        ilike(institutions.governorate, `%${governorate}%`),
        ...(arabicName
          ? [ilike(institutions.governorate, `%${arabicName}%`)]
          : []),
      )!,
    );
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
