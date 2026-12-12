import type { User } from "../../core/db/schema/index.js";
import {
  createPatientNationalIdIndex,
  decryptPatientField,
  protectPatientData,
} from "../../core/security/patient-data.js";
import * as repo from "./repo.js";
import { RequestNotFoundError } from "./errors.js";
import type {
  CreateOfferInput,
  CreateRequestInput,
  InboxQuery,
  RequestListQuery,
} from "./schema.js";

const HOURS_BY_PRIORITY = {
  emergency: 1,
  urgent: 3,
  routine: 24,
} as const;

export async function createRequest(input: {
  data: CreateRequestInput;
  actor: User;
  requestId: string;
}) {
  const { data, actor } = input;

  const requiredBy = new Date(
    Date.now() + HOURS_BY_PRIORITY[data.priority] * 60 * 60 * 1000,
  );
  const patient = protectPatientData(data.patient);

  const request = await repo.createRequestWithPatient({
    institutionId: actor.institutionId,
    requestedBy: actor.id,
    actor,
    requestTraceId: input.requestId,
    patient,
    request: {
      component: data.component,
      abo: data.abo,
      rh: data.rh,
      qtyrequestedRequested: data.qtyrequestedRequested,
      priority: data.priority,
      requiredBy,
      patientHbGdl: data.patientHbGdl,
      indication: data.indication,
    },
  });

  return request;
}

export async function listRequests(input: {
  actor: User;
  query: RequestListQuery;
}) {
  return repo.listRequestsByInstitution(input.actor.institutionId, input.query);
}

export async function listInboxRequests(input: {
  centerId: string;
  query: InboxQuery;
}) {
  return repo.listInboxRequestsForCenter(input.centerId, input.query);
}

export async function createOffer(input: {
  requestId: string;
  centerId: string;
  actor: User;
  data: CreateOfferInput;
  idempotencyKey: string;
  requestHash: string;
  requestTraceId: string;
}) {
  return repo.createOfferForRequest(input);
}

export async function getRequestById(input: { actor: User; requestId: string }) {
  const request = await repo.getRequestById(
    input.requestId,
    input.actor.institutionId,
  );
  if (!request) {
    throw new RequestNotFoundError();
  }
  return request;
}

export async function cancelRequest(input: {
  actor: User;
  requestId: string;
  requestTraceId: string;
}) {
  const request = await repo.cancelRequest({
    requestId: input.requestId,
    institutionId: input.actor.institutionId,
    actor: input.actor,
    requestTraceId: input.requestTraceId,
  });
  if (!request) {
    throw new RequestNotFoundError();
  }
  return request;
}

export async function lookupPatient(input: {
  actor: User;
  nationalId: string;
  requestId: string;
}) {
  const patient = await repo.lookupPatientByNationalId({
    actor: input.actor,
    nationalIdIdx: createPatientNationalIdIndex(input.nationalId),
    requestId: input.requestId,
  });

  if (!patient) {
    return null;
  }

  return {
    fullName: decryptPatientField(
      patient.fullNameEnc,
      "full_name",
      patient.keyVer,
    ),
    nationalId: decryptPatientField(
      patient.nationalIdEnc,
      "national_id",
      patient.keyVer,
    ),
    address:
      patient.addressEnc === null
        ? null
        : decryptPatientField(patient.addressEnc, "address", patient.keyVer),
  };
}