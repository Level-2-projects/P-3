import {
  createDonorNationalIdIndex,
  decryptDonorField,
  encryptDonorField,
} from "../../core/security/donor-data.js";
import * as repo from "./repo.js";
import type {
  AssessmentInput,
  CreateDonationInput,
  CreateDonorInput,
  DonorDecisionInput,
  UpdateDonorInput,
} from "./schema.js";
import type { User } from "../../core/db/schema/index.js";

function protectCreateDonor(data: CreateDonorInput) {
  return {
    fullNameEnc: encryptDonorField(data.fullName, "full_name"),
    nationalIdEnc: encryptDonorField(
      data.nationalId.trim().normalize("NFKC"),
      "national_id",
    ),
    nationalIdIdx: createDonorNationalIdIndex(data.nationalId),
    phoneEnc:
      data.phone === undefined
        ? null
        : encryptDonorField(data.phone, "phone"),
  };
}

function protectDonorUpdate(data: UpdateDonorInput) {
  return {
    ...(data.fullName === undefined
      ? {}
      : { fullNameEnc: encryptDonorField(data.fullName, "full_name") }),
    ...(data.phone === undefined
      ? {}
      : { phoneEnc: encryptDonorField(data.phone, "phone") }),
  };
}

function presentDonor(
  donor: Awaited<ReturnType<typeof repo.createDonor>>,
) {
  return {
    id: donor.id,
    donorCardNo: donor.donorCardNo,
    fullName: decryptDonorField(donor.fullNameEnc, "full_name"),
    nationalId: decryptDonorField(donor.nationalIdEnc, "national_id"),
    phone:
      donor.phoneEnc === null
        ? null
        : decryptDonorField(donor.phoneEnc, "phone"),
    birthDate: donor.birthDate,
    sex: donor.sex,
    addressGovernorate: donor.addressGovernorate,
  };
}

export async function lookupDonor(input: {
  actor: User;
  nationalId: string;
  requestId: string;
}) {
  const result = await repo.lookupDonor({
    actor: input.actor,
    nationalIdIdx: createDonorNationalIdIndex(input.nationalId),
    requestId: input.requestId,
  });
  return {
    found: result.donor !== null,
    donor: result.donor ? presentDonor(result.donor) : null,
    registry: result.registry,
  };
}

export async function createDonor(input: {
  actor: User;
  data: CreateDonorInput;
  requestId: string;
}) {
  const donor = await repo.createDonor({
    ...input,
    protectedData: protectCreateDonor(input.data),
  });
  return presentDonor(donor);
}

export async function updateDonor(input: {
  actor: User;
  donorId: string;
  data: UpdateDonorInput;
  requestId: string;
}) {
  const donor = await repo.updateDonor({
    ...input,
    protectedData: protectDonorUpdate(input.data),
  });
  return presentDonor(donor);
}

export async function createVisit(input: {
  actor: User;
  donorId: string;
  requestId: string;
}) {
  return repo.createVisit(input);
}

export async function recordConsent(input: {
  actor: User;
  visitId: string;
  type: "donation" | "testing_notification";
  formVersion: string;
  requestId: string;
}) {
  return repo.recordConsent(input);
}

export async function recordAssessment(input: {
  actor: User;
  visitId: string;
  data: AssessmentInput;
  requestId: string;
}) {
  return repo.recordAssessment(input);
}

export async function decideVisit(input: {
  actor: User;
  visitId: string;
  data: DonorDecisionInput;
  requestId: string;
}) {
  return repo.decideVisit(input);
}

export async function recordDonation(input: {
  actor: User;
  data: CreateDonationInput;
  requestId: string;
}) {
  return repo.recordDonation(input);
}


export async function listVisits(actor: User, status: "screening" | "accepted") {
  if (!actor.centerId) return [];
  const rows = await repo.listVisits(actor.centerId, status);
  return rows.map(({ visit, donor, a, lastDonationAt }) => ({
    id: visit.id,
    status: visit.status,
    arrivedAt: visit.visitAt,
    lastDonationAt,
    donorName: decryptDonorField(donor.fullNameEnc, "full_name"),
    assessment: a && {
      weightKg: Number(a.weightKg), hbGdl: Number(a.hbGDl),
      systolic: Number(a.systolic), diastolic: Number(a.diastolic),
      pulse: Number(a.pulse), temperatureC: Number(a.temperatureC),
    },
    failedRules: ((a?.ruleResults ?? []) as { code: string; status: string }[])
      .filter((r) => r.status === "failed").map((r) => r.code),
  }));
}