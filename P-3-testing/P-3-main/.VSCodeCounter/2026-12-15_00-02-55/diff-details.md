# Diff Details

Date : 2026-12-15 00:02:55

Directory /home/eya/IdeaProjects/P-3/db

Total : 335 files,  4347 codes, -174 comments, -2416 blanks, all 1757 lines

[Summary](results.md) / [Details](details.md) / [Diff Summary](diff.md) / Diff Details

## Files
| filename | language | code | comment | blank | total |
| :--- | :--- | ---: | ---: | ---: | ---: |
| [apps/api/seed-credentials.json](/apps/api/seed-credentials.json) | JSON | -107 | 0 | 0 | -107 |
| [apps/api/src/app.ts](/apps/api/src/app.ts) | TypeScript | -76 | 0 | -7 | -83 |
| [apps/api/src/core/DB\_connection.ts](/apps/api/src/core/DB_connection.ts) | TypeScript | -14 | -1 | -5 | -20 |
| [apps/api/src/core/auth/require-auth.ts](/apps/api/src/core/auth/require-auth.ts) | TypeScript | -36 | 0 | -7 | -43 |
| [apps/api/src/core/auth/require-role.ts](/apps/api/src/core/auth/require-role.ts) | TypeScript | -15 | 0 | -2 | -17 |
| [apps/api/src/core/auth/session-cookie.ts](/apps/api/src/core/auth/session-cookie.ts) | TypeScript | -53 | 0 | -16 | -69 |
| [apps/api/src/core/auth/session-service.ts](/apps/api/src/core/auth/session-service.ts) | TypeScript | -93 | 0 | -18 | -111 |
| [apps/api/src/core/auth/session-token.ts](/apps/api/src/core/auth/session-token.ts) | TypeScript | -13 | 0 | -3 | -16 |
| [apps/api/src/core/db/schema/1-core/audit-events.ts](/apps/api/src/core/db/schema/1-core/audit-events.ts) | TypeScript | -62 | -1 | -18 | -81 |
| [apps/api/src/core/db/schema/1-core/blood-centers.ts](/apps/api/src/core/db/schema/1-core/blood-centers.ts) | TypeScript | -56 | 0 | -13 | -69 |
| [apps/api/src/core/db/schema/1-core/center-licenses.ts](/apps/api/src/core/db/schema/1-core/center-licenses.ts) | TypeScript | -54 | 0 | -12 | -66 |
| [apps/api/src/core/db/schema/1-core/enums.ts](/apps/api/src/core/db/schema/1-core/enums.ts) | TypeScript | -43 | 0 | -8 | -51 |
| [apps/api/src/core/db/schema/1-core/idempotency-keys.ts](/apps/api/src/core/db/schema/1-core/idempotency-keys.ts) | TypeScript | -34 | 0 | -4 | -38 |
| [apps/api/src/core/db/schema/1-core/index.ts](/apps/api/src/core/db/schema/1-core/index.ts) | TypeScript | -8 | 0 | 0 | -8 |
| [apps/api/src/core/db/schema/1-core/institutions.ts](/apps/api/src/core/db/schema/1-core/institutions.ts) | TypeScript | -37 | 0 | -9 | -46 |
| [apps/api/src/core/db/schema/1-core/sessions.ts](/apps/api/src/core/db/schema/1-core/sessions.ts) | TypeScript | -56 | 0 | -13 | -69 |
| [apps/api/src/core/db/schema/1-core/users.ts](/apps/api/src/core/db/schema/1-core/users.ts) | TypeScript | -83 | 0 | -18 | -101 |
| [apps/api/src/core/db/schema/2-policy/enums.ts](/apps/api/src/core/db/schema/2-policy/enums.ts) | TypeScript | -5 | 0 | -5 | -10 |
| [apps/api/src/core/db/schema/2-policy/index.ts](/apps/api/src/core/db/schema/2-policy/index.ts) | TypeScript | -3 | 0 | -3 | -6 |
| [apps/api/src/core/db/schema/2-policy/policy-parameters.ts](/apps/api/src/core/db/schema/2-policy/policy-parameters.ts) | TypeScript | -40 | 0 | -14 | -54 |
| [apps/api/src/core/db/schema/2-policy/policy-versions.ts](/apps/api/src/core/db/schema/2-policy/policy-versions.ts) | TypeScript | -42 | 0 | -16 | -58 |
| [apps/api/src/core/db/schema/3-donors/assessments.ts](/apps/api/src/core/db/schema/3-donors/assessments.ts) | TypeScript | -57 | 0 | -12 | -69 |
| [apps/api/src/core/db/schema/3-donors/consents.ts](/apps/api/src/core/db/schema/3-donors/consents.ts) | TypeScript | -37 | 0 | -8 | -45 |
| [apps/api/src/core/db/schema/3-donors/donations.ts](/apps/api/src/core/db/schema/3-donors/donations.ts) | TypeScript | -40 | 0 | -8 | -48 |
| [apps/api/src/core/db/schema/3-donors/donor-registry.ts](/apps/api/src/core/db/schema/3-donors/donor-registry.ts) | TypeScript | -42 | 0 | -10 | -52 |
| [apps/api/src/core/db/schema/3-donors/donors.ts](/apps/api/src/core/db/schema/3-donors/donors.ts) | TypeScript | -33 | 0 | -7 | -40 |
| [apps/api/src/core/db/schema/3-donors/enums.ts](/apps/api/src/core/db/schema/3-donors/enums.ts) | TypeScript | -28 | 0 | -5 | -33 |
| [apps/api/src/core/db/schema/3-donors/index.ts](/apps/api/src/core/db/schema/3-donors/index.ts) | TypeScript | -7 | 0 | 0 | -7 |
| [apps/api/src/core/db/schema/3-donors/visits.ts](/apps/api/src/core/db/schema/3-donors/visits.ts) | TypeScript | -36 | 0 | -7 | -43 |
| [apps/api/src/core/db/schema/4-units/blood-units.ts](/apps/api/src/core/db/schema/4-units/blood-units.ts) | TypeScript | -57 | 0 | -13 | -70 |
| [apps/api/src/core/db/schema/4-units/enums.ts](/apps/api/src/core/db/schema/4-units/enums.ts) | TypeScript | -29 | 0 | -4 | -33 |
| [apps/api/src/core/db/schema/4-units/index.ts](/apps/api/src/core/db/schema/4-units/index.ts) | TypeScript | -5 | 0 | -1 | -6 |
| [apps/api/src/core/db/schema/4-units/unit-evaluations.ts](/apps/api/src/core/db/schema/4-units/unit-evaluations.ts) | TypeScript | -33 | 0 | -3 | -36 |
| [apps/api/src/core/db/schema/4-units/unit-events.ts](/apps/api/src/core/db/schema/4-units/unit-events.ts) | TypeScript | -47 | 0 | -9 | -56 |
| [apps/api/src/core/db/schema/4-units/unit-status-transitions.ts](/apps/api/src/core/db/schema/4-units/unit-status-transitions.ts) | TypeScript | -22 | 0 | -3 | -25 |
| [apps/api/src/core/db/schema/5-testing/enums.ts](/apps/api/src/core/db/schema/5-testing/enums.ts) | TypeScript | -14 | 0 | -1 | -15 |
| [apps/api/src/core/db/schema/5-testing/index.ts](/apps/api/src/core/db/schema/5-testing/index.ts) | TypeScript | -8 | 0 | -2 | -10 |
| [apps/api/src/core/db/schema/5-testing/lab\_result\_reviews.ts](/apps/api/src/core/db/schema/5-testing/lab_result_reviews.ts) | TypeScript | -34 | 0 | -3 | -37 |
| [apps/api/src/core/db/schema/5-testing/lab\_results.ts](/apps/api/src/core/db/schema/5-testing/lab_results.ts) | TypeScript | -43 | 0 | -5 | -48 |
| [apps/api/src/core/db/schema/5-testing/lab\_samples.ts](/apps/api/src/core/db/schema/5-testing/lab_samples.ts) | TypeScript | -28 | 0 | -5 | -33 |
| [apps/api/src/core/db/schema/5-testing/lab\_test\_orders.ts](/apps/api/src/core/db/schema/5-testing/lab_test_orders.ts) | TypeScript | -18 | -1 | -5 | -24 |
| [apps/api/src/core/db/schema/5-testing/release\_decisions.ts](/apps/api/src/core/db/schema/5-testing/release_decisions.ts) | TypeScript | -30 | 0 | -3 | -33 |
| [apps/api/src/core/db/schema/5-testing/result\_approvals.ts](/apps/api/src/core/db/schema/5-testing/result_approvals.ts) | TypeScript | -26 | 0 | -3 | -29 |
| [apps/api/src/core/db/schema/6-reservations and storage/index.ts](/apps/api/src/core/db/schema/6-reservations%20and%20storage/index.ts) | TypeScript | -2 | 0 | 0 | -2 |
| [apps/api/src/core/db/schema/6-reservations and storage/reservation\_items.ts](/apps/api/src/core/db/schema/6-reservations%20and%20storage/reservation_items.ts) | TypeScript | -35 | 0 | -6 | -41 |
| [apps/api/src/core/db/schema/6-reservations and storage/storage\_temperature\_logs.ts](/apps/api/src/core/db/schema/6-reservations%20and%20storage/storage_temperature_logs.ts) | TypeScript | -42 | 0 | -7 | -49 |
| [apps/api/src/core/db/schema/7-requests/blood\_requests.ts](/apps/api/src/core/db/schema/7-requests/blood_requests.ts) | TypeScript | -72 | 0 | -14 | -86 |
| [apps/api/src/core/db/schema/7-requests/index.ts](/apps/api/src/core/db/schema/7-requests/index.ts) | TypeScript | -4 | 0 | 0 | -4 |
| [apps/api/src/core/db/schema/7-requests/offers.ts](/apps/api/src/core/db/schema/7-requests/offers.ts) | TypeScript | -49 | 0 | -6 | -55 |
| [apps/api/src/core/db/schema/7-requests/patients.ts](/apps/api/src/core/db/schema/7-requests/patients.ts) | TypeScript | -32 | 0 | -5 | -37 |
| [apps/api/src/core/db/schema/7-requests/request\_targets.ts](/apps/api/src/core/db/schema/7-requests/request_targets.ts) | TypeScript | -35 | 0 | -5 | -40 |
| [apps/api/src/core/db/schema/8-content/enums.ts](/apps/api/src/core/db/schema/8-content/enums.ts) | TypeScript | -7 | 0 | -2 | -9 |
| [apps/api/src/core/db/schema/8-content/index.ts](/apps/api/src/core/db/schema/8-content/index.ts) | TypeScript | -2 | 0 | -1 | -3 |
| [apps/api/src/core/db/schema/8-content/kb-articles.ts](/apps/api/src/core/db/schema/8-content/kb-articles.ts) | TypeScript | -63 | 0 | -3 | -66 |
| [apps/api/src/core/db/schema/8-fulfillment/crossmatch-records.ts](/apps/api/src/core/db/schema/8-fulfillment/crossmatch-records.ts) | TypeScript | -51 | 0 | -2 | -53 |
| [apps/api/src/core/db/schema/8-fulfillment/form-issuances.ts](/apps/api/src/core/db/schema/8-fulfillment/form-issuances.ts) | TypeScript | -34 | 0 | -2 | -36 |
| [apps/api/src/core/db/schema/8-fulfillment/handovers.ts](/apps/api/src/core/db/schema/8-fulfillment/handovers.ts) | TypeScript | -27 | 0 | -2 | -29 |
| [apps/api/src/core/db/schema/8-fulfillment/index.ts](/apps/api/src/core/db/schema/8-fulfillment/index.ts) | TypeScript | -6 | 0 | -1 | -7 |
| [apps/api/src/core/db/schema/8-fulfillment/patient-samples.ts](/apps/api/src/core/db/schema/8-fulfillment/patient-samples.ts) | TypeScript | -47 | 0 | -2 | -49 |
| [apps/api/src/core/db/schema/8-fulfillment/transfer-items.ts](/apps/api/src/core/db/schema/8-fulfillment/transfer-items.ts) | TypeScript | -32 | 0 | -2 | -34 |
| [apps/api/src/core/db/schema/8-fulfillment/transfers.ts](/apps/api/src/core/db/schema/8-fulfillment/transfers.ts) | TypeScript | -37 | 0 | -2 | -39 |
| [apps/api/src/core/db/schema/index.ts](/apps/api/src/core/db/schema/index.ts) | TypeScript | -9 | 0 | 0 | -9 |
| [apps/api/src/core/security/donor-data.ts](/apps/api/src/core/security/donor-data.ts) | TypeScript | -88 | 0 | -13 | -101 |
| [apps/api/src/core/security/patient-data.ts](/apps/api/src/core/security/patient-data.ts) | TypeScript | -139 | 0 | -23 | -162 |
| [apps/api/src/modules/audit/controller.ts](/apps/api/src/modules/audit/controller.ts) | TypeScript | -33 | 0 | -3 | -36 |
| [apps/api/src/modules/audit/repo.ts](/apps/api/src/modules/audit/repo.ts) | TypeScript | -71 | 0 | -10 | -81 |
| [apps/api/src/modules/audit/routes.ts](/apps/api/src/modules/audit/routes.ts) | TypeScript | -12 | 0 | -4 | -16 |
| [apps/api/src/modules/audit/schema.ts](/apps/api/src/modules/audit/schema.ts) | TypeScript | -22 | 0 | -3 | -25 |
| [apps/api/src/modules/audit/service.ts](/apps/api/src/modules/audit/service.ts) | TypeScript | -6 | 0 | -3 | -9 |
| [apps/api/src/modules/donors/controller.ts](/apps/api/src/modules/donors/controller.ts) | TypeScript | -231 | 0 | -13 | -244 |
| [apps/api/src/modules/donors/errors.ts](/apps/api/src/modules/donors/errors.ts) | TypeScript | -43 | 0 | -4 | -47 |
| [apps/api/src/modules/donors/repo.ts](/apps/api/src/modules/donors/repo.ts) | TypeScript | -872 | 0 | -61 | -933 |
| [apps/api/src/modules/donors/routes.ts](/apps/api/src/modules/donors/routes.ts) | TypeScript | -42 | 0 | -6 | -48 |
| [apps/api/src/modules/donors/schema.ts](/apps/api/src/modules/donors/schema.ts) | TypeScript | -58 | 0 | -11 | -69 |
| [apps/api/src/modules/donors/service.ts](/apps/api/src/modules/donors/service.ts) | TypeScript | -151 | 0 | -13 | -164 |
| [apps/api/src/modules/fulfillment/controller.ts](/apps/api/src/modules/fulfillment/controller.ts) | TypeScript | -205 | 0 | -16 | -221 |
| [apps/api/src/modules/fulfillment/errors.ts](/apps/api/src/modules/fulfillment/errors.ts) | TypeScript | -26 | 0 | -4 | -30 |
| [apps/api/src/modules/fulfillment/repo.ts](/apps/api/src/modules/fulfillment/repo.ts) | TypeScript | -1,042 | 0 | -45 | -1,087 |
| [apps/api/src/modules/fulfillment/routes.ts](/apps/api/src/modules/fulfillment/routes.ts) | TypeScript | -56 | 0 | -4 | -60 |
| [apps/api/src/modules/fulfillment/schema.ts](/apps/api/src/modules/fulfillment/schema.ts) | TypeScript | -46 | 0 | -10 | -56 |
| [apps/api/src/modules/fulfillment/service.ts](/apps/api/src/modules/fulfillment/service.ts) | TypeScript | -86 | 0 | -12 | -98 |
| [apps/api/src/modules/identity/controller.ts](/apps/api/src/modules/identity/controller.ts) | TypeScript | -396 | -3 | -58 | -457 |
| [apps/api/src/modules/identity/errors.ts](/apps/api/src/modules/identity/errors.ts) | TypeScript | -43 | -1 | -9 | -53 |
| [apps/api/src/modules/identity/repo.ts](/apps/api/src/modules/identity/repo.ts) | TypeScript | -467 | -8 | -58 | -533 |
| [apps/api/src/modules/identity/routes.ts](/apps/api/src/modules/identity/routes.ts) | TypeScript | -49 | 0 | -6 | -55 |
| [apps/api/src/modules/identity/schema.ts](/apps/api/src/modules/identity/schema.ts) | TypeScript | -70 | 0 | -7 | -77 |
| [apps/api/src/modules/identity/service.ts](/apps/api/src/modules/identity/service.ts) | TypeScript | -229 | -10 | -32 | -271 |
| [apps/api/src/modules/inventory/controller.ts](/apps/api/src/modules/inventory/controller.ts) | TypeScript | -173 | 0 | -12 | -185 |
| [apps/api/src/modules/inventory/errors.ts](/apps/api/src/modules/inventory/errors.ts) | TypeScript | -18 | 0 | -4 | -22 |
| [apps/api/src/modules/inventory/repo.ts](/apps/api/src/modules/inventory/repo.ts) | TypeScript | -477 | 0 | -27 | -504 |
| [apps/api/src/modules/inventory/routes.ts](/apps/api/src/modules/inventory/routes.ts) | TypeScript | -34 | 0 | -4 | -38 |
| [apps/api/src/modules/inventory/schema.ts](/apps/api/src/modules/inventory/schema.ts) | TypeScript | -38 | 0 | -9 | -47 |
| [apps/api/src/modules/inventory/service.ts](/apps/api/src/modules/inventory/service.ts) | TypeScript | -60 | 0 | -10 | -70 |
| [apps/api/src/modules/kb/controller.ts](/apps/api/src/modules/kb/controller.ts) | TypeScript | -144 | 0 | -13 | -157 |
| [apps/api/src/modules/kb/errors.ts](/apps/api/src/modules/kb/errors.ts) | TypeScript | -21 | 0 | -4 | -25 |
| [apps/api/src/modules/kb/repo.ts](/apps/api/src/modules/kb/repo.ts) | TypeScript | -175 | 0 | -22 | -197 |
| [apps/api/src/modules/kb/routes.ts](/apps/api/src/modules/kb/routes.ts) | TypeScript | -34 | 0 | -4 | -38 |
| [apps/api/src/modules/kb/schema.ts](/apps/api/src/modules/kb/schema.ts) | TypeScript | -47 | 0 | -6 | -53 |
| [apps/api/src/modules/kb/service.ts](/apps/api/src/modules/kb/service.ts) | TypeScript | -49 | 0 | -8 | -57 |
| [apps/api/src/modules/lab/controller.ts](/apps/api/src/modules/lab/controller.ts) | TypeScript | -153 | 0 | -10 | -163 |
| [apps/api/src/modules/lab/errors.ts](/apps/api/src/modules/lab/errors.ts) | TypeScript | -27 | 0 | -4 | -31 |
| [apps/api/src/modules/lab/repo.ts](/apps/api/src/modules/lab/repo.ts) | TypeScript | -605 | -1 | -37 | -643 |
| [apps/api/src/modules/lab/routes.ts](/apps/api/src/modules/lab/routes.ts) | TypeScript | -42 | 0 | -5 | -47 |
| [apps/api/src/modules/lab/schema.ts](/apps/api/src/modules/lab/schema.ts) | TypeScript | -29 | 0 | -6 | -35 |
| [apps/api/src/modules/lab/service.ts](/apps/api/src/modules/lab/service.ts) | TypeScript | -131 | 0 | -9 | -140 |
| [apps/api/src/modules/policy/controller.ts](/apps/api/src/modules/policy/controller.ts) | TypeScript | -139 | 0 | -13 | -152 |
| [apps/api/src/modules/policy/errors.ts](/apps/api/src/modules/policy/errors.ts) | TypeScript | -33 | 0 | -4 | -37 |
| [apps/api/src/modules/policy/repo.ts](/apps/api/src/modules/policy/repo.ts) | TypeScript | -534 | 0 | -59 | -593 |
| [apps/api/src/modules/policy/routes.ts](/apps/api/src/modules/policy/routes.ts) | TypeScript | -35 | 0 | -4 | -39 |
| [apps/api/src/modules/policy/schema.ts](/apps/api/src/modules/policy/schema.ts) | TypeScript | -23 | 0 | -5 | -28 |
| [apps/api/src/modules/policy/service.ts](/apps/api/src/modules/policy/service.ts) | TypeScript | -35 | 0 | -7 | -42 |
| [apps/api/src/modules/public/controller.ts](/apps/api/src/modules/public/controller.ts) | TypeScript | -16 | 0 | -3 | -19 |
| [apps/api/src/modules/public/repo.ts](/apps/api/src/modules/public/repo.ts) | TypeScript | -110 | 0 | -6 | -116 |
| [apps/api/src/modules/public/routes.ts](/apps/api/src/modules/public/routes.ts) | TypeScript | -5 | 0 | -4 | -9 |
| [apps/api/src/modules/public/schema.ts](/apps/api/src/modules/public/schema.ts) | TypeScript | -6 | 0 | -3 | -9 |
| [apps/api/src/modules/public/service.ts](/apps/api/src/modules/public/service.ts) | TypeScript | -5 | 0 | -2 | -7 |
| [apps/api/src/modules/requests/controller.ts](/apps/api/src/modules/requests/controller.ts) | TypeScript | -275 | 0 | -29 | -304 |
| [apps/api/src/modules/requests/errors.ts](/apps/api/src/modules/requests/errors.ts) | TypeScript | -43 | 0 | -7 | -50 |
| [apps/api/src/modules/requests/repo.ts](/apps/api/src/modules/requests/repo.ts) | TypeScript | -862 | 0 | -68 | -930 |
| [apps/api/src/modules/requests/routes.ts](/apps/api/src/modules/requests/routes.ts) | TypeScript | -36 | -2 | -6 | -44 |
| [apps/api/src/modules/requests/schema.ts](/apps/api/src/modules/requests/schema.ts) | TypeScript | -56 | 0 | -9 | -65 |
| [apps/api/src/modules/requests/service.ts](/apps/api/src/modules/requests/service.ts) | TypeScript | -127 | 0 | -13 | -140 |
| [apps/api/src/modules/transfers/controller.ts](/apps/api/src/modules/transfers/controller.ts) | TypeScript | -188 | 0 | -12 | -200 |
| [apps/api/src/modules/transfers/errors.ts](/apps/api/src/modules/transfers/errors.ts) | TypeScript | -27 | 0 | -4 | -31 |
| [apps/api/src/modules/transfers/repo.ts](/apps/api/src/modules/transfers/repo.ts) | TypeScript | -1,002 | 0 | -46 | -1,048 |
| [apps/api/src/modules/transfers/routes.ts](/apps/api/src/modules/transfers/routes.ts) | TypeScript | -37 | 0 | -4 | -41 |
| [apps/api/src/modules/transfers/schema.ts](/apps/api/src/modules/transfers/schema.ts) | TypeScript | -54 | 0 | -9 | -63 |
| [apps/api/src/modules/transfers/service.ts](/apps/api/src/modules/transfers/service.ts) | TypeScript | -74 | 0 | -9 | -83 |
| [apps/api/src/scripts/seed-admin.ts](/apps/api/src/scripts/seed-admin.ts) | TypeScript | -23 | 0 | -5 | -28 |
| [apps/api/src/scripts/seed-credentials.json](/apps/api/src/scripts/seed-credentials.json) | JSON | -107 | 0 | 0 | -107 |
| [apps/api/src/scripts/seed.ts](/apps/api/src/scripts/seed.ts) | TypeScript | -411 | -11 | -32 | -454 |
| [apps/api/src/server.ts](/apps/api/src/server.ts) | TypeScript | -9 | 0 | -3 | -12 |
| [apps/api/src/types/express.d.ts](/apps/api/src/types/express.d.ts) | TypeScript | -10 | -1 | -3 | -14 |
| [apps/chatbot/app/\_\_init\_\_.py](/apps/chatbot/app/__init__.py) | Python | 0 | 0 | -1 | -1 |
| [apps/chatbot/app/cards.py](/apps/chatbot/app/cards.py) | Python | -38 | 0 | -8 | -46 |
| [apps/chatbot/app/data.py](/apps/chatbot/app/data.py) | Python | -8 | 0 | -1 | -9 |
| [apps/chatbot/app/kb/\_\_init\_\_.py](/apps/chatbot/app/kb/__init__.py) | Python | 0 | 0 | -1 | -1 |
| [apps/chatbot/app/kb/index.py](/apps/chatbot/app/kb/index.py) | Python | -90 | 0 | -17 | -107 |
| [apps/chatbot/app/kb/loader.py](/apps/chatbot/app/kb/loader.py) | Python | -44 | 0 | -7 | -51 |
| [apps/chatbot/app/main.py](/apps/chatbot/app/main.py) | Python | -16 | 0 | -1 | -17 |
| [apps/chatbot/app/pipeline/\_\_init\_\_.py](/apps/chatbot/app/pipeline/__init__.py) | Python | 0 | 0 | -1 | -1 |
| [apps/chatbot/app/pipeline/engine.py](/apps/chatbot/app/pipeline/engine.py) | Python | -171 | 0 | -19 | -190 |
| [apps/chatbot/app/pipeline/guards.py](/apps/chatbot/app/pipeline/guards.py) | Python | -38 | 0 | -7 | -45 |
| [apps/chatbot/app/pipeline/intent.py](/apps/chatbot/app/pipeline/intent.py) | Python | -56 | 0 | -7 | -63 |
| [apps/chatbot/app/pipeline/normalize.py](/apps/chatbot/app/pipeline/normalize.py) | Python | -8 | 0 | -2 | -10 |
| [apps/chatbot/app/pipeline/slots.py](/apps/chatbot/app/pipeline/slots.py) | Python | -288 | 0 | -28 | -316 |
| [apps/chatbot/app/pipeline/templates.py](/apps/chatbot/app/pipeline/templates.py) | Python | -51 | 0 | -10 | -61 |
| [apps/chatbot/app/pipeline/validators.py](/apps/chatbot/app/pipeline/validators.py) | Python | -45 | 0 | -8 | -53 |
| [apps/chatbot/app/routers/\_\_init\_\_.py](/apps/chatbot/app/routers/__init__.py) | Python | 0 | 0 | -1 | -1 |
| [apps/chatbot/app/routers/ask.py](/apps/chatbot/app/routers/ask.py) | Python | -71 | 0 | -22 | -93 |
| [apps/chatbot/app/session.py](/apps/chatbot/app/session.py) | Python | -56 | 0 | -10 | -66 |
| [apps/chatbot/app/settings.py](/apps/chatbot/app/settings.py) | Python | -27 | 0 | -7 | -34 |
| [apps/chatbot/app/tools/\_\_init\_\_.py](/apps/chatbot/app/tools/__init__.py) | Python | 0 | 0 | -1 | -1 |
| [apps/chatbot/app/tools/actions.py](/apps/chatbot/app/tools/actions.py) | Python | -17 | 0 | -3 | -20 |
| [apps/chatbot/app/tools/faq.py](/apps/chatbot/app/tools/faq.py) | Python | -25 | 0 | -3 | -28 |
| [apps/chatbot/data/faq.json](/apps/chatbot/data/faq.json) | JSON | -248 | 0 | -1 | -249 |
| [apps/chatbot/data/messages.json](/apps/chatbot/data/messages.json) | JSON | -139 | 0 | 0 | -139 |
| [apps/chatbot/data/options.json](/apps/chatbot/data/options.json) | JSON | -37 | 0 | 0 | -37 |
| [apps/chatbot/data/request\_flow.json](/apps/chatbot/data/request_flow.json) | JSON | -75 | 0 | 0 | -75 |
| [apps/chatbot/data/synonyms.json](/apps/chatbot/data/synonyms.json) | JSON | -154 | 0 | 0 | -154 |
| [apps/chatbot/requirements.txt](/apps/chatbot/requirements.txt) | pip requirements | -6 | 0 | -1 | -7 |
| [apps/web/index.html](/apps/web/index.html) | HTML | -23 | 0 | -5 | -28 |
| [apps/web/messages/ar/assistant.json](/apps/web/messages/ar/assistant.json) | JSON | -85 | 0 | 0 | -85 |
| [apps/web/messages/ar/awareness.json](/apps/web/messages/ar/awareness.json) | JSON | -9 | 0 | 0 | -9 |
| [apps/web/messages/ar/footer.json](/apps/web/messages/ar/footer.json) | JSON | -28 | 0 | 0 | -28 |
| [apps/web/messages/ar/header.json](/apps/web/messages/ar/header.json) | JSON | -10 | 0 | 0 | -10 |
| [apps/web/messages/ar/hero.json](/apps/web/messages/ar/hero.json) | JSON | -24 | 0 | 0 | -24 |
| [apps/web/messages/ar/index.ts](/apps/web/messages/ar/index.ts) | TypeScript | -17 | 0 | -3 | -20 |
| [apps/web/messages/ar/locator.json](/apps/web/messages/ar/locator.json) | JSON | -47 | 0 | 0 | -47 |
| [apps/web/messages/ar/mockData.json](/apps/web/messages/ar/mockData.json) | JSON | -78 | 0 | 0 | -78 |
| [apps/web/messages/en/admin.json](/apps/web/messages/en/admin.json) | JSON | -372 | 0 | 0 | -372 |
| [apps/web/messages/en/bank.json](/apps/web/messages/en/bank.json) | JSON | -326 | 0 | 0 | -326 |
| [apps/web/messages/en/components.json](/apps/web/messages/en/components.json) | JSON | -42 | 0 | 0 | -42 |
| [apps/web/messages/en/doctor.json](/apps/web/messages/en/doctor.json) | JSON | -240 | 0 | 0 | -240 |
| [apps/web/messages/en/errorBoundary.json](/apps/web/messages/en/errorBoundary.json) | JSON | -10 | 0 | 0 | -10 |
| [apps/web/messages/en/forbidden.json](/apps/web/messages/en/forbidden.json) | JSON | -9 | 0 | 0 | -9 |
| [apps/web/messages/en/home/awareness.json](/apps/web/messages/en/home/awareness.json) | JSON | 0 | 0 | -1 | -1 |
| [apps/web/messages/en/home/footer.json](/apps/web/messages/en/home/footer.json) | JSON | 0 | 0 | -1 | -1 |
| [apps/web/messages/en/home/header.json](/apps/web/messages/en/home/header.json) | JSON | 0 | 0 | -1 | -1 |
| [apps/web/messages/en/home/hero.json](/apps/web/messages/en/home/hero.json) | JSON | 0 | 0 | -1 | -1 |
| [apps/web/messages/en/home/locator.json](/apps/web/messages/en/home/locator.json) | JSON | 0 | 0 | -1 | -1 |
| [apps/web/messages/en/index.ts](/apps/web/messages/en/index.ts) | TypeScript | -37 | 0 | -2 | -39 |
| [apps/web/messages/en/lab.json](/apps/web/messages/en/lab.json) | JSON | -141 | 0 | 0 | -141 |
| [apps/web/messages/en/login.json](/apps/web/messages/en/login.json) | JSON | -29 | 0 | 0 | -29 |
| [apps/web/messages/en/notFound.json](/apps/web/messages/en/notFound.json) | JSON | -9 | 0 | 0 | -9 |
| [apps/web/messages/en/nurse.json](/apps/web/messages/en/nurse.json) | JSON | -86 | 0 | 0 | -86 |
| [apps/web/messages/en/physician.json](/apps/web/messages/en/physician.json) | JSON | -118 | 0 | 0 | -118 |
| [apps/web/messages/en/shared.json](/apps/web/messages/en/shared.json) | JSON | -9 | 0 | 0 | -9 |
| [apps/web/package.json](/apps/web/package.json) | JSON | -41 | 0 | -1 | -42 |
| [apps/web/public/blood.svg](/apps/web/public/blood.svg) | XML | -5 | 0 | 0 | -5 |
| [apps/web/public/chatbot.svg](/apps/web/public/chatbot.svg) | XML | -331 | 0 | -1 | -332 |
| [apps/web/public/egypt.svg](/apps/web/public/egypt.svg) | XML | -118 | -1 | -21 | -140 |
| [apps/web/public/logo.svg](/apps/web/public/logo.svg) | XML | -1 | 0 | -1 | -2 |
| [apps/web/public/medical-caduceus-svgrepo-com.svg](/apps/web/public/medical-caduceus-svgrepo-com.svg) | XML | -2 | 0 | 0 | -2 |
| [apps/web/public/minstry.svg](/apps/web/public/minstry.svg) | XML | -180 | -1 | -16 | -197 |
| [apps/web/src/App.tsx](/apps/web/src/App.tsx) | TypeScript JSX | -30 | 0 | -3 | -33 |
| [apps/web/src/features/auth.tsx](/apps/web/src/features/auth.tsx) | TypeScript JSX | -131 | -1 | -20 | -152 |
| [apps/web/src/features/mockuser.ts](/apps/web/src/features/mockuser.ts) | TypeScript | -95 | 0 | -4 | -99 |
| [apps/web/src/general/assistant/ActionCard.tsx](/apps/web/src/general/assistant/ActionCard.tsx) | TypeScript JSX | -65 | -3 | -5 | -73 |
| [apps/web/src/general/assistant/AssistantPanel.tsx](/apps/web/src/general/assistant/AssistantPanel.tsx) | TypeScript JSX | -316 | -9 | -31 | -356 |
| [apps/web/src/general/assistant/prefill.ts](/apps/web/src/general/assistant/prefill.ts) | TypeScript | -20 | -1 | -6 | -27 |
| [apps/web/src/general/assistant/queryRunner.ts](/apps/web/src/general/assistant/queryRunner.ts) | TypeScript | -119 | -6 | -10 | -135 |
| [apps/web/src/general/components/BloodDropAnimation.tsx](/apps/web/src/general/components/BloodDropAnimation.tsx) | TypeScript JSX | -265 | -10 | -31 | -306 |
| [apps/web/src/general/components/DemoBanner.tsx](/apps/web/src/general/components/DemoBanner.tsx) | TypeScript JSX | 0 | 0 | -1 | -1 |
| [apps/web/src/general/components/ErrorBoundary.tsx](/apps/web/src/general/components/ErrorBoundary.tsx) | TypeScript JSX | -46 | -1 | -7 | -54 |
| [apps/web/src/general/components/ErrorPage.tsx](/apps/web/src/general/components/ErrorPage.tsx) | TypeScript JSX | -59 | -1 | -4 | -64 |
| [apps/web/src/general/components/Footer.tsx](/apps/web/src/general/components/Footer.tsx) | TypeScript JSX | -26 | 0 | -2 | -28 |
| [apps/web/src/general/components/Header.tsx](/apps/web/src/general/components/Header.tsx) | TypeScript JSX | -99 | -3 | -9 | -111 |
| [apps/web/src/general/components/PrintSheet.tsx](/apps/web/src/general/components/PrintSheet.tsx) | TypeScript JSX | -34 | 0 | -1 | -35 |
| [apps/web/src/general/components/ProfileMenu.tsx](/apps/web/src/general/components/ProfileMenu.tsx) | TypeScript JSX | -91 | -1 | -8 | -100 |
| [apps/web/src/general/components/Reveal.tsx](/apps/web/src/general/components/Reveal.tsx) | TypeScript JSX | -46 | -2 | -5 | -53 |
| [apps/web/src/general/components/StaffHeader.tsx](/apps/web/src/general/components/StaffHeader.tsx) | TypeScript JSX | 0 | 0 | -1 | -1 |
| [apps/web/src/general/components/UsersManager.tsx](/apps/web/src/general/components/UsersManager.tsx) | TypeScript JSX | -268 | 0 | -15 | -283 |
| [apps/web/src/general/components/clinical.tsx](/apps/web/src/general/components/clinical.tsx) | TypeScript JSX | -87 | 0 | -10 | -97 |
| [apps/web/src/general/components/form.tsx](/apps/web/src/general/components/form.tsx) | TypeScript JSX | -57 | 0 | -7 | -64 |
| [apps/web/src/general/components/layout.tsx](/apps/web/src/general/components/layout.tsx) | TypeScript JSX | 0 | 0 | -1 | -1 |
| [apps/web/src/general/components/states.tsx](/apps/web/src/general/components/states.tsx) | TypeScript JSX | -58 | 0 | -5 | -63 |
| [apps/web/src/general/components/surface.tsx](/apps/web/src/general/components/surface.tsx) | TypeScript JSX | -255 | -1 | -20 | -276 |
| [apps/web/src/general/components/ui.tsx](/apps/web/src/general/components/ui.tsx) | TypeScript JSX | -19 | 0 | 0 | -19 |
| [apps/web/src/general/components/widgets.tsx](/apps/web/src/general/components/widgets.tsx) | TypeScript JSX | -62 | 0 | -5 | -67 |
| [apps/web/src/general/constants/blood.ts](/apps/web/src/general/constants/blood.ts) | TypeScript | -13 | 0 | -3 | -16 |
| [apps/web/src/general/constants/roles.ts](/apps/web/src/general/constants/roles.ts) | TypeScript | -13 | -2 | -1 | -16 |
| [apps/web/src/general/hooks/useAuth.ts](/apps/web/src/general/hooks/useAuth.ts) | TypeScript | -9 | 0 | -1 | -10 |
| [apps/web/src/general/hooks/useIdempotentMutation.ts](/apps/web/src/general/hooks/useIdempotentMutation.ts) | TypeScript | -16 | -1 | -2 | -19 |
| [apps/web/src/general/hooks/useRole.ts](/apps/web/src/general/hooks/useRole.ts) | TypeScript | -24 | 0 | -4 | -28 |
| [apps/web/src/general/routes/AppRoutes.tsx](/apps/web/src/general/routes/AppRoutes.tsx) | TypeScript JSX | -103 | -16 | -21 | -140 |
| [apps/web/src/general/routes/ProtectedRoute.tsx](/apps/web/src/general/routes/ProtectedRoute.tsx) | TypeScript JSX | -24 | 0 | -6 | -30 |
| [apps/web/src/general/utils/formatters.ts](/apps/web/src/general/utils/formatters.ts) | TypeScript | -5 | 0 | 0 | -5 |
| [apps/web/src/index.css](/apps/web/src/index.css) | PostCSS | -18 | 0 | -5 | -23 |
| [apps/web/src/lib/api/admin.ts](/apps/web/src/lib/api/admin.ts) | TypeScript | -15 | -1 | -2 | -18 |
| [apps/web/src/lib/api/assistant.ts](/apps/web/src/lib/api/assistant.ts) | TypeScript | -40 | -6 | -4 | -50 |
| [apps/web/src/lib/api/bank.ts](/apps/web/src/lib/api/bank.ts) | TypeScript | -8 | -1 | -1 | -10 |
| [apps/web/src/lib/api/client.ts](/apps/web/src/lib/api/client.ts) | TypeScript | -347 | 0 | -49 | -396 |
| [apps/web/src/lib/api/content.ts](/apps/web/src/lib/api/content.ts) | TypeScript | -23 | 0 | -5 | -28 |
| [apps/web/src/lib/api/donors.ts](/apps/web/src/lib/api/donors.ts) | TypeScript | -22 | -1 | -9 | -32 |
| [apps/web/src/lib/api/identity.ts](/apps/web/src/lib/api/identity.ts) | TypeScript | -56 | 0 | -12 | -68 |
| [apps/web/src/lib/api/index.ts](/apps/web/src/lib/api/index.ts) | TypeScript | -29 | 0 | -2 | -31 |
| [apps/web/src/lib/api/inventory.ts](/apps/web/src/lib/api/inventory.ts) | TypeScript | -37 | -1 | -12 | -50 |
| [apps/web/src/lib/api/lab.ts](/apps/web/src/lib/api/lab.ts) | TypeScript | -7 | -1 | -1 | -9 |
| [apps/web/src/lib/api/policy.ts](/apps/web/src/lib/api/policy.ts) | TypeScript | -23 | 0 | -5 | -28 |
| [apps/web/src/lib/api/redact.ts](/apps/web/src/lib/api/redact.ts) | TypeScript | -15 | 0 | -2 | -17 |
| [apps/web/src/lib/api/requests.ts](/apps/web/src/lib/api/requests.ts) | TypeScript | -45 | 0 | -17 | -62 |
| [apps/web/src/lib/api/transfers.ts](/apps/web/src/lib/api/transfers.ts) | TypeScript | -20 | 0 | -7 | -27 |
| [apps/web/src/lib/api/types.ts](/apps/web/src/lib/api/types.ts) | TypeScript | -329 | -2 | -43 | -374 |
| [apps/web/src/lib/apiErrors.ts](/apps/web/src/lib/apiErrors.ts) | TypeScript | -8 | 0 | -2 | -10 |
| [apps/web/src/main.tsx](/apps/web/src/main.tsx) | TypeScript JSX | -11 | -1 | -2 | -14 |
| [apps/web/src/roles/blood-bank/BankFulfilment.tsx](/apps/web/src/roles/blood-bank/BankFulfilment.tsx) | TypeScript JSX | -307 | -10 | -20 | -337 |
| [apps/web/src/roles/blood-bank/BankInbox.tsx](/apps/web/src/roles/blood-bank/BankInbox.tsx) | TypeScript JSX | -234 | -3 | -15 | -252 |
| [apps/web/src/roles/blood-bank/BankInventory.tsx](/apps/web/src/roles/blood-bank/BankInventory.tsx) | TypeScript JSX | -302 | -6 | -21 | -329 |
| [apps/web/src/roles/blood-bank/BankOffers.tsx](/apps/web/src/roles/blood-bank/BankOffers.tsx) | TypeScript JSX | -80 | 0 | -4 | -84 |
| [apps/web/src/roles/blood-bank/BankPrint.tsx](/apps/web/src/roles/blood-bank/BankPrint.tsx) | TypeScript JSX | -35 | 0 | -3 | -38 |
| [apps/web/src/roles/blood-bank/hooks.ts](/apps/web/src/roles/blood-bank/hooks.ts) | TypeScript | -42 | -1 | -7 | -50 |
| [apps/web/src/roles/blood-bank/shared.tsx](/apps/web/src/roles/blood-bank/shared.tsx) | TypeScript JSX | -194 | -5 | -23 | -222 |
| [apps/web/src/roles/doctor/components/BloodDetails\_newRequest.tsx](/apps/web/src/roles/doctor/components/BloodDetails_newRequest.tsx) | TypeScript JSX | -72 | 0 | -5 | -77 |
| [apps/web/src/roles/doctor/components/ExtraDetails\_newRequest.tsx](/apps/web/src/roles/doctor/components/ExtraDetails_newRequest.tsx) | TypeScript JSX | -31 | 0 | -3 | -34 |
| [apps/web/src/roles/doctor/components/Header.tsx](/apps/web/src/roles/doctor/components/Header.tsx) | TypeScript JSX | -55 | -1 | -6 | -62 |
| [apps/web/src/roles/doctor/components/HoldCountdown.tsx](/apps/web/src/roles/doctor/components/HoldCountdown.tsx) | TypeScript JSX | -15 | 0 | -2 | -17 |
| [apps/web/src/roles/doctor/components/Patient\_newRequest.tsx](/apps/web/src/roles/doctor/components/Patient_newRequest.tsx) | TypeScript JSX | -44 | 0 | -3 | -47 |
| [apps/web/src/roles/doctor/components/PrintDoc.tsx](/apps/web/src/roles/doctor/components/PrintDoc.tsx) | TypeScript JSX | -73 | 0 | -8 | -81 |
| [apps/web/src/roles/doctor/components/RecentRequests.tsx](/apps/web/src/roles/doctor/components/RecentRequests.tsx) | TypeScript JSX | -121 | 0 | -11 | -132 |
| [apps/web/src/roles/doctor/components/Requester\_newRequest.tsx](/apps/web/src/roles/doctor/components/Requester_newRequest.tsx) | TypeScript JSX | -25 | 0 | -3 | -28 |
| [apps/web/src/roles/doctor/components/offCard.tsx](/apps/web/src/roles/doctor/components/offCard.tsx) | TypeScript JSX | -69 | 0 | -6 | -75 |
| [apps/web/src/roles/doctor/components/state.tsx](/apps/web/src/roles/doctor/components/state.tsx) | TypeScript JSX | -61 | 0 | -5 | -66 |
| [apps/web/src/roles/doctor/components/unitRow.tsx](/apps/web/src/roles/doctor/components/unitRow.tsx) | TypeScript JSX | -79 | 0 | -9 | -88 |
| [apps/web/src/roles/doctor/hooks/useCreateBloodRequest.ts](/apps/web/src/roles/doctor/hooks/useCreateBloodRequest.ts) | TypeScript | -29 | 0 | -4 | -33 |
| [apps/web/src/roles/doctor/hooks/usePatientLookup.ts](/apps/web/src/roles/doctor/hooks/usePatientLookup.ts) | TypeScript | -38 | -1 | -5 | -44 |
| [apps/web/src/roles/doctor/newRequest.schema.ts](/apps/web/src/roles/doctor/newRequest.schema.ts) | TypeScript | -53 | 0 | -6 | -59 |
| [apps/web/src/roles/doctor/pages/Home.tsx](/apps/web/src/roles/doctor/pages/Home.tsx) | TypeScript JSX | -74 | -1 | -7 | -82 |
| [apps/web/src/roles/doctor/pages/Offers.tsx](/apps/web/src/roles/doctor/pages/Offers.tsx) | TypeScript JSX | -130 | 0 | -11 | -141 |
| [apps/web/src/roles/doctor/pages/Receipts.tsx](/apps/web/src/roles/doctor/pages/Receipts.tsx) | TypeScript JSX | -92 | 0 | -6 | -98 |
| [apps/web/src/roles/doctor/pages/Request.tsx](/apps/web/src/roles/doctor/pages/Request.tsx) | TypeScript JSX | -167 | -3 | -17 | -187 |
| [apps/web/src/roles/doctor/shared.tsx](/apps/web/src/roles/doctor/shared.tsx) | TypeScript JSX | -189 | -3 | -14 | -206 |
| [apps/web/src/roles/facility-admin/FacilityUsers.tsx](/apps/web/src/roles/facility-admin/FacilityUsers.tsx) | TypeScript JSX | -8 | 0 | -1 | -9 |
| [apps/web/src/roles/facility-admin/pages/FacilityUsers.tsx](/apps/web/src/roles/facility-admin/pages/FacilityUsers.tsx) | TypeScript JSX | -15 | 0 | -3 | -18 |
| [apps/web/src/roles/lab/LabCrossmatch.tsx](/apps/web/src/roles/lab/LabCrossmatch.tsx) | TypeScript JSX | -181 | -3 | -12 | -196 |
| [apps/web/src/roles/lab/LabQueue.tsx](/apps/web/src/roles/lab/LabQueue.tsx) | TypeScript JSX | -79 | 0 | -11 | -90 |
| [apps/web/src/roles/lab/LabResults.tsx](/apps/web/src/roles/lab/LabResults.tsx) | TypeScript JSX | -283 | -3 | -19 | -305 |
| [apps/web/src/roles/lab/hooks.ts](/apps/web/src/roles/lab/hooks.ts) | TypeScript | -22 | -2 | -5 | -29 |
| [apps/web/src/roles/lab/shared.tsx](/apps/web/src/roles/lab/shared.tsx) | TypeScript JSX | -71 | -1 | -7 | -79 |
| [apps/web/src/roles/nurse/DonorIntake.tsx](/apps/web/src/roles/nurse/DonorIntake.tsx) | TypeScript JSX | -8 | 0 | -1 | -9 |
| [apps/web/src/roles/nurse/components/AssessmentStep.tsx](/apps/web/src/roles/nurse/components/AssessmentStep.tsx) | TypeScript JSX | -45 | 0 | -6 | -51 |
| [apps/web/src/roles/nurse/components/ConsentStep.tsx](/apps/web/src/roles/nurse/components/ConsentStep.tsx) | TypeScript JSX | -47 | -1 | -4 | -52 |
| [apps/web/src/roles/nurse/components/IdentifyStep.tsx](/apps/web/src/roles/nurse/components/IdentifyStep.tsx) | TypeScript JSX | -98 | -2 | -11 | -111 |
| [apps/web/src/roles/nurse/pages/DonorIntake.tsx](/apps/web/src/roles/nurse/pages/DonorIntake.tsx) | TypeScript JSX | -29 | 0 | -3 | -32 |
| [apps/web/src/roles/nurse/schema.ts](/apps/web/src/roles/nurse/schema.ts) | TypeScript | -27 | -1 | -5 | -33 |
| [apps/web/src/roles/physician/PhysicianDecisions.tsx](/apps/web/src/roles/physician/PhysicianDecisions.tsx) | TypeScript JSX | -8 | 0 | -1 | -9 |
| [apps/web/src/roles/physician/UnitRelease.tsx](/apps/web/src/roles/physician/UnitRelease.tsx) | TypeScript JSX | -8 | 0 | -1 | -9 |
| [apps/web/src/roles/physician/pages/Decisions.tsx](/apps/web/src/roles/physician/pages/Decisions.tsx) | TypeScript JSX | -152 | -1 | -6 | -159 |
| [apps/web/src/roles/physician/pages/UnitRelease.tsx](/apps/web/src/roles/physician/pages/UnitRelease.tsx) | TypeScript JSX | -141 | -1 | -10 | -152 |
| [apps/web/src/roles/physician/shared.tsx](/apps/web/src/roles/physician/shared.tsx) | TypeScript JSX | -46 | -1 | -5 | -52 |
| [apps/web/src/roles/public/About.tsx](/apps/web/src/roles/public/About.tsx) | TypeScript JSX | -8 | 0 | -1 | -9 |
| [apps/web/src/roles/public/Articles.tsx](/apps/web/src/roles/public/Articles.tsx) | TypeScript JSX | -31 | 0 | -3 | -34 |
| [apps/web/src/roles/public/Forbidden.tsx](/apps/web/src/roles/public/Forbidden.tsx) | TypeScript JSX | -31 | 0 | -2 | -33 |
| [apps/web/src/roles/public/Home.tsx](/apps/web/src/roles/public/Home.tsx) | TypeScript JSX | -459 | -15 | -31 | -505 |
| [apps/web/src/roles/public/Login.tsx](/apps/web/src/roles/public/Login.tsx) | TypeScript JSX | -186 | -8 | -13 | -207 |
| [apps/web/src/roles/public/Notfound.tsx](/apps/web/src/roles/public/Notfound.tsx) | TypeScript JSX | -21 | 0 | -2 | -23 |
| [apps/web/src/roles/public/Privacy.tsx](/apps/web/src/roles/public/Privacy.tsx) | TypeScript JSX | -12 | 0 | -1 | -13 |
| [apps/web/src/roles/staff/StaffStatus.tsx](/apps/web/src/roles/staff/StaffStatus.tsx) | TypeScript JSX | 0 | 0 | -1 | -1 |
| [apps/web/src/roles/system-admin/AdminDashboard.tsx](/apps/web/src/roles/system-admin/AdminDashboard.tsx) | TypeScript JSX | -103 | 0 | -10 | -113 |
| [apps/web/src/roles/system-admin/AdminLayout.tsx](/apps/web/src/roles/system-admin/AdminLayout.tsx) | TypeScript JSX | -19 | 0 | -2 | -21 |
| [apps/web/src/roles/system-admin/AuditLogs.tsx](/apps/web/src/roles/system-admin/AuditLogs.tsx) | TypeScript JSX | -146 | 0 | -10 | -156 |
| [apps/web/src/roles/system-admin/ContentReview.tsx](/apps/web/src/roles/system-admin/ContentReview.tsx) | TypeScript JSX | -218 | -3 | -13 | -234 |
| [apps/web/src/roles/system-admin/FacilityUsers.tsx](/apps/web/src/roles/system-admin/FacilityUsers.tsx) | TypeScript JSX | -15 | 0 | -2 | -17 |
| [apps/web/src/roles/system-admin/Institutions.tsx](/apps/web/src/roles/system-admin/Institutions.tsx) | TypeScript JSX | -317 | -4 | -17 | -338 |
| [apps/web/src/roles/system-admin/Policies.tsx](/apps/web/src/roles/system-admin/Policies.tsx) | TypeScript JSX | -269 | -4 | -16 | -289 |
| [apps/web/src/roles/system-admin/SystemUsers.tsx](/apps/web/src/roles/system-admin/SystemUsers.tsx) | TypeScript JSX | -12 | 0 | -2 | -14 |
| [apps/web/src/roles/system-admin/hooks.ts](/apps/web/src/roles/system-admin/hooks.ts) | TypeScript | -14 | 0 | -6 | -20 |
| [apps/web/src/styles/animations.css](/apps/web/src/styles/animations.css) | PostCSS | -117 | -15 | -15 | -147 |
| [apps/web/src/vite-env.d.ts](/apps/web/src/vite-env.d.ts) | TypeScript | -6 | -1 | -3 | -10 |
| [apps/web/tailwind.config.ts](/apps/web/tailwind.config.ts) | TypeScript | -127 | 0 | -1 | -128 |
| [apps/web/tsconfig.json](/apps/web/tsconfig.json) | JSON with Comments | -17 | 0 | 0 | -17 |
| [apps/web/vite.config.ts](/apps/web/vite.config.ts) | TypeScript | -19 | 0 | -2 | -21 |
| [db/functions/transition\_unit.sql](/db/functions/transition_unit.sql) | MS SQL | 131 | 0 | 20 | 151 |
| [db/functions/unit\_release\_ready.sql](/db/functions/unit_release_ready.sql) | MS SQL | 214 | 0 | 21 | 235 |
| [db/migrations/0000\_last\_weapon\_omega.sql](/db/migrations/0000_last_weapon_omega.sql) | MS SQL | 95 | 6 | 0 | 101 |
| [db/migrations/0001\_wild\_magma.sql](/db/migrations/0001_wild_magma.sql) | MS SQL | 168 | 11 | 0 | 179 |
| [db/migrations/0002\_same\_skullbuster.sql](/db/migrations/0002_same_skullbuster.sql) | MS SQL | 134 | 10 | 0 | 144 |
| [db/migrations/0003\_cute\_dust.sql](/db/migrations/0003_cute_dust.sql) | MS SQL | 29 | 2 | 0 | 31 |
| [db/migrations/0004\_optimal\_colleen\_wing.sql](/db/migrations/0004_optimal_colleen_wing.sql) | MS SQL | 148 | 1 | 16 | 165 |
| [db/migrations/0005\_lab\_block\_transition.sql](/db/migrations/0005_lab_block_transition.sql) | MS SQL | 7 | 0 | 1 | 8 |
| [db/migrations/0006\_loving\_juggernaut.sql](/db/migrations/0006_loving_juggernaut.sql) | MS SQL | 1 | 0 | 0 | 1 |
| [db/migrations/0007\_panoramic\_purifiers.sql](/db/migrations/0007_panoramic_purifiers.sql) | MS SQL | 13 | 1 | 0 | 14 |
| [db/migrations/0008\_fixed\_rachel\_grey.sql](/db/migrations/0008_fixed_rachel_grey.sql) | MS SQL | 2 | 0 | 0 | 2 |
| [db/migrations/0009\_release\_gate.sql](/db/migrations/0009_release_gate.sql) | MS SQL | 257 | 2 | 26 | 285 |
| [db/migrations/0010\_new\_the\_liberteens.sql](/db/migrations/0010_new_the_liberteens.sql) | MS SQL | 120 | 7 | 0 | 127 |
| [db/migrations/meta/0000\_snapshot.json](/db/migrations/meta/0000_snapshot.json) | JSON | 814 | 0 | 0 | 814 |
| [db/migrations/meta/0001\_snapshot.json](/db/migrations/meta/0001_snapshot.json) | JSON | 2,204 | 0 | 0 | 2,204 |
| [db/migrations/meta/0002\_snapshot.json](/db/migrations/meta/0002_snapshot.json) | JSON | 3,359 | 0 | 0 | 3,359 |
| [db/migrations/meta/0003\_snapshot.json](/db/migrations/meta/0003_snapshot.json) | JSON | 3,604 | 0 | 0 | 3,604 |
| [db/migrations/meta/0004\_snapshot.json](/db/migrations/meta/0004_snapshot.json) | JSON | 3,703 | 0 | 0 | 3,703 |
| [db/migrations/meta/0006\_snapshot.json](/db/migrations/meta/0006_snapshot.json) | JSON | 3,710 | 0 | 0 | 3,710 |
| [db/migrations/meta/0007\_snapshot.json](/db/migrations/meta/0007_snapshot.json) | JSON | 3,826 | 0 | 0 | 3,826 |
| [db/migrations/meta/0008\_snapshot.json](/db/migrations/meta/0008_snapshot.json) | JSON | 3,845 | 0 | 0 | 3,845 |
| [db/migrations/meta/0010\_snapshot.json](/db/migrations/meta/0010_snapshot.json) | JSON | 4,761 | 0 | 0 | 4,761 |
| [db/migrations/meta/\_journal.json](/db/migrations/meta/_journal.json) | JSON | 83 | 0 | 0 | 83 |

[Summary](results.md) / [Details](details.md) / [Diff Summary](diff.md) / Diff Details