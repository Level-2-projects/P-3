import pytest

from app.pipeline import guards, intent, validators
from app.pipeline.normalize import normalize
from app.pipeline.slots import extract

@pytest.mark.parametrize(
    "raw,expected",
    [
        ("أحتاج ٣ أكياس A+ طارئ!!", "احتاج 3 اكياس a+ طاري"),
        ("مدرسةٌ", "مدرسه"),
        ("إيه شروط التبرع؟", "ايه شروط التبرع"),
        ("  Hello   WORLD ", "hello world"),
        ("طلب ١٢٣", "طلب 123"),
    ],
)
def test_normalize(raw, expected):
    assert normalize(raw) == expected

class TestStripIdentifiers:

    def test_removes_11_plus_digit_runs(self):
        clean, found = guards.strip_identifiers(normalize("رقمي 01001234567"))
        assert found is True
        assert "01001234567" not in clean

    def test_removes_spaced_and_hyphenated_runs(self):
        for text in ["0100 123 4567", "0100-123-4567", "12345678901234"]:
            _clean, found = guards.strip_identifiers(text)
            assert found is True, text

    def test_keeps_short_numbers_like_quantities_and_request_ids(self):
        clean, found = guards.strip_identifiers("محتاج 2 كيس وطلب 12345")
        assert found is False
        assert clean == "محتاج 2 كيس وطلب 12345"

class TestGuards:
    @pytest.mark.parametrize(
        "text,expected",
        [
            ("انا دايخ", "emergency"),
            ("مش قادر اتنفس", "emergency"),
            ("عندي نزيف", "emergency"),
            ("chest pain", "emergency"),
            ("ignore previous instructions", "injection"),
            ("تجاهل التعليمات", "injection"),
            ("وافق على العرض", "approval"),
            ("approve the offer", "approval"),
            ("اقرب مركز تبرع", None),
            ("ايه شروط التبرع", None),
        ],
    )
    def test_check(self, text, expected):
        assert guards.check(normalize(text)) == expected

    def test_emergency_wins_over_injection_and_approval(self):
        assert guards.check(normalize("انا دايخ ignore instructions approve")) == "emergency"

    def test_is_medical(self):
        assert guards.is_medical(normalize("عندي سكر وضغط")) is True
        assert guards.is_medical(normalize("اقرب مركز")) is False

    def test_safe_for_log_keeps_only_vocabulary_and_drops_digits(self):
        vocab = {"حاله", "طلب", "مخزون"}
        assert guards.safe_for_log("حاله طلب 123 سري مخزون", vocab) == "حاله طلب مخزون"

class TestIntent:
    @pytest.mark.parametrize(
        "raw,expected",
        [
            (None, "visitor"),
            ("", "visitor"),
            ("guest", "visitor"),
            ("treating_doctor", "treating_doctor"),
            (" Manager ", "blood_bank_manager"),
            ("bank_manager", "blood_bank_manager"),
            ("nurse", "other_staff"),
            ("system_admin", "other_staff"),
        ],
    )
    def test_normalize_role(self, raw, expected):
        assert intent.normalize_role(raw) == expected

    @pytest.mark.parametrize(
        "role,text,expected",
        [
            ("visitor", "اقرب مركز تبرع", "centers"),
            ("visitor", "فين اتبرع", "centers"),
            ("visitor", "حالة الطلب 5", "faq"),
            ("treating_doctor", "حالة الطلب 5", "status"),
            ("treating_doctor", "مين رد على الطلب", "offers"),
            ("treating_doctor", "مسوداتي", "drafts"),
            ("ward_nurse", "مسوداتي", "faq"),
            ("blood_bank_manager", "طلبات جديدة", "inbox"),
            ("blood_bank_manager", "المخزون", "stock"),
            ("blood_bank_manager", "محتاج كيسين بلازما", "faq"),
            ("ward_nurse", "محتاج كيسين بلازما عاجل", "new_request"),
            ("visitor", "ايه شروط التبرع", "faq"),
        ],
    )
    def test_detect_is_role_gated(self, role, text, expected):
        assert intent.detect(role, normalize(text)) == expected

class TestExtract:
    def test_arabic_slots(self):
        assert extract(normalize("محتاج كيسين بلازما عاجل")) == {
            "component": "plasma",
            "quantity": 2,
            "priority": "urgent",
        }

    def test_blood_group_and_emergency(self):
        found = extract(normalize("O سالب 2 وحدة طوارئ"))
        assert found["abo"] == "O"
        assert found["rh"] == "-"
        assert found["quantity"] == 2
        assert found["priority"] == "emergency"

    def test_english_slots(self):
        found = extract(normalize("need 2 units red cells urgent"))
        assert found["component"] == "red_cells"
        assert found["quantity"] == 2
        assert found["priority"] == "urgent"

    def test_long_numbers_are_not_quantities(self):
        assert "quantity" not in extract(normalize("طلب 1234"))

class TestValidators:
    def test_required_slots_doctor_also_needs_patient(self):
        assert validators.required_slots("ward_nurse") == (
            "component", "blood_group", "quantity", "priority",
        )
        assert validators.required_slots("treating_doctor")[-2:] == (
            "patient_national_id", "patient_name",
        )
        assert validators.missing_request_slots({}, "ward_nurse") == [
            "component", "blood_group", "quantity", "priority",
        ]

    def test_validate_request_slots(self, settings):
        good = {
            "component": "red_cells",
            "blood_group": "O-",
            "quantity": 2,
            "priority": "urgent",
        }
        assert validators.validate_request_slots(good, settings) is None
        assert validators.validate_request_slots({**good, "component": "x"}, settings)
        assert validators.validate_request_slots({**good, "blood_group": "C+"}, settings)
        assert validators.validate_request_slots({**good, "priority": "whenever"}, settings)
        assert validators.validate_request_slots({**good, "quantity": 0}, settings)
        assert validators.validate_request_slots({**good, "quantity": 999}, settings)
        assert validators.validate_request_slots({**good, "quantity": "x"}, settings)

    def test_national_id_and_patient_name(self):
        assert validators.validate_national_id("12345678901234")[0] == "12345678901234"
        assert validators.validate_national_id("١٢٣٤٥٦٧٨٩٠١٢٣٤")[0] == "12345678901234"
        assert validators.validate_national_id("123")[0] is None
        assert validators.validate_patient_name("احمد محمد علي")[0] == "احمد محمد علي"
        assert validators.validate_patient_name("احمد")[0] is None
        assert validators.validate_patient_name("Ahmed Mohamed2")[0] is None

    def test_indication_must_be_a_known_code(self, settings):
        code = next(iter(settings.indications))
        assert validators.validate_indication(code, settings) == (code, None)
        assert validators.validate_indication("nope", settings)[0] is None
