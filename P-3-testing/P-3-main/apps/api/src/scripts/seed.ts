import "dotenv/config";
import { writeFileSync } from "node:fs";
import argon2 from "argon2";
import { and, eq } from "drizzle-orm";
import { db } from "../core/DB_connection.js";
import {
  bloodCenters,
  centerLicenses,
  institutions,
  kbArticles,
  policyParameters,
  policyVersions,
  users,
} from "../core/db/schema/index.js";

type Role =
  | "treating_doctor"
  | "center_physician"
  | "blood_bank_manager"
  | "lab_tech"
  | "reception_nurse"
  | "facility_admin"
  | "system_admin";

type RawFacility = {
  name: string;
  type: string;
  address: string;
  governorate: string;
  lat: number | null;
  lng: number | null;
};

const SEED_DATA: { hospitals: RawFacility[]; blood_banks: RawFacility[] } = {
  hospitals: [
    {
      name: "مستشفيات جامعة القاهرة",
      type: "government_university",
      address: "26JG+JRF، قسم مصر القديمة",
      governorate: "محافظة القاهرة",
      lat: 30.031573,
      lng: 31.227061,
    },
    {
      name: "مستشفى الهرم",
      type: "government",
      address: "أولى الهرم، قسم العمرانية",
      governorate: "محافظة الجيزة",
      lat: 29.991288,
      lng: 31.151240,
    },
    {
      name: "مستشفى أم المصريين",
      type: "government",
      address: "2646+85H، صلاح سالم، رابعة، قسم الجيزة",
      governorate: "محافظة الجيزة",
      lat: 30.005663,
      lng: 31.209729,
    },
    // إضافات
    {
      name: "مستشفى دمنهور التعليمي",
      type: "government",
      address: "الجمهورية، سكنيدة، دمنهور",
      governorate: "محافظة البحيرة",
      lat: 31.053061,
      lng: 30.461045,
    },
  ],
  blood_banks: [
    {
      name: "Cairo University Hospital Blood Bank",
      type: "government_university",
      address: "26JH+HJH، قسم مصر القديمة",
      governorate: "محافظة القاهرة",
      lat: 30.031442,
      lng: 31.229107,
    },
    {
      name: "المركز الاقليمى لنقل الدم وتجميع البلازما بدار السلام",
      type: "government",
      address: "987 كورنيش النيل، مصر القديمة",
      governorate: "محافظة القاهرة",
      lat: 30.012342,
      lng: 31.228289,
    },
    {
      name: "المركز الإقليمي لنقل الدم بالعباسية",
      type: "government",
      address: "أمام مدرسة، العباسية",
      governorate: "محافظة القاهرة",
      lat: 30.065958,
      lng: 31.284944,
    },
    {
      name: "بنك دم المستشفى الرئيسي الجامعي",
      type: "government_university",
      address: "6W24+G56، المسلة شرق، العطارين",
      governorate: "محافظة الإسكندرية",
      lat: 31.201292,
      lng: 29.905384,
    },
    {
      name: "المركز القومى لنقل الدم National Blood Transfusion Center",
      type: "government",
      address: "26X6+MCG، العجوزة، قسم العمرانية",
      governorate: "محافظة الجيزة",
      lat: 30.049194,
      lng: 31.211065,
    },
    {
      name: "المركز القومى لنقل الدم",
      type: "government",
      address: "العجوزة، حي العجوزة، قسم العمرانية",
      governorate: "محافظة الجيزة",
      lat: 30.049198,
      lng: 31.210954,
    },
    // إضافات
    {
      name: "بنك الدم فرع كوم الدكة",
      type: "government",
      address: "كوم الدكة غرب، العطارين",
      governorate: "محافظة الإسكندرية",
      lat: 31.196262,
      lng: 29.910287,
    },
    {
      name: "بنك دم المركز الطبي لسكك حديد مصر",
      type: "government",
      address: "28 محمود سلامة، كوم الدكة غرب، العطارين",
      governorate: "محافظة الإسكندرية",
      lat: 31.194533,
      lng: 29.910941,
    },
    {
      name: "بنك الدم بدمنهور",
      type: "government",
      address: "3F26+X6W، شبرا، دمنهور",
      governorate: "محافظة البحيرة",
      lat: 31.052481,
      lng: 30.460588,
    },
    {
      name: "المركز الإقليمي لنقل الدم بدمنهور",
      type: "government",
      address: "RGHJ+X5M، شارع الجمهورية، الدلنجات",
      governorate: "محافظة البحيرة",
      lat: 30.829951,
      lng: 30.530433,
    },
  ],
};

// باسورد موحد وسهل للتجربة أثناء التطوير (غيره لو حابب)
const DEV_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "BloodNet@1234";

function mapInstKind(rawType: string): "hospital" | "university" | "health_body" {
  if (rawType.includes("university")) return "university";
  return "hospital";
}

function cleanGov(gov: string): string {
  return gov.replace(/^محافظة\s+/, "").trim();
}

/* ---------- helpers (idempotent: تقدر تشغله أكتر من مرة) ---------- */
async function ensureInstitution(
  name: string,
  kind: "hospital" | "university" | "health_body",
  governorate?: string,
  address?: string,
) {
  const [found] = await db.select().from(institutions).where(eq(institutions.name, name)).limit(1);
  if (found) return found;
  const [row] = await db
    .insert(institutions)
    .values({
      name,
      kind,
      governorate,
      ...(address ? { address } : {}),
    } as never)
    .returning();
  return row!;
}

async function ensureCenter(
  name: string,
  type: "collection" | "storage",
  institutionId: string,
  lat: number | null,
  lng: number | null,
  activities: Array<"collect" | "test" | "store" | "issue">,
  address?: string,
) {
  let [center] = await db.select().from(bloodCenters).where(eq(bloodCenters.name, name)).limit(1);
  const values = {
    name, type, institutionId, status: "active" as const,
    latitude: lat !== null ? String(lat) : null,
    longitude: lng !== null ? String(lng) : null,
  };
  [center] = center
    ? await db.update(bloodCenters).set(values).where(eq(bloodCenters.id, center.id)).returning()
    : await db.insert(bloodCenters).values(values).returning();
  const from = new Date();
  const to = new Date(Date.now() + 3 * 365 * 24 * 3600 * 1000);
  for (const activity of activities) {
    await db
      .insert(centerLicenses)
      .values({
        centerId: center!.id,
        activity,
        licenseNo: `LIC-${activity.toUpperCase()}-${center!.id.slice(0, 6)}`,
        validFrom: from,
        validTo: to,
      })
      .onConflictDoNothing();
  }
  return center!;
}

/* ---------- main: المؤسسات والمراكز ---------- */
const adminInst = await ensureInstitution("BloodNet Admin", "health_body", "Cairo");

const instByName = new Map<string, string>();
for (const h of SEED_DATA.hospitals) {
  const inst = await ensureInstitution(h.name, mapInstKind(h.type), cleanGov(h.governorate), h.address);
  instByName.set(h.name, inst.id);
}

const centerByName = new Map<string, { id: string; institutionId: string }>();
for (const bb of SEED_DATA.blood_banks) {
  // ربط بنك الدم بالمستشفى المطابق إن وجد، وإلا بالمؤسسة الإدارية
  const linkedInstName = bb.name.toLowerCase().includes("cairo university")
    ? "مستشفيات جامعة القاهرة"
    : bb.name.includes("المستشفى الرئيسي الجامعي")
      ? "مستشفيات جامعة القاهرة"
      : "BloodNet Admin";

  const isCollection = [
    "المركز الاقليمى لنقل الدم وتجميع البلازما بدار السلام",
    "المركز القومى لنقل الدم National Blood Transfusion Center",
    "بنك الدم فرع كوم الدكة",
    "المركز الإقليمي لنقل الدم بدمنهور",
  ].includes(bb.name);

  const gov = cleanGov(bb.governorate);
  const institutionId = isCollection
    ? (await ensureInstitution(`مديرية الصحة - ${gov}`, "health_body", gov)).id
    : instByName.get(linkedInstName) ?? adminInst.id;
  const centerType: "collection" | "storage" = isCollection ? "collection" : "storage";
  const activities: Array<"collect" | "test" | "store" | "issue"> = isCollection
    ? ["collect", "test"]
    : ["store", "issue", "test"];

  const center = await ensureCenter(
    bb.name,
    centerType,
    institutionId,
    bb.lat,
    bb.lng,
    activities,
    bb.address,
  );
  centerByName.set(bb.name, { id: center.id, institutionId });
}

const cairoUniId = instByName.get("مستشفيات جامعة القاهرة") ?? adminInst.id;
const haramId = instByName.get("مستشفى الهرم") ?? adminInst.id;
const omElMasryeenId = instByName.get("مستشفى أم المصريين") ?? adminInst.id;

const cairoUniBank = centerByName.get("Cairo University Hospital Blood Bank")!;
const darElSalamBank = centerByName.get("المركز الاقليمى لنقل الدم وتجميع البلازما بدار السلام")!;
const abbassiaBank = centerByName.get("المركز الإقليمي لنقل الدم بالعباسية")!;
const alexMainBank = centerByName.get("بنك دم المستشفى الرئيسي الجامعي")!;
const nationalCenter1 = centerByName.get("المركز القومى لنقل الدم National Blood Transfusion Center")!;
const nationalCenter2 = centerByName.get("المركز القومى لنقل الدم")!;

/* ---------- الحسابات ---------- */
type Seed = {
  email: string;
  role: Role;
  institutionId: string;
  centerId?: string;
  license?: string;
};

const accounts: Seed[] = [
  { email: "system.admin@bloodnet.com", role: "system_admin", institutionId: adminInst.id },
  { email: "facility.admin@bloodnet.com", role: "facility_admin", institutionId: cairoUniId },
  { email: "facility.admin.haram@bloodnet.com", role: "facility_admin", institutionId: haramId },
  { email: "facility.admin.masryeen@bloodnet.com", role: "facility_admin", institutionId: omElMasryeenId },

  { email: "doctor.ahmed@bloodnet.com", role: "treating_doctor", institutionId: cairoUniId, license: "EMS-DOC-10001" },
  { email: "doctor.mona@bloodnet.com", role: "treating_doctor", institutionId: haramId, license: "EMS-DOC-10002" },
  { email: "doctor.youssef@bloodnet.com", role: "treating_doctor", institutionId: omElMasryeenId, license: "EMS-DOC-10003" },

  { email: "physician.khaled@bloodnet.com", role: "center_physician", institutionId: darElSalamBank.institutionId, centerId: darElSalamBank.id, license: "EMS-PHY-20001" },
  { email: "physician.salma@bloodnet.com", role: "center_physician", institutionId: alexMainBank.institutionId, centerId: alexMainBank.id, license: "EMS-PHY-20002" },

  { email: "nurse.heba@bloodnet.com", role: "reception_nurse", institutionId: darElSalamBank.institutionId, centerId: darElSalamBank.id },
  { email: "nurse.rania@bloodnet.com", role: "reception_nurse", institutionId: abbassiaBank.institutionId, centerId: abbassiaBank.id },

  // اتنين lab_tech في كل سنتر للمراجعة الثنائية للنتائج
  { email: "lab.nadia@bloodnet.com", role: "lab_tech", institutionId: cairoUniBank.institutionId, centerId: cairoUniBank.id },
  { email: "lab.omar@bloodnet.com", role: "lab_tech", institutionId: cairoUniBank.institutionId, centerId: cairoUniBank.id },
  { email: "lab.sara@bloodnet.com", role: "lab_tech", institutionId: alexMainBank.institutionId, centerId: alexMainBank.id },
  { email: "lab.tamer@bloodnet.com", role: "lab_tech", institutionId: alexMainBank.institutionId, centerId: alexMainBank.id },
  { email: "lab.nour@bloodnet.com", role: "lab_tech", institutionId: nationalCenter1.institutionId, centerId: nationalCenter1.id },
  { email: "lab.karim.lab@bloodnet.com", role: "lab_tech", institutionId: nationalCenter1.institutionId, centerId: nationalCenter1.id },

  { email: "bank.karim@bloodnet.com", role: "blood_bank_manager", institutionId: cairoUniBank.institutionId, centerId: cairoUniBank.id },
  { email: "bank.laila@bloodnet.com", role: "blood_bank_manager", institutionId: alexMainBank.institutionId, centerId: alexMainBank.id },
  { email: "bank.hassan@bloodnet.com", role: "blood_bank_manager", institutionId: abbassiaBank.institutionId, centerId: abbassiaBank.id },
  { email: "bank.dina@bloodnet.com", role: "blood_bank_manager", institutionId: nationalCenter2.institutionId, centerId: nationalCenter2.id },
];

const credentials: Array<{ email: string; password: string; role: Role }> = [];
const byEmail = new Map<string, string>();
const passwordHash = await argon2.hash(DEV_PASSWORD);

for (const a of accounts) {
  const [existing] = await db.select().from(users).where(eq(users.email, a.email)).limit(1);
  if (existing) {
    await db.update(users).set({ passwordHash, status: "active" }).where(eq(users.id, existing.id));
    byEmail.set(a.email, existing.id);
    credentials.push({ email: a.email, password: DEV_PASSWORD, role: a.role });
    console.log(`updated password: ${a.email}`);
    continue;
  }
  const [u] = await db
    .insert(users)
    .values({
      institutionId: a.institutionId,
      centerId: a.centerId ?? null,
      role: a.role,
      email: a.email,
      passwordHash,
      professionalLicenseNo: a.license,
      status: "active",
    })
    .returning({ id: users.id });
  byEmail.set(a.email, u!.id);
  credentials.push({ email: a.email, password: DEV_PASSWORD, role: a.role });
}

/* ---------- Active policy ---------- */
const [activePolicy] = await db
  .select()
  .from(policyVersions)
  .where(eq(policyVersions.status, "active"))
  .limit(1);

if (!activePolicy) {
  const [v] = await db
    .insert(policyVersions)
    .values({
      versionNo: 1,
      status: "active",
      createdBy: byEmail.get("system.admin@bloodnet.com")!,
      approvedBy: byEmail.get("facility.admin@bloodnet.com")!,
      clinicalSignoffName: "Seed Data",
      clinicalSignoffRef: "SEED-V1",
      effectiveFrom: new Date(),
      changeReason: "Initial seed policy",
    })
    .returning();

  const P = (
    code: string,
    cls: string,
    value: unknown,
    unit: string,
    appliesTo = "",
    tighten: string | null = null,
  ) => ({
    policyVersionId: v!.id,
    code,
    class: cls,
    appliesTo,
    value: value as never,
    unit,
    tighten,
    verificationStatus: "verified",
  });

  await db.insert(policyParameters).values([
    P("donor.age.min", "medical", 18, "years", "", "up"),
    P("donor.age.max", "medical", 60, "years", "", "down"),
    P("donor.weight.min_kg", "medical", 50, "kg", "", "up"),
    P("donor.hb.min", "medical", 12.5, "g/dL", "", "up"),
    P("donor.temp.max_c", "medical", 37.5, "C", "", "down"),
    P("donor.pulse", "medical", { min: 50, max: 100 }, "bpm", "", "narrow"),
    P("donor.interval.days", "medical", 90, "days", "male", "up"),
    P("donor.interval.days", "medical", 120, "days", "female", "up"),
    P("lab.required_tests", "medical", ["HBsAg", "HCV_Ab", "HIV_1_2_Ab", "Syphilis_Ab", "ABO/Rh"], "list", "", "add_only"),
    P("unit.shelf_life.days", "medical", 35, "days", "whole_blood", "down"),
    P("unit.storage.temp_c", "medical", { min: 2, max: 6 }, "C", "red_cells", "narrow"),
    P("ops.offer.fulfillment_deadline_min", "ops", 120, "min"),
    P("donor.bp", "medical", { systolic: { min: 90, max: 180 }, diastolic: { min: 50, max: 100 } }, "mmHg", "", "narrow"),
  ]);
  console.log("active policy v1 created");
}

/* ---------- مقالات منشورة للصفحة الرئيسية ---------- */
const articles = [
  {
    question: "ماذا يجب أن تأكل وتشرب قبل التبرع بالدم؟",
    answer: "اشرب نصف لتر ماء على الأقل وتناول وجبة خفيفة غنية بالحديد قبل التبرع بساعتين.",
    keywords: ["إرشادات قبل التبرع"],
  },
  {
    question: "الشروط الصحية العامة لقبول المتبرعين",
    answer: "العمر بين 18 و60 سنة، والوزن أكثر من 50 كجم، مع فحص الهيموجلوبين وضغط الدم قبل التبرع.",
    keywords: ["معايير السلامة"],
  },
  {
    question: "نصائح مهمة خلال 24 ساعة بعد التبرع",
    answer: "أكثر من السوائل، وتجنب التدخين ساعتين، وابتعد عن التمارين الشاقة في نفس اليوم.",
    keywords: ["العناية بعد التبرع"],
  },
];

const adminId = byEmail.get("system.admin@bloodnet.com")!;
const reviewerId = byEmail.get("facility.admin@bloodnet.com")!;
for (const a of articles) {
  const [exists] = await db
    .select({ id: kbArticles.id })
    .from(kbArticles)
    .where(and(eq(kbArticles.question, a.question)))
    .limit(1);
  if (exists) continue;
  await db.insert(kbArticles).values({
    ...a,
    sourceRef: "Seed / MOHP guidelines",
    status: "published",
    authorId: adminId,
    reviewerId,
    submittedAt: new Date(),
    reviewedAt: new Date(),
    publishedAt: new Date(),
  });
}

/* ---------- output ---------- */
if (credentials.length) {
  writeFileSync("seed-credentials.json", JSON.stringify(credentials, null, 2));
  console.table(credentials);
  console.log(`Default password: ${DEV_PASSWORD}`);
  console.log("credentials saved to seed-credentials.json (حطه في .gitignore)");
}
console.log("seed done");
process.exit(0);