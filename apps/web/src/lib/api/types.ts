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

export interface AssistantAskInput {
  message: string;
  sessionId?: string;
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