# Postman API test guide

This guide covers the API routes currently mounted by the server, including the identity, policy, content, donor, laboratory, inventory, request, fulfillment, and transfer workflows.

## 1. Before testing

### Start the API

From the repository root, configure the local environment and database, apply the migrations in your own development database, then run:

```powershell
npm run dev
```

The API base URL is `http://localhost:3000/api/v1`. The server validates patient-data encryption configuration during startup. Set `DATA_ENC_KEY` and `ID_INDEX_KEY` to separate base64-encoded random 32-byte keys, set `DATA_ENC_KEY_VERSION=1`, and configure `SESSION_SECRET` and `SESSION_COOKIE_NAME`. Do not copy production keys into a test environment. For example, generate a local key with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

`npm run db:migrate` applies migrations to the configured database. The migrations generated for these endpoints are not automatically applied by this guide; only run that command against a disposable/local database after reviewing the SQL.

### Create Postman environments

Create environment variables as needed:

| Variable | Example | Purpose |
|---|---|---|
| `baseUrl` | `http://localhost:3000/api/v1` | API base URL |
| `adminEmail`, `adminPassword` | Your local admin account | `system_admin` login |
| `doctorEmail`, `doctorPassword` | Your local doctor account | `treating_doctor` login |
| `bankEmail`, `bankPassword` | Your local bank account | `blood_bank_manager` login |
| `nurseEmail`, `nursePassword` | Your local nurse account | `reception_nurse` login |
| `physicianEmail`, `physicianPassword` | Your local physician account | `center_physician` login |
| `labEmail`, `labPassword` | Your local lab account | `lab_tech` login |
| `institutionId`, `centerId`, `userId` | UUIDs returned by setup requests | Setup IDs |
| `donorId`, `visitId`, `donationId`, `unitId` | UUIDs returned by donor/inventory requests | Donation workflow IDs |
| `requestId`, `offerId`, `sampleId`, `reservationId` | UUIDs returned by request workflow | Request workflow IDs |
| `transferId`, `transferItemId`, `crossmatchId`, `typingId` | UUIDs returned by workflow requests | Fulfillment IDs |
| `policyId`, `articleId` | UUIDs returned by policy/KB requests | Policy and KB IDs |

Use the Postman cookie jar for session authentication. `POST /auth/login` responds with `Set-Cookie`; subsequent authenticated calls must send that cookie. Keep a separate Postman workspace/cookie jar for each role (or log out before switching users), because the session cookie is shared for a given host. Do not configure Bearer-token authentication: this API uses an HTTP-only session cookie.

For JSON requests, set `Content-Type: application/json`. `POST /requests/:id/offers` and `POST /donations/:id/recall` require an `Idempotency-Key` header. Optional `X-Request-Id` headers can be sent for traceability. Routes are under `/api/v1`; do not add `/auth` to the institution, center, or user creation paths.

### Authentication and roles

| Role | Used for |
|---|---|
| `system_admin` | System setup, policy, KB administration, audit, institution and license lists |
| `facility_admin` | User/center lists and user creation/status within allowed institution scope |
| `treating_doctor` | Patient lookup, requests, request approval, sample receiving at the hospital, transfer receipt |
| `blood_bank_manager` | Offers, paper verification, inventory, laboratory operations at the bank, transfer issue/dispatch |
| `reception_nurse` | Donor registration, visit consent and assessment, donation registration |
| `center_physician` | Donor eligibility decision, unit evaluation/release decisions, donation recall |
| `lab_tech` | Lab results, patient typing/crossmatch, reviews |

Roles must be assigned to accounts with the required institution/center scope. A `treating_doctor` must be associated with the receiving institution; bank and laboratory accounts need the source center.

## 2. Recommended end-to-end order

1. Log in as `system_admin`; create/list institutions, centers, licenses, and the required users.
2. Verify `GET /policy/active`. Offer approval requires an active policy parameter `ops.offer.fulfillment_deadline_min` with `verificationStatus: "verified"` and a future request `requiredBy`. If it is absent, offer approval correctly returns a policy configuration conflict. Policy drafts can only change existing seeded parameters; first seed a baseline policy if the local database has none.
3. As `reception_nurse`, create a donor, visit, consent, assessment; as `center_physician`, record the eligibility decision; then as the nurse record the donation.
4. As `blood_bank_manager`, inspect inventory and temperature logs. As `lab_tech`, record and review required lab results; as `center_physician`, approve/release or decide the unit.
5. As `treating_doctor`, look up/create the patient request. As `blood_bank_manager`, create an offer. As the doctor, approve the offer.
6. As the bank manager, verify paper authorization and receive a labeled patient sample. As a lab tech, record typing and have a different lab tech review it. Record and review crossmatches.
7. As the bank manager, issue the offer, record handover, then dispatch it. As the receiving doctor, receive or return each transfer item.
8. Use the document endpoints, list/audit endpoints, public centers, and published KB endpoints as appropriate.

Keep the IDs returned by each response in environment variables. Endpoint responses generally wrap records in `result`, `items`, `user`, `request`, `offer`, or the singular entity named by the operation; inspect the response before setting the next ID.

## 3. Endpoint checklist

The following paths are exact. All paths are prefixed with `{{baseUrl}}`.

### Identity and administration

| Method and path | Access | Query/body |
|---|---|---|
| `POST /auth/login` | Public | `{ "email": "...", "password": "..." }` |
| `POST /auth/logout` | Session if present | No body; clears session cookie |
| `GET /me` | Any authenticated user | None |
| `POST /institutions` | `system_admin` | Institution object (below) |
| `POST /centers` | `system_admin` | Center object (below) |
| `POST /users` | `system_admin`, `facility_admin` | User object (below) |
| `POST /centers/:id/licenses` | `system_admin` | License object (below) |
| `PATCH /users/:id/status` | `system_admin`, `facility_admin` | `{ "status": "active" }` |
| `GET /institutions?limit=100` | `system_admin` | `limit` 1–100 |
| `GET /centers?limit=100` | `system_admin`, `facility_admin` | `limit` 1–100 |
| `GET /centers/:id/licenses` | `system_admin`, `facility_admin` | Center UUID |
| `GET /users?limit=100` | `system_admin`, `facility_admin` | `limit` 1–100 |
| `GET /audit-events` | `system_admin` | Legacy audit list |

### Policy, audit, public content

| Method and path | Access | Query/body |
|---|---|---|
| `GET /policy/active` | Authenticated | None |
| `GET /policy/drafts?limit=100` | `system_admin` | `limit` 1–100 |
| `POST /policy/drafts` | `system_admin` | Draft object (below) |
| `POST /policy/drafts/:id/approve` | `system_admin` | No body |
| `POST /policy/drafts/:id/signoff` | `system_admin` | Clinical signoff object (below) |
| `GET /audit?limit=50&cursor=&entityType=&entityId=&actorId=&from=&to=` | `system_admin` | All filters optional; `from` must not be after `to` |
| `GET /public/centers?governorate=&search=` | Public | Optional filters |
| `GET /kb/published?limit=50` | Public | `limit` 1–100 |
| `GET /kb?limit=100&status=draft` | `system_admin` | Optional status: `draft`, `pending`, `published`, `rejected` |
| `POST /kb` | `system_admin` | Article object (below) |
| `POST /kb/:id/submit` | `system_admin` | No body; article author or admin |
| `POST /kb/:id/review` | `system_admin` | Review object (below); reviewer cannot be the author |

### Donor and visit workflow

| Method and path | Access | Query/body |
|---|---|---|
| `POST /donors/lookup` | `reception_nurse` | `{ "nationalId": "..." }` |
| `POST /donors` | `reception_nurse` | Donor object (below) |
| `PATCH /donors/:id` | `reception_nurse` | Any non-empty subset of updateable donor fields |
| `POST /visits` | `reception_nurse` | `{ "donorId": "{{donorId}}" }` |
| `POST /visits/:id/consents` | `reception_nurse` | Consent object (below) |
| `POST /visits/:id/assessment` | `reception_nurse` | Assessment object (below) |
| `POST /visits/:id/decision` | `center_physician` | Decision object (below) |
| `POST /donations` | `reception_nurse` | Donation object (below) |

### Units, inventory, temperature, and lab

| Method and path | Access | Query/body |
|---|---|---|
| `GET /units/:code` | `blood_bank_manager` | `:code` is the unit number, not a UUID |
| `GET /donations/:id/units` | `blood_bank_manager` | Donation UUID |
| `GET /inventory?limit=50&cursor=&group=&component=&status=&expiring_within_days=` | `blood_bank_manager` | Optional filters |
| `GET /inventory/expired` | `blood_bank_manager` | None |
| `POST /units/:id/removal` | `blood_bank_manager` | Removal object (below) |
| `POST /units/:id/evaluation` | `blood_bank_manager`, `center_physician` | Evaluation object (below) |
| `POST /temperature-logs` | `blood_bank_manager` | Temperature log object (below) |
| `GET /temperature-logs?limit=20&cursor=` | `blood_bank_manager` | `limit` 1–100 |
| `POST /units/:id/results` | `lab_tech` | Lab result object (below) |
| `POST /results/:id/review` | `lab_tech` | Lab review object (below) |
| `POST /units/:id/approve-and-release` | `center_physician` | `{}` or optional reason code |
| `POST /units/:id/decisions` | `center_physician` | Unit decision object (below) |
| `GET /lab/units` | `lab_tech` | None |
| `GET /lab/typing` | `lab_tech` | None |

### Requests, offers, and fulfillment

| Method and path | Access | Query/body |
|---|---|---|
| `POST /patients/lookup` | `treating_doctor` | `{ "nationalId": "..." }` |
| `POST /requests` | `treating_doctor` | Request object (below) |
| `GET /requests?limit=50&cursor=&status=` | `treating_doctor` | Optional status filter |
| `GET /requests/:id` | `treating_doctor` | Request UUID |
| `GET /requests/:id/form` | `treating_doctor` | Returns printable HTML and records issuance |
| `POST /requests/:id/cancel` | `treating_doctor` | No body; may return `CancelRequested` after dispatch |
| `GET /inbox/requests?limit=50&cursor=` | `blood_bank_manager` | Optional pagination |
| `POST /requests/:id/offers` | `blood_bank_manager` | Offer decision object (below), required `Idempotency-Key` header |
| `GET /offers?limit=100&cursor=` | `blood_bank_manager` | Optional pagination |
| `POST /offers/:id/approve` | `treating_doctor` | No body |
| `POST /offers/:id/paper-verification` | `blood_bank_manager` | `{ "note": "..." }` (optional note) |
| `POST /offers/:id/patient-sample` | `blood_bank_manager` | `{ "tubeType": "EDTA", "labelVerified": true }` |
| `GET /offers/:id/patient-identity` | `blood_bank_manager`, `lab_tech` | Audited patient identity access |
| `POST /samples/:id/typing` | `lab_tech` | `{ "abo": "A", "rh": "positive" }` |
| `POST /typing/:id/review` | `lab_tech` | `{ "decision": "confirmed", "note": "..." }` |
| `POST /reservations/:id/crossmatch` | `lab_tech` | Crossmatch object (below) |
| `POST /crossmatch/:id/review` | `lab_tech` | Crossmatch review object (below) |
| `GET /lab/crossmatches` | `lab_tech` | None |

### Transfers and documents

| Method and path | Access | Query/body |
|---|---|---|
| `POST /offers/:id/issue` | `blood_bank_manager` | No body |
| `POST /offers/:id/dispatch` | `blood_bank_manager` | No body; requires recorded handover |
| `POST /offers/:id/handover` | `blood_bank_manager` | Handover object (below) |
| `POST /transfer-items/:id/receive` | `treating_doctor` | Receipt object (below) |
| `POST /transfer-items/:id/return` | `treating_doctor`, `blood_bank_manager` | Return object (below) |
| `POST /donations/:id/recall` | `blood_bank_manager`, `center_physician` | Recall object (below) and `Idempotency-Key` header |
| `GET /documents/receipt/:entityId` | `blood_bank_manager`, `treating_doctor` | Transfer UUID or offer UUID; returns printable HTML |
| `GET /documents/label/:entityId` | `blood_bank_manager`, `treating_doctor` | Unit UUID; returns printable HTML |

## 4. Request examples

Replace sample text with local test values. IDs such as `{{institutionId}}` must be UUIDs returned by earlier requests.

### Identity, setup, and administration

```http
POST {{baseUrl}}/auth/login
Content-Type: application/json
```
```json
{ "email": "{{adminEmail}}", "password": "{{adminPassword}}" }
```
Expected: `200`, a `user` object, and a session `Set-Cookie`. Postman should retain the cookie.

```http
GET {{baseUrl}}/me
```
Expected: `200` with the current `user`. Test a protected request before login for `401`, and a wrong-role request for `403`.

```json
POST /institutions
{ "name": "Postman General Hospital", "kind": "hospital", "governorate": "Cairo" }
```
`kind` is `hospital`, `university`, or `health_body`. Save `institution.id` as `institutionId`.

```json
POST /centers
{ "name": "Postman Blood Bank", "type": "storage", "institutionId": null, "latitude": 30.04, "longitude": 31.23 }
```
`type` is `collection` or `storage`; `institutionId` may be omitted or null. Save `center.id`.

```json
POST /centers/{{centerId}}/licenses
{ "activity": "store", "licenseNo": "TEST-LIC-001", "validFrom": "2025-01-01T00:00:00.000Z", "validTo": "2030-01-01T00:00:00.000Z" }
```
Activities: `collect`, `test`, `store`, `issue`. Use dates where `validTo` is later than `validFrom`.

```json
POST /users
{
  "institutionId": "{{institutionId}}",
  "centerId": "{{centerId}}",
  "role": "blood_bank_manager",
  "email": "bank-test@example.test",
  "password": "LocalTestPass123",
  "professionalLicenseNo": "LIC-TEST-01"
}
```
Use a unique email and a password of at least 12 characters. Doctor roles require `professionalLicenseNo`. Valid creatable roles are `treating_doctor`, `center_physician`, `blood_bank_manager`, `lab_tech`, `reception_nurse`, and `facility_admin`; `system_admin` must be seeded/created through trusted local setup.

```json
PATCH /users/{{userId}}/status
{ "status": "inactive" }
```
Valid statuses: `active`, `inactive`, `suspended`. Try `GET /institutions?limit=100`, `GET /centers?limit=100`, `GET /centers/{{centerId}}/licenses`, and `GET /users?limit=100` to verify setup. These list responses contain `items`, `total`, and `nextCursor`.

`POST /auth/logout` returns `204` and clears the session cookie. `GET /audit-events` is retained as a legacy admin audit endpoint; use `GET /audit` for filtered/paginated audit tests.

### Policy, audit, public centers, and KB

```json
POST /policy/drafts
{
  "changeReason": "Local Postman test of a seeded operational parameter.",
  "changes": [
    { "code": "ops.offer.fulfillment_deadline_min", "value": "60" }
  ]
}
```
The parameter must already exist in the active seeded policy. `value` is a string; numeric parameters are parsed as numbers. Save the returned version ID as `policyId`. A non-medical change can be approved by a different system admin:

```http
POST {{baseUrl}}/policy/drafts/{{policyId}}/approve
```
For a medical policy change, approval sets the draft to `pending`, then call:

```json
POST /policy/drafts/{{policyId}}/signoff
{ "clinicalSignoffName": "Local Clinical Reviewer", "clinicalSignoffRef": "TEST-CLINICAL-SIGNOFF-001" }
```
`GET /policy/active` returns the active version and parameters. `GET /policy/drafts?limit=100` lists drafts. Policy author and approver must be different users; medical changes require approval before signoff.

```http
GET {{baseUrl}}/audit?limit=50&entityType=blood_request&from=2025-01-01T00:00:00.000Z&to=2030-01-01T00:00:00.000Z
```
Other optional filters are `cursor` (UUID), `entityId`, and `actorId` (UUID). Use an ISO date/time for `from` and `to`. `GET /public/centers?governorate=Cairo&search=Blood` is public and returns center name/location fields.

```json
POST /kb
{
  "question": "How do I test this article?",
  "answer": "Create a draft, submit it, then have another administrator review it.",
  "keywords": ["testing", "postman"],
  "sourceRef": "LOCAL-TEST-DOC-001"
}
```
Save `id` as `articleId`. Then submit and review it with a different system administrator:

```http
POST {{baseUrl}}/kb/{{articleId}}/submit
```
```json
POST /kb/{{articleId}}/review
{ "decision": "approve", "notes": "Reviewed for local testing." }
```
For rejection use `{"decision":"reject","notes":"Reason required"}`. `GET /kb?limit=100&status=pending` is admin-only. `GET /kb/published?limit=50` is public and returns only published article content and publication metadata.

### Donors, visits, and donations

```json
POST /donors
{
  "nationalId": "TEST-NID-001",
  "fullName": "Postman Donor",
  "phone": "+201000000000",
  "birthDate": "1995-01-15",
  "sex": "male",
  "addressGovernorate": "Cairo"
}
```
National IDs are encrypted/indexed by the API; use synthetic test values only. Save `donor.id`. `POST /donors/lookup` takes `{"nationalId":"TEST-NID-001"}`; `PATCH /donors/{{donorId}}` may update `fullName`, `phone`, `birthDate`, `sex`, or `addressGovernorate` and must contain at least one field.

```json
POST /visits
{ "donorId": "{{donorId}}" }
```
Save `visit.id`. Record consent:

```json
POST /visits/{{visitId}}/consents
{ "type": "donation", "formVersion": "1.0" }
```
`type` is `donation` or `testing_notification`. Assessment:

```json
POST /visits/{{visitId}}/assessment
{
  "questionnaireVersion": "1.0",
  "answers": [{ "questionId": "q1", "answer": true }],
  "systolic": 120,
  "diastolic": 80,
  "pulse": 72,
  "temperatureC": 36.8,
  "weightKg": 70,
  "hbGdl": 14
}
```
Measurements are optional but must remain in their accepted ranges. The physician decision is:

```json
POST /visits/{{visitId}}/decision
{ "decision": "accepted" }
```
Or defer with `{"decision":"deferred","medicalReasonCode":"TEST_REVIEW","deferredUntil":"2030-01-01T00:00:00.000Z"}`.

```json
POST /donations
{
  "visitId": "{{visitId}}",
  "unitNumber": "TEST-UNIT-0001",
  "expiryAt": "2030-01-01T00:00:00.000Z",
  "responsiblePhysicianId": "{{physicianUserId}}",
  "bagType": "standard",
  "anticoagulantSolution": "CPDA-1",
  "lotNo": "TEST-LOT-1"
}
```
Save the returned donation/unit IDs. Then test `GET /donations/{{donationId}}/units`. A test donation must have an accepted visit and a valid responsible physician.

### Inventory and laboratory

```http
GET {{baseUrl}}/inventory?limit=50&group=O%2B&component=RBC&status=released&expiring_within_days=30
```
Supported groups: `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`. `status` may be `quarantined`, `released`, `blocked`, `discarded`, `reserved`, `issued`, `in_transit`, `received`, `returned`, `expired`, or `recalled`. `cursor` is a UUID. Also test `GET /units/TEST-UNIT-0001`, `GET /inventory/expired`, and `GET /temperature-logs?limit=20`.

```json
POST /temperature-logs
{ "deviceLabel": "POSTMAN-FRIDGE-1", "recordedAt": "2026-01-01T10:00:00.000Z", "valueC": 4.2, "actionTaken": "Routine test reading" }
```
`recordedAt` and `actionTaken` are optional.

```json
POST /units/{{unitId}}/results
{ "orderId": "{{labOrderId}}", "resultStatus": "negative", "value": { "result": "negative" } }
```
`resultStatus` is `negative`, `reactive`, `invalid`, `inconclusive`, or `determined`. `orderId` comes from the lab unit/test queue; use the actual order ID, not the unit ID. For an `ABO` order, send `{"orderId":"{{labOrderId}}","resultStatus":"determined","value":{"abo":"O"}}`; for an `Rh` order, send `{"orderId":"{{labOrderId}}","resultStatus":"determined","value":{"rh":"positive"}}`. Other non-negative results require a `reason`. Review each result:

```json
POST /results/{{resultId}}/review
{ "decision": "confirmed", "note": "Verified local test result." }
```
Then inspect `GET /lab/units` and `GET /lab/typing`.

```json
POST /units/{{unitId}}/approve-and-release
{ "reasonCode": "POSTMAN_TEST" }
```
The body may be `{}`. For other physician decisions:

```json
POST /units/{{unitId}}/decisions
{ "decision": "block", "reasonCode": "POSTMAN_TEST", "note": "Test-only block" }
```
`decision` is `block`, `discard`, or `retest_authorized`. A unit can also be evaluated with:

```json
POST /units/{{unitId}}/evaluation
{ "outcome": "pass", "reasonCode": "POSTMAN_TEST", "note": "Test-only evaluation" }
```
`outcome` is `pass`, `fail`, or `discard`. Remove a unit with:

```json
POST /units/{{unitId}}/removal
{ "reasonCode": "POSTMAN_TEST", "note": "Test-only removal" }
```
Use separate units for destructive state-changing cases.

### Requests, offers, patient sample, typing, and crossmatch

```json
POST /patients/lookup
{ "nationalId": "TEST-PATIENT-001" }
```
Patient lookup is scoped to the logged-in institution and is audited. Create a request:

```json
POST /requests
{
  "patient": {
    "nationalId": "TEST-PATIENT-001",
    "fullName": "Postman Patient",
    "address": "Synthetic test address"
  },
  "component": "RBC",
  "abo": "O",
  "rh": "positive",
  "qtyrequestedRequested": 1,
  "priority": "routine",
  "patientHbGdl": 8.5,
  "indication": "Synthetic Postman test"
}
```
`abo` is `A`, `B`, `AB`, or `O`; `rh` is `positive` or `negative`; priority is `routine`, `urgent`, or `emergency`; quantity is 1–20. Save `request.id`.

As the bank manager, use `GET /inbox/requests?limit=50`, then create an offer:

```json
POST /requests/{{requestId}}/offers
{ "decision": "accept" }
```
Add header `Idempotency-Key: postman-offer-{{requestId}}` (use a unique value for each distinct attempt).
Or offer part of the quantity with `{"decision":"partial","qtyrequestedOffered":1}`; decline with `{"decision":"decline","reason":"No compatible stock"}`. Save the offer ID. The doctor approves with `POST /offers/{{offerId}}/approve` (no body); approval needs the verified active policy parameter described above. `GET /offers?limit=100` is the bank-side offer list.

As the bank manager, verify paper authorization and receive a patient sample:

```json
POST /offers/{{offerId}}/paper-verification
{ "note": "Paperwork checked for local test." }
```
```json
POST /offers/{{offerId}}/patient-sample
{ "tubeType": "EDTA", "labelVerified": true }
```
Save the sample ID. `GET /offers/{{offerId}}/patient-identity` is a sensitive audited GET request; do not use real patient data for testing.

As a lab tech, record typing, then use a different lab-tech account to review it:

```json
POST /samples/{{sampleId}}/typing
{ "abo": "O", "rh": "positive" }
```
```json
POST /typing/{{sampleId}}/review
{ "decision": "confirmed", "note": "Second-person typing review." }
```
The reviewer must differ from the typing user. Next call `GET /lab/crossmatches`; its eligible-work items include `reservationItem.id`, the typed `sample.id`, unit details, and any prior crossmatch records. Use those IDs for each reservation:

```json
POST /reservations/{{reservationId}}/crossmatch
{
  "patientSampleId": "{{sampleId}}",
  "method": "gel",
  "result": "compatible"
}
```
`result` is `compatible`, `incompatible`, or `inconclusive`. Save the crossmatch record ID and review it using a different lab-tech user:

```json
POST /crossmatch/{{crossmatchId}}/review
{ "decision": "confirmed", "note": "Second-person crossmatch review." }
```
Use `decision: "rejected"` to reject a record. `GET /lab/crossmatches` lists crossmatch work. `GET /requests?limit=50&status=Open` lists requests; `GET /requests/{{requestId}}` returns one request.

`GET /requests/{{requestId}}/form` returns printable HTML. `POST /requests/{{requestId}}/cancel` has no body: before dispatch it releases active reservations and cancels; after dispatch it may return `CancelRequested` until every dispatched item is received or returned.

### Issue, handover, dispatch, receive, return, recall, and documents

The following calls must occur in order after the offer, paperwork, typing, and compatible crossmatches have been reviewed:

```http
POST {{baseUrl}}/offers/{{offerId}}/issue
```
This creates a transfer and returns its `items` array; save `transfer.id` and each `items[].id` as `transferId` and `transferItemId`. Handover:

```json
POST /offers/{{offerId}}/handover
{ "receiverType": "hospital_staff", "receiverName": "Test Receiver", "idChecked": true }
```
`receiverType` is `courier`, `relative`, or `hospital_staff`; a supplied receiver name is encrypted at rest. Dispatch:

```http
POST {{baseUrl}}/offers/{{offerId}}/dispatch
```
Dispatch requires the handover and moves units into transit. As the receiving doctor, receive each transfer item:

```json
POST /transfer-items/{{transferItemId}}/receive
{ "receivedCondition": "ok" }
```
For a discrepancy, choose `damaged`, `temperature_excursion`, or `packaging_compromised` and provide `discrepancyReason`:

```json
{ "receivedCondition": "temperature_excursion", "discrepancyReason": "Test-only temperature excursion" }
```
To return an item instead:

```json
POST /transfer-items/{{transferItemId}}/return
{ "reasonCode": "POSTMAN_TEST_RETURN", "note": "Test-only return" }
```

Recall an eligible donation's still-released or reserved units:

```http
POST {{baseUrl}}/donations/{{donationId}}/recall
Content-Type: application/json
Idempotency-Key: postman-recall-{{donationId}}
```
```json
{ "reasonCode": "POSTMAN_TEST_RECALL", "note": "Synthetic test recall" }
```
Repeat the same request with the same key to check idempotency; reusing the key with a different body should return `409`. Issued, in-transit, received, or otherwise non-recallable units are listed as skipped rather than silently recalled.

Print a receipt using a transfer UUID (or its offer UUID):

```http
GET {{baseUrl}}/documents/receipt/{{transferId}}
```
Print a unit label using a blood-unit UUID:

```http
GET {{baseUrl}}/documents/label/{{unitId}}
```
Both return `text/html`; use Postman's response preview or save the response as HTML. Each request records a document issuance/hash in audit data. Labels intentionally omit patient identity.

## 5. Expected error checks

| Test | Expected |
|---|---|
| Protected endpoint without login or after logout | `401` (`UNAUTHENTICATED` or `INVALID_SESSION`) |
| Authenticated user with wrong role | `403` |
| Invalid UUID/body/query/date | `400` (`INVALID_INPUT`) |
| Unknown entity | Usually `404` |
| Repeating a non-idempotent workflow transition | Usually `409` state conflict |
| Offer approval without active verified fulfillment deadline policy | `409` policy configuration error |
| Same KB author submits review | `409` self-review conflict |
| Typing/crossmatch reviewed by the same lab user | `409` second-reviewer conflict |
| Dispatch before handover | `409` handover required |
| Recall key reused with different request data | `409` idempotency-key conflict |

Do not treat every `4xx` as a failed implementation: invalid-role, expired-hold, policy, state-transition, license, and inventory precondition errors are expected when the test order or fixture state does not satisfy the workflow.

## 6. Notes

- Use synthetic donors and patients, a disposable database, and unique unit numbers/emails.
- Some operations are intentionally stateful and cannot be replayed against the same record; create fresh fixtures for each negative/positive state-transition test.
- Session identity is determined by the cookie, while role and organization scope come from the logged-in user record.
- Patient identity views and generated forms are audited. Do not share real IDs, cookies, or local encryption keys in the collection or exported environment.
- Keep this guide aligned with the route files under `apps/api/src/modules`; if routes or validation schemas change, update the corresponding examples here.
