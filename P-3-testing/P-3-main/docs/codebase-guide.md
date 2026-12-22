# BloodNet Codebase Guide

This guide explains the first-party code in the repository: its folders, source files, important functions, TypeScript/Python/SQL syntax, and the end-to-end application flow. It complements:

- [Architecture document](./architecture.md), which describes the intended system design and safety invariants.
- [Postman API test guide](./postman-tests.md), which gives the endpoint-by-endpoint request examples and test sequence.

## 1. Scope and repository map

The guide covers project-owned source, configuration, database definitions, and documentation. `node_modules/`, Python `__pycache__/`, compiler output, generated build files, and third-party code are not described function by function. Static images, icons, and fonts are listed by their asset folders because they do not contain application logic.

| Folder/file | Responsibility |
|---|---|
| `apps/api/` | Express + TypeScript HTTP API, authorization, validation, business workflows, database access |
| `apps/web/` | Browser user interface and API client |
| `apps/chatbot/` | Python assistant application and read-only knowledge workflows |
| `packages/` | Shared schemas/types imported by multiple applications |
| `db/functions/` | PostgreSQL functions that enforce important state transitions and release checks |
| `db/migrations/` | Ordered SQL changes that create and evolve the database |
| `docs/` | Architecture, API testing, and this codebase guide |
| `.env.example` | Names/examples of local runtime configuration; never put real credentials here |
| `docker-compose.yml` | Local container composition |
| `package.json` | Workspace declaration and root JavaScript commands |
| `tsconfig.json`, `drizzle.config.ts` | TypeScript and Drizzle ORM/compiler configuration |

### Application entry points

- `apps/api/src/server.ts` starts the HTTP listener.
- `apps/api/src/app.ts` constructs Express, installs shared middleware, and mounts route modules.
- The web application bootstraps from its framework entry files under `apps/web/src/`.
- `apps/chatbot/app/main.py` creates the FastAPI application and mounts the assistant router.
- Database migrations and SQL functions are applied to PostgreSQL independently of TypeScript compilation.

## 2. How to read the code

### 2.1 TypeScript and JavaScript syntax used in the API

The API uses TypeScript, ECMAScript modules, Express 5, Zod, and Drizzle ORM.

```ts
import type { Request, Response } from "express";
import { z } from "zod";
```

- `import` loads a value; `import type` imports a compile-time type and emits no runtime JavaScript.
- The `.js` extension in a TypeScript import is intentional: Node's ESM runtime loads the compiled JavaScript file.
- `type User = ...` describes the shape of a value. It is erased during compilation.
- `const` prevents rebinding a variable, but does not make an object deeply immutable.
- `async function f(): Promise<T>` declares an asynchronous function that resolves to `T`.
- `await` pauses the current async function until a promise settles. Thrown errors reject the promise.
- `input: { id: string }` is an inline object type. `string | null` is a union; `string | undefined` represents an optional value.
- `value?: string` is optional. `readonly` prevents reassignment of a property through the type system.
- `foo<T>` is a generic function: it works with a type parameter `T` while preserving type information.
- `as const` narrows literal values and makes an object readonly to the type checker.
- `typeof table.$inferSelect` and `$inferInsert` are Drizzle's inferred database row and insert types.
- `z.infer<typeof someSchema>` derives a TypeScript type from runtime Zod validation, avoiding a separate handwritten input type.

### 2.2 Zod request validation

Zod schemas describe and validate HTTP query, parameter, and JSON body shapes:

```ts
const bodySchema = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(1000).optional(),
});

const parsed = bodySchema.safeParse(request.body);
if (!parsed.success) {
  response.status(400).json({ error: { code: "INVALID_INPUT" } });
  return;
}
```

- `z.object` describes an object; `z.string`, `z.number`, and `z.enum` validate primitive values.
- Chained methods such as `.trim().min(1).max(100)` add transformations and constraints.
- `.optional()` allows a missing field; `.nullable()` allows explicit `null`.
- `.superRefine` expresses cross-field rules, such as requiring a reason when a decision is rejection.
- `safeParse` returns a success/error result instead of throwing for normal invalid input.
- A discriminated union such as `z.discriminatedUnion("decision", [...])` selects a body shape by its `decision` field.

### 2.3 Express route and controller syntax

```ts
router.post("/requests", requireRole("treating_doctor"), controller.createRequestController);
```

`router.post` registers a POST route. Express runs middleware in listed order: authentication, role/scope checks, then the controller. A controller reads the `Request`, validates it, calls the service, and writes a `Response`.

Controllers generally return `Promise<void>` because their output is sent through `response.status(...).json(...)` or `.send(...)`, not returned as a value to the caller. If a known domain error is recognized, the controller sends a typed HTTP response; unexpected errors are rethrown for the application error handler rather than being hidden.

### 2.4 Service, repository, and database syntax

The API modules use a common layered pattern:

```text
routes -> controller -> service -> repo -> PostgreSQL
```

- **Routes** declare HTTP methods, URLs, authentication and role middleware.
- **Controllers** handle HTTP-specific concerns: parse input, choose status codes, serialize output.
- **Services** enforce business-level orchestration and user/scope preconditions.
- **Repositories** use Drizzle to query/update tables and run transactions.
- **Schemas** validate inputs and define reusable TypeScript types.
- **Errors** represent expected domain failures with stable codes/statuses.

Drizzle query fragments such as `eq`, `and`, `inArray`, `isNull`, and `desc` construct SQL safely. `.where(...)` filters rows, `.insert(...).values(...).returning()` creates and returns a row, `.update(...).set(...)` changes columns, and `db.transaction(async (tx) => ...)` groups operations atomically.

The `sql` tagged template creates parameterized SQL:

```ts
await tx.execute(sql`SELECT public.transition_unit(${unitId}::uuid, ...)`);
```

Values interpolated with `${...}` are parameters, not string concatenation. Explicit PostgreSQL casts such as `::uuid` tell PostgreSQL the intended type.

The application mounts authentication differently by route family. `identityRoutes`, `auditRoutes`, `policyRoutes`, `publicRoutes`, and `kbRoutes` are mounted directly and apply authentication/role middleware at route level where needed. Request, fulfillment, donor, inventory, lab, and transfer routers are mounted behind shared `requireAuth`; their individual routes still enforce roles. Public center discovery and published KB reads intentionally remain public.

### 2.5 React and browser syntax

The web UI uses React components and TypeScript:

- A component is a function that returns JSX; JSX is HTML-like syntax compiled into React element calls.
- `useState` stores local component state; `useEffect` synchronizes with an external system after rendering.
- Props are typed input values passed from a parent component.
- Event handlers such as `onClick={handleClick}` receive functions; `onClick={handleClick()}` would call the function immediately during render.
- Conditional JSX (`condition ? <A /> : <B />`) and `.map(...)` render state-dependent or repeated UI.
- API client functions keep fetch/serialization logic out of visual components where the app's conventions allow it.
- `?.` is optional chaining (stop and yield `undefined` if the left side is nullish); `??` chooses a fallback only for `null`/`undefined`; `!` after an expression is a TypeScript non-null assertion and does not add a runtime check.

See the frontend inventory below for the concrete pages, components, styles, and helpers in this repository.

### 2.6 Python and FastAPI syntax

The chatbot uses Python modules, functions, dataclasses/Pydantic models where defined, and FastAPI route decorators:

```py
@router.post("/ask")
async def ask(payload: AskRequest):
    ...
```

- `def` declares a function; `async def` declares a coroutine that can use `await`.
- `@router.post(...)` is a decorator that registers the function as an HTTP endpoint.
- Type annotations (`payload: AskRequest`, `-> dict`) document and validate data depending on the framework/model.
- A Python package is a folder with `__init__.py`; relative imports use package paths.
- `dict`, `list`, and `tuple` represent common collections; comprehensions build a collection from an iterable.
- Exceptions should be raised for invalid/unexpected states and translated at a clear API boundary.

The specific assistant pipeline is described in the chatbot inventory section.

### 2.7 SQL syntax

- `CREATE TABLE`, `ALTER TABLE`, `CREATE INDEX`, and `CREATE TYPE` define database structure.
- `REFERENCES` defines a foreign key; `CHECK` validates a row invariant; unique indexes prevent duplicate records.
- `BEGIN`/`COMMIT` or the database client's transaction API group changes atomically.
- `INSERT ... ON CONFLICT ...` implements safe upserts/idempotent inserts.
- PostgreSQL functions use `CREATE OR REPLACE FUNCTION ...`; `RAISE EXCEPTION` aborts an operation when an invariant fails.
- `plpgsql` is PostgreSQL's procedural language. `RETURNING` yields the inserted or updated row.
- A migration is an ordered, forward-only change. The migration journal records order; editing a migration already applied to a shared database is unsafe.

## 3. System flow from browser to database

1. A browser page collects input and uses the web API client to send an HTTP request.
2. The API's `app.ts` middleware parses JSON and applies cross-origin settings.
3. The mounted route applies session authentication (where required) and role checks.
4. The controller validates route IDs, query parameters, and JSON with Zod; invalid requests return a client error.
5. The service obtains authenticated user scope and orchestrates the requested operation.
6. The repository applies tenant filters, locks rows where necessary, uses a transaction for related changes, and writes audit events.
7. Critical blood-unit transitions call the PostgreSQL `transition_unit` function rather than directly changing status.
8. The repository returns the resulting domain value; the controller serializes it as JSON or printable HTML.
9. The UI displays the result or a translated error. Sensitive identity reads and workflow transitions create audit records.

### Main business flow

```text
Donor registration
  -> visit, consent, assessment, physician decision
  -> donation and quarantined blood unit
  -> lab orders/results/reviews
  -> physician approval and database release gate
  -> hospital patient/request
  -> center offer and one active reservation per unit
  -> paper verification and patient sample
  -> independent typing review and crossmatch review
  -> issue, handover, dispatch
  -> hospital receives or returns each transfer item
  -> printable request/receipt/label and audit trail
```

The chatbot is separate from this write workflow: it answers from published knowledge and does not commit blood-bank or patient changes.

## 4. API source inventory

The complete route list, request bodies, role requirements, and Postman sequence are in [Postman API test guide](./postman-tests.md). The following catalog explains each API module file and its functions. Across modules the conventional `routes.ts`, `schema.ts`, `controller.ts`, `service.ts`, `repo.ts`, and `errors.ts` have the meanings described in section 2.4.

### 4.1 `apps/api/src/` entry points and support

| File | Purpose |
|---|---|
| `app.ts` | Creates Express, configures CORS and JSON parsing, validates patient-data keys at startup, and mounts API routers under `/api/v1`. |
| `server.ts` | Loads environment/runtime setup and starts listening on the configured port. |
| `scripts/seed-admin.ts` | Creates or prepares a local system administrator for development. It is a setup script, not an HTTP endpoint. |
| `types/express.d.ts` | Augments Express request types with authenticated user/session properties set by authentication middleware. |

### 4.2 `modules/identity/` — session and administration

| File | Contents |
|---|---|
| `routes.ts` | Login/logout/me plus institution, center, license, user, status, and legacy audit routes; applies authentication and role guards. |
| `schema.ts` | `loginSchema`, `createInstitutionSchema`, `createUserSchema`, `createCenterSchema`, `createCenterLicenseSchema`, and `updateUserStatusSchema`; exports inferred input types. |
| `controller.ts` | `getRequestId` creates/reads a trace ID; `getListLimit` validates and caps list limits; `getLoginErrorResponse` maps login errors to HTTP status/message. `loginController`, `logoutController`, and `meController` handle session endpoints. `createInstitutionController`, `createCenterController`, `createCenterLicenseController`, `createUserController`, and `updateUserStatusController` validate and invoke admin operations. `getAuditEventsController`, `listInstitutionsController`, `listCentersController`, `listCenterLicensesController`, and `listUsersController` serve lists. |
| `service.ts` | `loginUser` verifies credentials and creates session state. `createInstitution`, `createCenter`, `createCenterLicense`, `createUser`, and `updateUserStatus` orchestrate admin writes. `getAuditEvents`, `listInstitutions`, `listCenters`, `listCenterLicenses`, and `listUsers` expose filtered reads. |
| `repo.ts` | `findUserByEmail` loads login identity; `canLogIn` checks account conditions; `updateFailedLogin` and `updateFailedLoginAuditEvent` record failed attempts; `updateUserSession` and `createSessionAuditEvent` persist successful session state. `createInstitution`/`createInstitutionAuditEvent`, `createUser`, and `createCenter` persist setup records. `findInstitutionById` and `findCenterById` validate references. `createAuditEvent` and `readAuditEvent` support audit writes/reads. `listInstitutions`, `listCenters`, `listUsers`, and `listCenterLicenses` implement scoped queries. `createCenterLicense` creates a license. `updateUserStatus` changes account status and records the relevant audit trail. |
| `errors.ts` | `LoginError`, `CreateUserError`, `CreateCenterError`, and `IdentityConflictError` carry stable error codes; `checkUserStatus` rejects inactive users. |

### 4.3 `modules/audit/` — filtered audit events

| File | Contents |
|---|---|
| `routes.ts` | Admin-only `GET /audit`. |
| `schema.ts` | `auditQuerySchema` validates limit, cursor, entity/actor filters and date range; `AuditQuery` is inferred from it. |
| `controller.ts` | `listAuditEventsController` parses the query and returns paginated events, mapping invalid-cursor errors to an HTTP error. |
| `service.ts` | `listAuditEvents` delegates the validated query to the repository. |
| `repo.ts` | `InvalidAuditCursorError` identifies a missing cursor record. `listAuditEvents` constructs database filters/order/cursor and reads the matching audit page. |

### 4.4 `modules/policy/` — policy versions and governance

| File | Contents |
|---|---|
| `routes.ts` | Authenticated active-policy read; system-admin draft listing, creation, approval, and signoff. |
| `schema.ts` | `policyDraftSchema` validates reason and parameter changes; `policySignoffSchema` validates clinical signoff; `policyDraftListQuerySchema` validates list limit. |
| `controller.ts` | `requestId` derives trace metadata; `sendPolicyError` translates domain errors. `getActivePolicyController`, `listPolicyDraftsController`, `createPolicyDraftController`, `approvePolicyDraftController`, and `signoffPolicyDraftController` serve policy operations. |
| `service.ts` | `getActivePolicy`, `listPolicyDrafts`, `createPolicyDraft`, `approvePolicyDraft`, and `signoffPolicyDraft` form the public policy service API. |
| `repo.ts` | `isRecord` guards JSON-like objects; `readPolicyAuditMeta` decodes draft change metadata; `displayPolicyValue` renders values; `parsePolicyValue` parses values by their existing parameter type. `assertTightening` enforces monotonic policy constraints; `assertHardLimits` checks fixed bounds. `findDraftAuditMeta` reads draft metadata; `assertDraftBaseIsCurrent` rejects drafts based on a stale active version; `activateVersion` archives the former version and activates a new one. `getActivePolicy` and `listPolicyDrafts` read state. `createPolicyDraft` validates/copies changed parameters and creates a version. `approvePolicyDraft` enforces independent approval and determines whether clinical signoff is needed. `signoffPolicyDraft` records clinical signoff and activates the draft. |
| `errors.ts` | `PolicyErrorCode` and `PolicyError` carry policy-state, validation, and governance failures with HTTP statuses. |

### 4.5 `modules/public/` — public center discovery

| File | Contents |
|---|---|
| `routes.ts` | Public `GET /public/centers`. |
| `schema.ts` | `publicCenterQuerySchema` validates optional governorate and search filters. |
| `controller.ts` | `listPublicCentersController` validates filters and returns public results. |
| `service.ts` | `listPublicCenters` exposes the discovery operation. |
| `repo.ts` | `listPublicCenters` searches center/institution names and governorate, selecting only public location fields. |

### 4.6 `modules/kb/` — knowledge articles

| File | Contents |
|---|---|
| `routes.ts` | Public published-article list; authenticated admin-only list/create/submit/review routes. |
| `schema.ts` | `kbArticleStatusSchema`, `createKbArticleSchema`, `kbListQuerySchema`, and `kbReviewSchema`; inferred create/list/review types. |
| `controller.ts` | `requestId` reads/creates trace ID; `sendKbError` maps KB errors; `articleId` validates UUID route IDs. `listKbController` and `listPublishedKbController` serve private/public lists. `createKbArticleController`, `submitKbArticleController`, and `reviewKbArticleController` implement article workflow HTTP actions. |
| `service.ts` | `assertCanEdit` and `assertCanReview` enforce article capabilities. `listArticles` and `listPublishedArticles` read records; `createArticle`, `submitArticle`, and `reviewArticle` orchestrate author/reviewer workflow. |
| `repo.ts` | `listArticles` pages private/admin records; `createArticle` inserts the question/answer/keywords/source and audit event; `submitArticle` changes draft to pending; `reviewArticle` records independent approval/rejection and publication metadata; `getPublishedArticles` selects public fields from published rows only. |
| `errors.ts` | `KbErrorCode` and `KbError` represent forbidden, missing article, invalid workflow state, author mismatch, and self-review errors. |

### 4.7 `modules/donors/` — donors, visits, eligibility, and collection

| File | Contents |
|---|---|
| `routes.ts` | Donor lookup/create/update; visit create, consent, assessment, decision; donation create, each guarded by the required role. |
| `schema.ts` | `donorLookupSchema`, `createDonorSchema`, `updateDonorSchema`, `createVisitSchema`, `consentSchema`, `assessmentSchema`, `donorDecisionSchema`, and `createDonationSchema`; exports inferred inputs. |
| `controller.ts` | `getRequestId`, `handleError`, and `invalidInput` implement request tracing/validation/error mapping. `lookupDonorController`, `createDonorController`, `updateDonorController`, `createVisitController`, `recordConsentController`, `recordAssessmentController`, `decideVisitController`, and `recordDonationController` are the HTTP handlers. |
| `service.ts` | `protectCreateDonor` and `protectDonorUpdate` encrypt/index personal data; `presentDonor` prepares safe API output. `lookupDonor`, `createDonor`, `updateDonor`, `createVisit`, `recordConsent`, `recordAssessment`, `decideVisit`, and `recordDonation` call the corresponding repository workflows. |
| `repo.ts` | `isRecord` and `isStringArray` safely inspect policy JSON; `getAge` calculates age; `getActivePolicy` loads eligibility thresholds; `evaluateRules` evaluates assessment/rule inputs; `assertCollectionCenter` checks center capability; `audit` builds audit rows. `lookupDonor`, `createDonor`, and `updateDonor` access donor records. `createVisit`, `recordConsent`, and `recordAssessment` manage screening workflow. `decideVisit` records physician eligibility; `recordDonation` creates donation/unit state and related lab workflow. |
| `errors.ts` | `DonorErrorCode` and `DonorError` map donor, visit, policy, eligibility, and donation failures to HTTP statuses. |

### 4.8 `modules/inventory/` — stock and storage operations

| File | Contents |
|---|---|
| `routes.ts` | Unit lookup, donation units, inventory/expired lists, unit removal/evaluation, and temperature-log routes. |
| `schema.ts` | `uuidParamSchema`, `inventoryQuerySchema`, `temperatureLogQuerySchema`, `createTemperatureLogSchema`, `unitRemovalSchema`, and `unitEvaluationSchema`; inferred types for validated inputs. |
| `controller.ts` | `handleError`, `invalidInput`, and `requestId` provide shared controller helpers. `getUnitByNumberController`, `listDonationUnitsController`, `listInventoryController`, `listExpiredUnitsController`, `createTemperatureLogController`, `listTemperatureLogsController`, `removeUnitController`, and `evaluateUnitController` serve endpoints. |
| `service.ts` | `requireCenterId` enforces bank scope. `getUnitByNumber`, `listDonationUnits`, `listInventory`, `listExpiredUnits`, `createTemperatureLog`, `listTemperatureLogs`, `removeUnit`, and `evaluateUnit` are scoped application operations. |
| `repo.ts` | `assertStorageCenter` checks center requirements; `groupParts` translates blood-group filters; `nextPage` computes cursor pagination. `getUnitByNumber`, `listDonationUnits`, `listInventory`, and `listExpiredUnits` read stock. `createTemperatureLog` and `listTemperatureLogs` persist/query environment readings. `audit` creates audit metadata. `removeUnit` and `evaluateUnit` validate state and use controlled unit transitions. |
| `errors.ts` | `InventoryErrorCode` and `InventoryError` map scope, missing-resource, cursor, policy, and state failures to HTTP status codes. |

### 4.9 `modules/lab/` — test results and release decisions

| File | Contents |
|---|---|
| `routes.ts` | Lab result creation/review, unit release/decision, lab-unit list, typing queue; role-gated. |
| `schema.ts` | `uuidParamSchema`, `labResultSchema`, `labResultReviewSchema`, `unitDecisionSchema`, and `releaseApprovalSchema`. |
| `controller.ts` | `requestId`, `handleError`, and `invalidInput` are HTTP helpers. `recordLabResultController`, `reviewLabResultController`, `approveAndReleaseUnitController`, `decideUnitController`, `listLabUnitsController`, and `listTypingUnitsController` are route handlers. |
| `service.ts` | `requireCenterId` scopes actions to a center. `recordLabResult`, `reviewLabResult`, `listLabUnits`, `listTypingUnits`, `approveAndReleaseUnit`, and `decideUnit` form the application layer. |
| `repo.ts` | `isRecord`, `isAboValue`, and `isRhValue` validate result data; `assertTypedBloodGroup` checks test-specific result shape; `audit` constructs audit events. `recordLabResult` records a result/retest and may block a unit. `reviewLabResult` enforces reviewer separation and stores review. `getCurrentResultsHash` hashes current results; `getReleaseGate` calls the database release rule. `approveAndReleaseUnit` only releases when the release gate passes. `decideUnit` records block/discard/retest decisions. `listLabUnits` and `listTypingUnits` produce work queues. |
| `errors.ts` | `LabErrorCode` and `LabError` represent unit/result/retest/review/release gate failures; optional details can describe failed release checks. |

### 4.10 `modules/requests/` — hospital requests and offers

| File | Contents |
|---|---|
| `routes.ts` | Patient lookup, create/list/read/cancel requests, bank inbox, and offer creation. |
| `schema.ts` | `createRequestSchema`, discriminated `createOfferSchema`, `patientLookupSchema`, `requestListQuerySchema`, and `inboxQuerySchema`; exports inferred request/offer/query types. |
| `controller.ts` | `getRequestId` handles trace IDs. `createRequestController`, `listRequestsController`, `listInboxRequestsController`, `createOfferController`, `getRequestByIdController`, `cancelRequestController`, and `lookupPatientController` validate request data and shape HTTP responses. |
| `service.ts` | `createRequest` protects patient data and calculates a priority-based required-by time; `listRequests`, `listInboxRequests`, and `getRequestById` serve scoped reads. `createOffer` coordinates idempotent offer creation. `cancelRequest` coordinates request cancellation and outstanding transfer rules. `lookupPatient` performs scoped, audited lookup. |
| `repo.ts` | `createRequestWithPatient` finds/creates an institution-scoped encrypted patient and request, then targets eligible centers. `requestSummary` shapes list data. `listRequestsByInstitution` and `listInboxRequestsForCenter` provide tenant-filtered pages. `createOfferForRequest` checks target/state/stock, reserves units atomically, records offer/idempotency/audit. `getRequestById` returns a scoped request and offers. `cancelRequest` releases pre-dispatch reservations, marks not-yet-dispatched units returned, and tracks cancellation after dispatch. `lookupPatientByNationalId` decrypts only an institution-matched patient and audits the lookup. |
| `errors.ts` | `OfferErrorCode`/`OfferError`, `RequestNotFoundError`, `InvalidRequestCursorError`, and `RequestCancellationBlockedError` provide typed request/offer failures. |

### 4.11 `modules/fulfillment/` — sample, typing, crossmatch, and forms

| File | Contents |
|---|---|
| `routes.ts` | Offer list/approval, paper verification, patient sample/identity, typing and reviews, crossmatch and reviews, pending crossmatch list, request form. |
| `schema.ts` | UUID, offer-list, paper-verification, patient-sample, typing, typing-review, crossmatch, and crossmatch-review schemas and inferred input types. |
| `controller.ts` | `getRequestId`, `fail`, `invalid`, and `parsedUuid` are HTTP helpers. `listOffersController`, `approveOfferController`, `verifyPaperController`, `receivePatientSampleController`, `patientIdentityController`, `recordTypingController`, `reviewTypingController`, `recordCrossmatchController`, `reviewCrossmatchController`, `listCrossmatchesController`, and `requestFormController` handle endpoint operations. |
| `service.ts` | `listOffers`, `approveOffer`, `verifyPaper`, `receivePatientSample`, `getPatientIdentity`, `recordTyping`, `reviewTyping`, `recordCrossmatch`, `reviewCrossmatch`, `listCrossmatches`, and `renderRequestForm` expose the workflow to controllers. |
| `repo.ts` | `requestTraceId` normalizes trace IDs; `audit` creates audit rows; `requireCenter` enforces bank scope; `assertOfferCenter` verifies offer ownership. `listOffers` pages center offers. `approveOffer` checks the active verified fulfillment deadline policy and updates request/offer state. `verifyPaper` records paper authorization. `receivePatientSample` stores sample and label verification. `getPatientIdentity` decrypts and audits access. `recordTyping`/`reviewTyping` enforce sample workflow and independent reviewer. `recordCrossmatch`/`reviewCrossmatch` record compatibility and independent review, including replacement behavior for incompatible units. `listCrossmatches` lists eligible reservations and records. `escapeHtml` encodes untrusted form values. `renderRequestForm` renders and audits printable HTML. |
| `errors.ts` | `FulfillmentErrorCode` and `FulfillmentError` map workflow, scope, missing entity, policy, and second-reviewer failures. |

### 4.12 `modules/transfers/` — issue, transport, receipt, recall, and documents

| File | Contents |
|---|---|
| `routes.ts` | Offer issue/dispatch/handover, transfer item receive/return, donation recall, receipt/label documents. |
| `schema.ts` | UUID, handover, receipt-condition, return, recall, and document-type schemas; inferred input types. |
| `controller.ts` | `requestId`, `invalidInput`, `handleError`, and `parseId` are request helpers. `issueOfferController`, `dispatchOfferController`, `handoverOfferController`, `receiveTransferItemController`, `returnTransferItemController`, `recallDonationController`, and `renderDocumentController` implement HTTP endpoints. |
| `service.ts` | `requireCenter` validates bank center assignment. `issueOffer`, `dispatchOffer`, `handoverOffer`, `receiveTransferItem`, `returnTransferItem`, `recallDonation`, and `renderDocument` delegate workflow operations. |
| `repo.ts` | `audit` builds audit rows; `transitionUnit` calls PostgreSQL state-machine logic; `getOfferForCenter` locks and scopes offers. `issueOffer` verifies approved offer, documents, sample and compatible reviewed crossmatches, creates transfer items, and issues units. `handoverOffer` records an encrypted receiver name and identity check. `dispatchOffer` changes units to transit and marks request fulfillment. `getTransferItem` loads the item with its transfer/request/unit context. `updateTransferCompletion`, `recomputeRequestReceiptState`, and `reduceApprovedQuantity` reconcile transfer and request counts. `receiveTransferItem` and `returnTransferItem` complete per-unit delivery outcomes. `claimIdempotency` prevents duplicate recall work. `recallDonation` recalls eligible units and adjusts active reservations/offers. `escapeHtml` encodes generated-document content; `documentHtml` wraps printable markup; `recordFormIssuance` stores a content hash and audit event. `renderDocument` checks scope and renders a receipt or label. `encryptReceiverName` encrypts handover receiver data at rest. |
| `errors.ts` | `TransferErrorCode` and `TransferError` map transfer, scope, policy/state, idempotency, and missing-resource failures to HTTP codes. |

## 5. API authorization and state rules

- A session cookie is parsed by shared auth middleware; the authenticated `User` is attached to the Express request.
- `requireRole(...)` checks role before the controller runs. Services and repositories also check tenant scope (institution/center); a valid role alone is not sufficient.
- List and lookup APIs must scope data to the current user's institution or center where applicable.
- Domain state changes are not arbitrary updates. The API locks the relevant rows, checks current state, and uses the PostgreSQL transition function for blood-unit statuses.
- Patient and donor identifiers are protected with encryption and keyed indexes; only authorized operations decrypt them. Identity reads are audited.
- Review separation applies to lab results, patient typing/crossmatch, KB articles, and policy drafts where implemented.
- Idempotency keys protect operations where a client retry must not create duplicate outcomes.

## 6. Database and shared-code inventory

### 6.1 API core infrastructure

| File/folder | Purpose and functions |
|---|---|
| `apps/api/src/core/DB_connection.ts` | Exposes the configured Drizzle/PostgreSQL connection used by repositories. |
| `apps/api/src/core/auth/require-auth.ts` | `requireAuth` reads a session cookie, resolves the live session, attaches its user/session ID to `Request`, and rejects unauthenticated/expired sessions. |
| `apps/api/src/core/auth/require-role.ts` | `requireRole` creates Express middleware that checks the authenticated user's role against the allowed role set. |
| `apps/api/src/core/auth/session-cookie.ts` | `getSessionToken` extracts a session token from the Cookie header; `setSessionCookie` sends the HTTP-only session cookie; `clearSessionCookie` expires it. |
| `apps/api/src/core/auth/session-service.ts` | Session operations, including lookup by token and revocation; session lifetime is controlled by configuration. |
| `apps/api/src/core/auth/session-token.ts` | `createSessionToken` generates a random session secret; `hashSessionToken` hashes it before persistence; `hashUserAgent` derives a non-plaintext user-agent fingerprint. |
| `apps/api/src/core/security/patient-data.ts` | Validates patient-data key configuration, encrypts sensitive patient fields, computes a keyed lookup index, and decrypts fields only for authorized workflows. |
| `apps/api/src/core/security/donor-data.ts` | Applies field protection and keyed lookup to donor identifiers/contact data. |
| `apps/api/src/types/express.d.ts` | TypeScript declaration merging adds optional `user` and `sessionId` fields to Express requests. |
| `apps/api/src/scripts/seed-admin.ts` | Reads local seed credentials, creates an institution and an Argon2-hashed active system administrator, then exits. |

### 6.2 Drizzle schema files

Each schema file below defines one or more PostgreSQL enums/tables using Drizzle builders. Table declarations specify column types, defaults, required/optional values, foreign keys, and indexes. `index.ts` files re-export declarations for convenient imports; they do not perform queries.

```text
apps/api/src/core/db/schema/
  1-core/                    users, sessions, centers, institutions, licenses, audit, idempotency
  2-policy/                  versioned policy and parameters
  3-donors/                  donors, registry, visits, consent, assessments, donations
  4-units/                   blood units, enums, events, transitions, evaluations
  5-testing/                 lab orders/results/reviews and release decisions
  6-reservations and storage/ reservations and temperature history
  7-requests/                patients, requests, offers, targets
  8-content/                 published-knowledge article schema
  8-fulfillment/             samples, crossmatches, transfers, handovers, form issuance
```

| Schema folder | Files and responsibility |
|---|---|
| `1-core/` | `audit-events.ts` append-only audit records; `blood-centers.ts` centers; `center-licenses.ts` activity licenses; `enums.ts` shared account/center enums; `idempotency-keys.ts` retry deduplication; `institutions.ts` tenant institutions; `sessions.ts` hashed authentication sessions; `users.ts` account identity, role, status, scope; `index.ts` re-exports these declarations. |
| `2-policy/` | `enums.ts` policy lifecycle enums; `policy-parameters.ts` versioned parameter values and verification metadata; `policy-versions.ts` version state, approvals, and signoffs; `index.ts` re-exports the policy schema. |
| `3-donors/` | `assessments.ts` screening answers/measurements; `consents.ts` recorded consent; `donations.ts` donation record; `donor-registry.ts` protected donor registry/index data; `donors.ts` donor identity/contact fields; `enums.ts` donor/visit enums; `visits.ts` visit lifecycle; `index.ts` re-exports donor tables. |
| `4-units/` | `blood-units.ts` unit identity, component, expiry, blood group, status, and version; `enums.ts` unit status and blood-group enums; `unit-evaluations.ts` evaluation outcomes; `unit-events.ts` transition history; `unit-status-transitions.ts` allowed transition matrix; `index.ts` re-exports unit tables. |
| `5-testing/` | `enums.ts` laboratory/release enums; `lab_result_reviews.ts` independent result review; `lab_results.ts` test results and retest chain; `lab_samples.ts` sample records; `lab_test_orders.ts` required test orders; `release_decisions.ts` physician decisions; `result_approvals.ts` approval history; `index.ts` re-exports testing tables. |
| `6-reservations and storage/` | `reservation_items.ts` active/inactive unit holds associated with offers; `storage_temperature_logs.ts` temperature observations/actions; `index.ts` re-exports storage/reservation tables. |
| `7-requests/` | `blood_requests.ts` hospital demand and lifecycle; `offers.ts` center responses to demand; `patients.ts` institution-scoped encrypted patient records; `request_targets.ts` centers invited to respond; `index.ts` re-exports request tables. |
| `8-content/` | `enums.ts` knowledge article lifecycle; `kb-articles.ts` questions, answers, keywords, source, author/reviewer, version and publication timestamps; `index.ts` re-exports KB tables. |
| `8-fulfillment/` | `crossmatch-records.ts` crossmatch and independent review; `form-issuances.ts` printable form metadata/hash; `handovers.ts` receiver/handover record; `patient-samples.ts` sample receipt and typing workflow; `transfer-items.ts` per-unit transport/receipt state; `transfers.ts` offer-level transfer; `index.ts` re-exports fulfillment tables. |
| schema root | `apps/api/src/core/db/schema/index.ts` combines domain exports for imports by repositories and scripts. |

Drizzle's `$inferSelect` and `$inferInsert` infer row and insert types from these table definitions. The migration SQL is what changes a running database; editing a TypeScript schema alone does not apply the change.

### 6.3 PostgreSQL functions and migrations

| File/folder | Purpose |
|---|---|
| `db/functions/transition_unit.sql` | Central database state-transition operation. Validates permitted transitions/roles/version and records unit history rather than allowing arbitrary status changes. |
| `db/functions/unit_release_ready.sql` | Database release-gate function. Checks that required test/review/approval conditions hold before a unit can be released. |
| `db/migrations/0000_last_weapon_omega.sql` through `db/migrations/0010_new_the_liberteens.sql` | Ordered forward SQL migrations. The migration journal defines ordering; each SQL file is the authoritative detail for its schema/data change. Migration `0010_new_the_liberteens.sql` adds the current content/fulfillment schema and its required unit transition rows. |
| `db/migrations/meta/` | Drizzle snapshots and `_journal.json` track schema state and migration order; generated metadata should remain consistent with SQL migrations. |

The database functions are called by application repositories with parameterized SQL. State history and transactional constraints are deliberately placed in PostgreSQL so concurrent API requests cannot bypass them.

## 7. Frontend and chatbot inventories

### 7.1 `apps/web/`

The browser application is organized under `apps/web/`. `index.html` is the browser document shell, `src/index.css` contains global CSS, and `public/` serves static assets independently from application code. The repository's observed public assets are `favicon.ico`, `blood.svg`, `chatbot.svg`, `egypt.svg`, `logo.svg`, `medical-caduceus-svgrepo-com.svg`, and `minstry.svg`.

The design intent in the repository README is a UI with public and staff screens and an assistant panel. React/TypeScript syntax is covered in section 2.5. Route-specific views and components should call the API rather than implement database or workflow rules in the browser. Consult [Postman API test guide](./postman-tests.md) for backend request contracts.

### 7.2 `apps/chatbot/`

The chatbot is a Python application under `apps/chatbot/app/`. Its responsibilities are read-only assistance over approved knowledge, intent/slot processing, safety guards, and displayable action cards; it must not write clinical or blood-bank state.

| File/folder | Role in the assistant flow |
|---|---|
| `requirements.txt` | Python dependency list for the chatbot workspace. |
| `app/__init__.py` | Marks the chatbot application package. |
| `app/main.py` | Creates/configures the FastAPI app and mounts routers. |
| `app/settings.py` | Reads and validates chatbot configuration. |
| `app/session.py` | Manages request/session context for a conversation. |
| `app/data.py` | Holds application-level data access/configuration for the assistant. |
| `app/cards.py` | Defines action-card presentation data. Cards navigate users to UI screens; they are not write commands. |
| `app/routers/__init__.py` | Router package exports. |
| `app/routers/ask.py` | Handles the assistant ask endpoint and sends a user question into the pipeline. |
| `app/pipeline/__init__.py` | Pipeline package exports. |
| `app/pipeline/engine.py` | Coordinates question processing and response generation. |
| `app/pipeline/normalize.py` | Normalizes text before matching. |
| `app/pipeline/intent.py` | Resolves the likely user intent. |
| `app/pipeline/slots.py` | Extracts structured entities/slots needed for a guided answer. |
| `app/pipeline/validators.py` | Validates extracted values and required information. |
| `app/pipeline/guards.py` | Blocks disallowed, unsupported, or unsafe answer/action paths. |
| `app/pipeline/templates.py` | Builds deterministic response text from known templates. |
| `app/kb/__init__.py` | Knowledge-base package exports. |
| `app/kb/loader.py` | Loads published knowledge content for the chatbot. |
| `app/kb/index.py` | Searches/selects relevant loaded knowledge records. |
| `app/tools/__init__.py` | Tool package exports. |
| `app/tools/faq.py` | Read-only FAQ/knowledge retrieval helpers. |
| `app/tools/actions.py` | Constructs allow-listed UI action cards; it does not persist business data. |

Typical question flow:

```text
HTTP request -> ask router -> session/context -> normalize text
  -> classify intent -> extract/validate slots -> apply safety/role guards
  -> retrieve matching published knowledge or FAQ
  -> render a template and optional UI-only action card -> HTTP response
```

Python-specific function declarations, asynchronous coroutines, type annotations, and FastAPI decorators are explained in section 2.6. `__pycache__/` directories and `.pyc` bytecode are generated by Python and are not source files to edit or document individually.

## 8. Running and validating changes

Root package scripts currently include:

| Command | Purpose |
|---|---|
| `npm run dev` | Run the API in TypeScript watch mode |
| `npm run typecheck` | Type-check the TypeScript workspace without emitting files |
| `npm run build` | Compile TypeScript |
| `npm run db:generate` | Generate a Drizzle SQL migration from schema changes |
| `npm run db:check` | Check migration journal consistency |
| `npm run db:migrate` | Apply migrations to the configured PostgreSQL database |
| `npm run dev:web` | Start the web workspace's development server |
| `npm run build:web` | Build the web workspace |

`db:migrate` changes the configured database. Verify the connection target and review migrations before running it; never apply local migrations to a shared or production database accidentally.

## 9. Keeping this documentation accurate

When adding a module, document its files and exported functions here and add the endpoint's method, role, body, and workflow position to [Postman API test guide](./postman-tests.md). When changing schemas or data transitions, update the architecture/data model description and explain any new invariants. This guide describes repository code; it does not certify clinical suitability or regulatory compliance.
