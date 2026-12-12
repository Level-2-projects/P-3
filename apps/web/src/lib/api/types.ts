export type HttpMethod = 'GET' | 'POST' | 'PATCH';
export type JsonObject = Record<string, unknown>;

export type KnownErrorCode =
  | 'RELEASE_GATE_FAILED'
  | 'CHANNEL_NOT_ALLOWED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'ABORTED'
  | 'INVALID_RESPONSE'
  | 'CLIENT_VALIDATION';
export type ErrorCode = KnownErrorCode | (string & {});

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
    request_id?: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  nextCursor?: string | null;
  total?: number;
}

export interface PaginationParams {
  limit?: number;
  cursor?: string;
}

export interface ResponseParser<T> {
  parse(data: unknown): T;
}

export interface RequestOptions<T = unknown> {
  method?: HttpMethod;
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  timeoutMs?: number;
  idempotencyKey?: string;
  retries?: number;
  skipUnauthorizedHandler?: boolean;
  schema?: ResponseParser<T>;
}

export interface MutationOptions {
  idempotencyKey?: string;
  signal?: AbortSignal;
}

export type UserRole =
  | 'treating_doctor'
  | 'center_physician'
  | 'blood_bank_manager'
  | 'lab_tech'
  | 'reception_nurse'
  | 'facility_admin'
  | 'system_admin';

export interface SessionUser {
  id: string;
  email: string;
  role: UserRole;
  institutionId?: string | null;
  centerId?: string | null;
  name?: string;
  institutionName?: string;
  centerName?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface IdentifierLookupInput {
  nationalId: string;
}

export interface PublicCenter {
  id: string;
  name: string;
  address?: string;
  governorate?: string;
  lat: number;
  lng: number;
  badge?: string;
  schedule?: string;
  isEmergency?: boolean;
  extraInfo?: string;
  extraIcon?: string;
}

export interface KbArticle {
  id: string;
  question: string;
  answer: string;
  category?: string;
  title?: string;
  summary?: string;
  publishedAt?: string;
}

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type BloodComponent = 'red_cells' | 'plasma' | 'platelets' | 'cryo' | 'whole_blood' | (string & {});
export type RequestPriority = 'routine' | 'urgent' | 'emergency';

export type RequestStatus =
  | 'Open'
  | 'Covered'
  | 'InFulfilment'
  | 'Completed'
  | 'PartiallyCompleted'
  | 'Unfulfilled'
  | 'CancelRequested'
  | 'Cancelled';

export interface DoctorRequestSummary {
  id: string;
  reference?: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  units: number;
  priority: RequestPriority;
  status: RequestStatus;
  createdAt: string;
}

// REPLACE the old `AssistantAskInput` interface at the bottom of lib/api/types.ts with this block.

export type AssistantRole = 'visitor' | 'treating_doctor' | 'blood_bank_manager' | 'other_staff';

export interface AssistantAskInput {
  sessionId: string;
  role: AssistantRole;
  message?: string;
  choice?: string;
  /** Only for the patient steps of the request flow. See SEND_PATIENT_STEP_DIGITS. */
  allowDigits?: boolean;
}

export interface AssistantChoice {
  label: string;
  value: string;
}

export interface AssistantCard {
  action: string;
  label: string;
  params: Record<string, unknown>;
}

export interface AssistantQuery {
  tool: string;
  params: Record<string, unknown>;
}

export interface AssistantFlow {
  name: string;
  step: string;
  step_no: number;
  steps_total: number;
}

export interface AssistantReply {
  session_id: string;
  role: string;
  text: string;
  choices: AssistantChoice[];
  cards: AssistantCard[];
  query: AssistantQuery | null;
  expects_text: boolean;
  handoff: boolean;
  flow: AssistantFlow | null;
}
export type OfferStatus =
  | 'offered' | 'approved' | 'sample_accepted' | 'matched' | 'issued' | 'dispatched'
  | 'received' | 'declined' | 'expired' | 'released' | 'failed' | 'returned';

export interface TransferItem {
  id: string;
  unitNumber: string;
  bloodGroup: BloodGroup;
  expiryAt: string;
  status: 'dispatched' | 'received' | 'returned';
  expiryException?: boolean;
}

export interface RequestOffer {
  id: string;
  centerName: string;
  status: OfferStatus;
  qtyOffered: number;
  distanceKm?: number | null;
  etaMinutes?: number | null;
  etaIsEstimate?: boolean;
  tooFar?: boolean;
  unitExpiry?: string | null;
  holdUntil?: string | null;
  transferItems?: TransferItem[];
}

export interface DoctorRequestDetail extends DoctorRequestSummary {
  qtyApproved?: number;
  qtyReceived?: number;
  offers?: RequestOffer[];
}

export interface CreatedRequest {
  id: string;
  reference?: string;
}

export interface PatientLookupResult {
  found: boolean;
  fullName?: string;
  address?: string;
}

export interface PrintDoc {
  title: string;
  number: string;
  issuedAt: string;
  sections: { heading?: string; rows: { label: string; value?: string }[] }[];
  signatures?: string[];
}


export type InstitutionKind = 'hospital' | 'university' | 'health_body';
export type LicenseActivity = 'collect' | 'test' | 'store' | 'issue';

export interface AdminInstitution {
  id: string; name: string; kind: InstitutionKind; governorate: string | null;
  status: 'active' | 'suspended'; centersCount?: number; usersCount?: number;
}
export interface CenterLicense {
  id?: string; activity: LicenseActivity; licenseNo: string;
  validFrom: string; validTo: string; verifiedBy?: string | null;
}
export interface AdminCenter {
  id: string; name: string; type: 'collection' | 'storage';
  institutionId?: string | null; institutionName?: string | null;
  lat: number | null; lng: number | null; status: 'active' | 'suspended'; licenses?: CenterLicense[];
}
export interface AdminUser {
  id: string; email: string; name?: string; role: UserRole;
  institutionId?: string | null; institutionName?: string | null;
  centerId?: string | null; centerName?: string | null;
  professionalLicenseNo?: string | null;
  status: 'active' | 'suspended' | 'locked'; lockedUntil?: string | null;
}
export interface PolicyParameter {
  code: string; class: string; appliesTo?: string | null; value: string; unit?: string | null;
  minHard?: string | number | null; maxHard?: string | number | null;
  tighten: 'up' | 'down' | 'narrow' | 'add_only' | 'none';
  sourceRef?: string | null;
  verificationStatus: 'unverified' | 'source_found' | 'approved' | (string & {});
}
export interface ActivePolicy { id: string; versionNo: number; effectiveFrom: string; parameters: PolicyParameter[] }
export interface PolicyDraft {
  id: string; versionNo: number; status: 'draft' | 'pending' | 'active' | 'retired';
  createdBy: string; createdByName?: string; approvedBy?: string | null;
  clinicalSignoffName?: string | null; clinicalSignoffRef?: string | null;
  changeReason: string; createdAt: string;
  changes: { code: string; appliesTo?: string | null; from: string; to: string; medical?: boolean }[];
}
export interface AuditEvent {
  id: string; recordedAt: string; eventAt: string; actorId?: string | null; actorRole?: string | null;
  institutionId?: string | null; centerId?: string | null; action: string; entityType: string;
  entityId?: string | null; outcome: 'success' | 'denied' | 'failure'; requestId?: string;
  meta?: Record<string, unknown> | null;
}
export type KbStatus = 'draft' | 'pending' | 'published' | 'rejected';
export interface KbAdminArticle {
  id: string; question: string; answer: string; status: KbStatus; keywords?: string[];
  authorId: string; authorName?: string; sourceRef?: string | null; version: number; updatedAt?: string;
}