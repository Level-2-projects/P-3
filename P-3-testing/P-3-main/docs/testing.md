# Testing — دليل الاختبارات

الاختبارات ماشية على استراتيجية الـSAD (`docs/architecture.md` قسم 13.1):
Unit وAPI بـ **Vitest + Supertest**، ومساعد الشات بـ **pytest**، وIntegration
على PostgreSQL حقيقي. الـSAD أصلًا موجود في المشروع، فمش محتاج تبعته.

## أماكن ملفات الـTesting

كل App ليها مجلد `tests/` في مكانها المحدد، عشان تلاقيها بسرعة:

```
apps/api/tests/
  helpers/endpoints.ts        جدول كل الـEndpoints والأدوار المسموحة (T-15/T-23)
  unit/                       auth, session, encryption, channel-guard, errors, schemas
  api/                        Supertest: unauthenticated, role-matrix, x-channel, errors
  integration/                PostgreSQL حقيقي (بيتخطى لو مفيش TEST_DATABASE_URL)
apps/web/tests/
  setup.ts                    إعداد Testing Library + jsdom
  pure.test.ts                redact, blood constants, roles, prefill, errorText
  schemas.test.ts             فورم الدكتور والممرضة + packages/shared
  api-client.test.ts          fetch mock: CSRF, idempotency, retry, 401, abort
  components.test.tsx         badges, Field, states, ErrorBoundary, fulfilment steps
  protected-route.test.tsx    ProtectedRoute + useRole
apps/chatbot/tests/           (المكان اللي الـSAD محدده في 5.4)
  conftest.py                 fixtures: settings, kb, session, TestClient
  test_pipeline.py            normalize, guards, intent, slots, validators
  test_flow_engine.py         guards, role tools, request flow, privacy
  test_cards_session_kb.py    cards, session store, KB search, data contracts
  test_api.py                 عقد POST /bot/ask + validation + logs privacy
```

ملفات الإعداد: `vitest.config.ts` في الـRoot (بيجمع مشروعي api وweb)،
`apps/api/vitest.config.ts`، `apps/api/vitest.integration.config.ts`،
`apps/web/vitest.config.ts`، و`apps/chatbot/pytest.ini`.

## التشغيل من الـTerminal

أول مرة بس:

```bash
npm install
cd apps/chatbot
python -m venv .venv
# Windows:
.venv\Scripts\python -m pip install -r requirements.txt
# macOS / Linux:
.venv/bin/python -m pip install -r requirements.txt
cd ../..
```

بعد كده من جذر المشروع:

| الأمر | بيعمل إيه |
|---|---|
| `npm test` | كل حاجة: API + Web + Chatbot |
| `npm run test:api` | اختبارات الـAPI بس (unit + HTTP) |
| `npm run test:web` | اختبارات الـWeb بس |
| `npm run test:chatbot` | pytest بتاعة الشات بوت بس |
| `npm run test:watch` | Vitest في وضع المراقبة (بيععيد التشغيل مع كل حفظ) |
| `npm run test:coverage` | تقرير تغطية للـTypeScript |
| `npm run typecheck:tests` | فحص Types لملفات الـTesting نفسها |
| `npm run test:integration` | Integration على PostgreSQL (شوف تحت) |

اختبارات الـAPI والـWeb والـChatbot **مش محتاجة** قاعدة بيانات ولا سيرفر شغال:
الـAPI بتتختبر بـSupertest مع Mock لبحث الـSession، والـWeb بـFetch Mock،
والشات بوت بـTestClient جوه نفس العملية.

ملف واحد بس، مثال:

```bash
npx vitest run apps/api/tests/api/role-matrix.test.ts
npx vitest run -t "chatbot"          # بالاسم
cd apps/chatbot && .venv/bin/python -m pytest tests/test_api.py -q
```

## التشغيل من VS Code

1. افتح **جذر المشروع** نفسه في VS Code (`File > Open Folder` على مجلد `P-3-main`)،
   مش مجلد فرعي، عشان الإعدادات في `.vscode/` تتقرأ.
2. شغّل `npm install` مرة واحدة من الـTerminal المدمج (`` Ctrl+` ``).
3. VS Code هيقترح Extensions من `.vscode/extensions.json`: ثبّت
   **Vitest** و**Python**. دول اللي بيظهروا الاختبارات في لوحة الـTesting.
4. للشات بوت: اعمل الـvenv زي ما فوق، وبعدين
   `Ctrl+Shift+P` ← `Python: Select Interpreter` ← اختار
   `apps/chatbot/.venv` (على Windows: `.venv\Scripts\python.exe`).
5. افتح لوحة **Testing** (أيقونة القارورة على الشمال). هتلاقي اختبارات
   Vitest (api وweb) وpytest (chatbot) متقسمة شجرة. دوس ▶ جنب أي اختبار أو
   ملف أو الكل، ودوس أيقونة الـDebug عشان تشغّله بـBreakpoint.
6. من جوه ملف اختبار: هتلاقي ▶ صغيرة جنب كل `it`/`test` في Vitest، وجنب كل
   دالة `test_` في pytest. وفيه إعدادات Debug جاهزة في `.vscode/launch.json`
   (Debug current Vitest file / Debug current pytest file) من قائمة Run and Debug.
7. لو الاختبارات مش ظاهرة: `Ctrl+Shift+P` ← `Testing: Refresh Tests`،
   واتأكد إنك فاتح الجذر وإن `npm install` خلصت والـInterpreter مختار صح.

## Integration على PostgreSQL

دي الاختبارات الوحيدة اللي محتاجة قاعدة بيانات حقيقية، وبتتخطى نفسها
(Skipped) لو `TEST_DATABASE_URL` مش موجودة، فمش هتكسر `npm test`.

```bash
docker compose up -d db
npm run db:migrate
# طبّق دوال قاعدة البيانات (transition_unit + unit_release_ready) على قاعدة الاختبار
# بأي أداة SQL عندك: db/functions/unit_release_ready.sql ثم db/functions/transition_unit.sql

# macOS / Linux:
TEST_DATABASE_URL=postgres://bloodnet:...@localhost:5433/bloodnet npm run test:integration
# Windows PowerShell:
$env:TEST_DATABASE_URL="postgres://bloodnet:...@localhost:5433/bloodnet"; npm run test:integration
```

تحذير: وجّه `TEST_DATABASE_URL` لقاعدة اختبار فاضية/قابلة للمسح بس، عمرك ما
توجّهها لقاعدة حقيقية. كل كتابة في الاختبارات دي جوه Transaction بيتلغي
(Rollback) في الآخر.

## تغطية الاختبارات الإلزامية T-01 لحد T-25 (SAD 13.2)

| ID | الحالة | فين |
|---|---|---|
| T-01 transitions | جزئي: جدول الانتقالات + رفض Actor مجهول (Integration). تعداد 11×11 كامل محتاج Fixtures مزروعة | `apps/api/tests/integration/` |
| T-02 direct UPDATE | Integration (محتاج Unit مزروعة) | `apps/api/tests/integration/` |
| T-03 release gate | جزئي: الـGate بيقفل على Unit مجهولة. كل بوابة G1-G9 لوحدها محتاجة Fixtures | `apps/api/tests/integration/` |
| T-04 blocking result | لسه: محتاج Fixtures معمل. الـSchemas وأكواد الأخطاء متغطية | `apps/api/tests/unit/schemas.test.ts` |
| T-05 append-only | مكتوب و**بيفشل حاليًا**: مفيش Trigger بيمنع UPDATE/DELETE على الـAudit (اتأكدنا عمليًا) | `apps/api/tests/integration/` |
| T-06/07/08 concurrency | لسه: محتاج Fixtures حجز متزامن على DB حقيقية | — |
| T-09/10/12 jobs/routing | مش منفذة في الكود أصلًا (مفيش Worker/Jobs) | — |
| T-11 donor race | لسه: محتاج DB Fixtures | — |
| T-13 cancel after dispatch | لسه: منطق الـRepo محتاج DB. قيم الحالة متغطية في الـSchema | `apps/api/tests/unit/schemas.test.ts` |
| T-14 tenant isolation | جزئي: Auth + Role Matrix لكل Endpoint. العزل الفعلي بين المؤسسات محتاج DB Fixtures | `apps/api/tests/api/` |
| T-15 role matrix | متغطي: كل Endpoint محمي من غير Session ‏401، وكل دور غلط ‏403 | `apps/api/tests/api/role-matrix.test.ts` |
| T-16 license/center | جزئي: فحص الترخيص موجود في SQL الـGate. رفض التبرع نفسه محتاج DB | `db/functions/unit_release_ready.sql` |
| T-17 policy | جزئي: Schema + أكواد أخطاء tighten/hard-limit/sign-off. المنطق محتاج DB | `apps/api/tests/unit/` |
| T-18 medical/drafts | متغطي: إحالة طبية، ومفيش Card قبل الملخص، والشات عمره ما بيبعت | `apps/chatbot/tests/test_flow_engine.py` |
| T-19 no identifiers | جزئي: شكل الأخطاء، Redaction، فلترة الـLogs، رفض IDs في الـQuery | api + web + chatbot tests |
| T-20 expiry in transit | لسه: محتاج DB Fixtures | — |
| T-21 issue requirements | جزئي: أكواد أخطاء paper/crossmatch. التدفق الكامل محتاج DB | `apps/api/tests/unit/errors.test.ts` |
| T-22 synthetic ID | مش منفذة في الكود (الـSchema بيقبل أي نص) | — |
| T-23 chatbot channel | متغطي: كل Endpoint بره الـGET Allow-list بيرجع 403 CHANNEL_NOT_ALLOWED | `apps/api/tests/api/app.test.ts` |
| T-24 digit discard | متغطي في الشات والمتصفح، بما فيه الـLogs. ملحوظة تحت عن تدفق الدكتور | chatbot + web tests |
| T-25 role-scoped tools | جزئي: أدوات الشات مقيدة بالدور + حارس القناة. "مش موجود" لطلب مؤسسة تانية محتاج DB | chatbot + api tests |

## Bugs لقيناها واحنا بنكتب الاختبارات واتصلحت

1. `errorHandler` في `apps/api/src/app.ts` كان معرّف ومش مركّب، فأي خطأ كان
   بيرجع صفحة HTML بتاعة Express. دلوقتي مركّب وبيرجع JSON نضيف.
2. حارس قناة الشات بوت (T-23) ماكانش موجود أصلًا. اتعمل
   `apps/api/src/core/auth/channel-guard.ts` بالـGET Allow-list بتاعة SAD 10.1.
3. اسم متغير سر الـSession: التوثيق بيقول `SESSION_SECRET` والكود كان بيقرأ
   `COOKIE_SECRET`. دلوقتي بيقرأ `SESSION_SECRET` ويرجع لـ`COOKIE_SECRET` لو موجود.
4. فورم طلب الدم كان بيبعت `qtyrequested` و`patientHb` والـAPI مستني
   `qtyrequestedRequested` و`patientHbGdl`، فالطلب كان هيفشل Validation.
5. عرض جزئي (Partial offer) في شاشة بنك الدم كان بيبعت `qtyrequested`
   والـAPI مستني `qtyrequestedOffered`.
6. `zod` كانت مستخدمة في الـAPI ومش معلنة في `package.json` الجذر (شغالة
   بالـHoisting بس)، و`z.record` في `packages/shared` كانت بصيغة Zod 3.

## فجوات معروفة لسه محتاجة قرار الفريق

- **T-05**: مفيش حماية Append-only على `audit_events` و`unit_events`
  و`lab_results`. الاختبار مكتوب وهيفشل لحد ما يتعمل Trigger أو صلاحيات.
- تدفق الدكتور في الشات بوت بياخد الرقم القومي والاسم وبيحطهم في Card
  المسودة، وده ضد SAD 5.7 ("Patient identity is never taken in chat").
  الاختبارات موثقة السلوك الحالي (إخفاء في الملخص + مفيش Logs) لحد ما تقرروا.
- `GET /lab/typing` مسجلة مرتين في `apps/api/src/modules/lab/routes.ts`
  والتانية (Patient samples) مش هتوصل أبدًا.
- `npm run build:web` بيقع حاليًا على أخطاء Type قديمة في
  `IdentifyStep.tsx` و`Decisions.tsx` (مش من ملفات الـTesting).
- `packages/shared/package.json` بيشاور على `./src/index.ts` والمجلد ده مش
  موجود؛ الملف الفعلي `packages/shared/index.ts`.
- مفيش `/health` أو `/ready`، ومفيش Jobs/Worker (T-09/T-10/T-12)،
  ومفيش فحص Synthetic ID (T-22).

## لما تضيف Endpoint أو Feature

- Endpoint جديد: زوّده في `apps/api/tests/helpers/endpoints.ts` بالأدوار
  المسموحة، وبكده الـRole Matrix واختبار قناة الشات هيغطوه تلقائيًا.
- قاعدة شغل جديدة في الـAPI: اختبر الـSchema والخطأ في `apps/api/tests/unit/`،
  والسلوك اللي محتاج DB في `apps/api/tests/integration/`.
- شاشة أو Component: اختبار في `apps/web/tests/` بـTesting Library،
  واسأل عن اللي المستخدم شايفه مش تفاصيل التنفيذ.
- سؤال/نية جديدة في الشات: زوّد حالة في `apps/chatbot/tests/`، خصوصًا
  لو ليها علاقة بالحراس أو الأدوار أو الأرقام الطويلة.
