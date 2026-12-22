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
  qtyrequestedOffered: number;
  distanceKm?: number | null;
  etaMinutes?: number | null;
  etaIsEstimate?: boolean;
  tooFar?: boolean;
  unitExpiry?: string | null;
  holdUntil?: string | null;
  transferItems?: TransferItem[];
}

export interface DoctorRequestDetail extends DoctorRequestSummary {
  qtyrequestedApproved?: number;
  qtyrequestedReceived?: number;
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




export type ResultStatus = 'negative' | 'reactive' | 'invalid' | 'inconclusive' | 'determined';

export interface LabResult {
  id: string; resultStatus: ResultStatus; value?: string | null;
  performedById: string; performedAt: string; retestRound: number;
  review?: { reviewerId: string; decision: 'confirm' | 'reject'; reviewedAt: string } | null;
}
export interface LabOrder { id: string; testCode: string; current?: LabResult | null }
export interface LabUnit {
  id: string; unitNumber: string; component: BloodComponent; status: UnitStatus;
  expiryAt: string; orders: LabOrder[];
}
export interface LabTypingSample {
  id: string; offerId: string; requestReference?: string; institutionName: string;
  receivedAt: string; status: 'accepted' | 'typed' | 'reviewed';
  typedAbo?: string; typedRh?: string; typingId?: string; typedById?: string;
}
export interface LabCrossmatchItem {
  id: string; // reservation item id
  unitNumber: string; unitGroup: BloodGroup; expiryAt: string;
  requestReference?: string; institutionName: string;
  patientGroup?: string | null; // sent only after the typing was reviewed
  crossmatch?: { id: string; result: 'compatible' | 'incompatible'; method: string; performedById: string; reviewed: boolean } | null;
}

export type UnitStatus =
  | 'Quarantined' | 'Blocked' | 'Released' | 'Reserved' | 'Issued' | 'InTransit'
  | 'Received' | 'Returned' | 'Recalled' | 'Expired' | 'Discarded';

export interface StockUnit {
  id: string; unitNumber: string; bloodGroup: BloodGroup; component: BloodComponent;
  status: UnitStatus; expiryAt: string;
}
export interface UnitEventRow {
  id: string; eventType: string; fromStatus?: UnitStatus | null; toStatus?: UnitStatus | null;
  eventAt: string; reasonCode?: string | null; lateEntry?: boolean;
}
export interface UnitDetail extends StockUnit {
  labelCode?: string | null; donationId?: string | null; expiryException?: boolean; events?: UnitEventRow[];
}

export interface BankInboxRequest {
  id: string; reference?: string; institutionName: string;
  bloodGroup: BloodGroup; component: BloodComponent; units: number; priority: RequestPriority;
  createdAt: string; respondBy?: string | null;
  distanceKm?: number; etaMinutes?: number; etaIsEstimate?: boolean; tooFar?: boolean;
  availableUnits?: number;
  myOffer?: { id: string; status: OfferStatus } | null;
}

export interface BankOfferUnit {
  id: string; unitNumber: string; bloodGroup: BloodGroup; expiryAt: string; reservationId: string;
  crossmatch?: { id: string; result: 'compatible' | 'incompatible'; reviewed: boolean } | null;
  transferStatus?: 'dispatched' | 'received' | 'returned';
}
export interface BankOfferSample {
  id: string; status: 'accepted' | 'typed' | 'reviewed';
  typedAbo?: string; typedRh?: string; typingId?: string; typedById?: string;
}
export interface BankOffer {
  id: string; requestId: string; requestReference?: string; institutionName: string;
  bloodGroup: BloodGroup; component: BloodComponent; qtyrequestedRequested: number; qtyrequestedOffered: number;
  priority: RequestPriority; status: OfferStatus;
  holdUntil?: string | null; fulfillmentDeadline?: string | null;
  paperAuthorization: 'pending' | 'verified';
  sample?: BankOfferSample | null;
  units: BankOfferUnit[];
  handoverRecorded?: boolean;
}
export interface PatientIdentity { fullName: string; nationalId: string; address: string }
export interface TemperatureLog {
  id: string; deviceLabel: string; valueC: number; recordedAt: string; deviation: boolean; actionTaken?: string | null;
}
export type PrintableDocument = PrintDoc;

export interface DonorLookupResult {
  found: boolean; donorId?: string; fullName?: string; lastDonationAt?: string | null;
  fitness?: 'fit' | 'deferred_temp' | 'deferred_perm'; deferredUntil?: string | null;
}
export interface DonorVisit {
  id: string; donorName: string; arrivedAt: string; lastDonationAt?: string | null;
  status: 'screening' | 'accepted';
  assessment?: { weightKg: number; hbGdl: number; systolic: number; diastolic: number; pulse: number; temperatureC: number } | null;
}
export interface ReleaseUnit {
  id: string; unitNumber: string; bloodGroup?: BloodGroup | null; component: BloodComponent;
  status: UnitStatus; expiryAt: string;
  results: { testCode: string; resultStatus?: ResultStatus | null; value?: string | null; reviewed: boolean }[];
}