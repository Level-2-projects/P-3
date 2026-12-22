import pytest

from app import cards
from app.data import load
from app.kb.index import KbIndex
from app.kb.loader import KbProvider, article_from_row, load_articles
from app.pipeline.normalize import normalize
from app.session import SessionStore
from app.settings import Settings
from app.tools import actions, faq

class TestCards:
    SLOTS = {
        "component": "plasma",
        "blood_group": "AB-",
        "quantity": 2,
        "priority": "urgent",
    }

    def test_open_draft_params(self):
        card = cards.open_draft("ward_nurse", dict(self.SLOTS))
        assert card["action"] == "open_draft"
        assert card["params"] == {
            "component_type": "plasma",
            "abo": "AB",
            "rh": "-",
            "qtyrequested_requested": 2,
            "priority": "urgent",
            "source": "assistant",
        }

    @pytest.mark.parametrize(
        "role,allowed",
        [
            ("treating_doctor", {"open_draft", "approve_offer", "open_screen"}),
            ("ward_nurse", {"open_draft"}),
            ("blood_bank_manager", {"open_screen"}),
            ("visitor", set()),
            ("other_staff", set()),
        ],
    )
    def test_card_role_matrix(self, role, allowed):
        for action in cards.ALLOWED_ACTIONS:
            try:
                if action == "open_draft":
                    cards.open_draft(role, dict(self.SLOTS))
                elif action == "approve_offer":
                    cards.approve_offer(role, 7, "Approve")
                else:
                    cards.open_screen(role, "offers", "Open")
                assert action in allowed, f"{role} must not get {action}"
            except cards.CardNotAllowed:
                assert action not in allowed, f"{role} should get {action}"

    def test_open_screen_rejects_unknown_screens(self):
        with pytest.raises(cards.CardNotAllowed):
            cards.open_screen("treating_doctor", "https://evil.example", "Open")
        card = cards.open_screen("blood_bank_manager", "inventory", "Stock")
        assert card["params"] == {"screen": "inventory"}

class TestSessionStore:
    def test_same_id_and_role_reuses_session(self):
        store = SessionStore(ttl_seconds=900, max_count=10, clock=lambda: 100.0)
        a = store.get("s1", "visitor")
        a.slots["x"] = 1
        assert store.get("s1", "visitor") is a

    def test_role_change_replaces_session_and_drops_flow(self):
        store = SessionStore(ttl_seconds=900, max_count=10, clock=lambda: 100.0)
        a = store.get("s1", "treating_doctor")
        a.flow = "request"
        b = store.get("s1", "visitor")
        assert b is not a and b.flow is None

    def test_ttl_expiry_and_capacity_eviction(self):
        now = [0.0]
        store = SessionStore(ttl_seconds=10, max_count=2, clock=lambda: now[0])
        store.get("a", "visitor")
        now[0] = 5.0
        store.get("b", "visitor")
        now[0] = 11.0
        store.get("c", "visitor")
        assert len(store) == 2
        now[0] = 12.0
        store.get("d", "visitor")
        assert len(store) == 2

    def test_reset_flow_keeps_identity(self):
        store = SessionStore(ttl_seconds=900, max_count=10)
        s = store.get("s1", "ward_nurse")
        s.flow, s.step, s.slots = "request", "group", {"component": "plasma"}
        s.reset_flow()
        assert (s.id, s.role) == ("s1", "ward_nurse")
        assert s.flow is None and s.step == "component" and s.slots == {}

class TestKbLoader:
    def test_only_published_articles_load(self):
        assert article_from_row({"question": "q", "answer": "a"}) is not None
        assert article_from_row(
            {"question": "q", "answer": "a", "status": "published"}
        ) is not None
        assert article_from_row(
            {"question": "q", "answer": "a", "status": "draft"}
        ) is None
        assert article_from_row({"question": "", "answer": "a"}) is None
        assert article_from_row({"question": "q"}) is None

    def test_keywords_and_defaults(self):
        article = article_from_row(
            {
                "id": 5,
                "question": "q",
                "answer": "a",
                "keywords": "donate, blood; center",
                "source": "SRC",
                "published_at": "2026-01-02T00:00:00",
            }
        )
        assert article.id == "5"
        assert article.keywords == ["donate", "blood", "center"]
        assert article.source_ref == "SRC"
        assert article.published_at == "2026-01-02"

    def test_shipped_faq_loads_24_articles(self):
        articles = load_articles()
        assert len(articles) == 24
        assert [a.id for a in articles] == [str(i) for i in range(1, 25)]

    def test_provider_is_lazy_and_cached(self, settings):
        provider = KbProvider(settings, articles=[])
        first = provider.get()
        assert provider.get() is first
        assert first.articles == []

class TestKbSearch:

    def test_exact_question_is_answered(self, kb):
        result = kb.search(normalize("إيه شروط التبرع بالدم؟"))
        assert result.best is not None
        assert result.best.id == "1"

    def test_unrelated_question_is_not_answered_with_a_wrong_article(self, kb):
        result = kb.search(normalize("سؤال غريب تماما عن الفضاء والكواكب"))
        assert result.best is None

    def test_empty_kb_and_empty_query(self):
        empty = KbIndex([])
        assert empty.search("تبرع").best is None
        assert empty.by_id("1") is None

    def test_by_id_coerces_to_str(self, kb):
        assert kb.by_id(1).id == "1"
        assert kb.by_id("nope") is None

    def test_faq_tool_outcomes(self, kb, settings):
        answered = faq.search(kb, normalize("إيه شروط التبرع بالدم؟"))
        assert answered.outcome == "answered"
        listing = faq.question_list(kb, settings)
        assert listing.outcome == "list"
        assert len(listing.choices) == settings.kb_menu_size

class TestTools:
    def test_query_tool_map_and_role_gate(self):
        reply = actions.query("blood_bank_manager", "stock")
        assert reply.query == {"tool": "stock.summary", "params": {}}
        blocked = actions.query("visitor", "stock")
        assert blocked.outcome == "not_allowed"
        assert blocked.query is None

class TestSettingsAndData:
    def test_defaults_come_from_data_files(self, settings):
        assert settings.quantity_min == 1
        assert settings.quantity_max == 10
        assert "red_cells" in settings.components
        assert settings.emergency_number == "123"
        assert settings.session_ttl_seconds == 900

    def test_env_override(self, monkeypatch):
        monkeypatch.setenv("CHATBOT_KB_MIN_SCORE", "0.9")
        assert Settings(_env_file=None).kb_min_score == 0.9

    def test_data_contracts(self):
        messages, options = load("messages.json"), load("options.json")
        for role in ("visitor", "treating_doctor", "ward_nurse",
                     "blood_bank_manager", "other_staff"):
            assert role in messages["menus"]
            assert role in messages["greetings"]
        for intent in actions.TOOL_OF_INTENT:
            assert intent in messages["query_text"]
        assert options["default_component"] in options["components"]
        assert options["default_priority"] in options["priorities"]
        assert len(options["blood_groups"]) == 8
        faq_rows = load("faq.json")
        assert len({row["id"] for row in faq_rows}) == len(faq_rows)
