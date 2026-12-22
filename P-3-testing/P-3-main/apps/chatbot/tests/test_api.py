import logging

SID = "test-session-1"

def ask(client, **body):
    return client.post("/bot/ask", json={"session_id": SID, **body})

class TestAskContract:
    def test_greeting_round_trip_shape(self, client):
        res = ask(client, role="visitor")
        assert res.status_code == 200
        body = res.json()
        assert set(body) == {
            "session_id", "role", "text", "choices", "cards",
            "query", "expects_text", "handoff", "flow",
        }
        assert body["session_id"] == SID
        assert body["role"] == "visitor"
        assert body["cards"] == []
        assert body["query"] is None

    def test_role_is_normalized_server_side(self, client):
        assert ask(client, role="guest").json()["role"] == "visitor"
        assert ask(client, role="manager").json()["role"] == "blood_bank_manager"
        assert ask(client, role="whatever").json()["role"] == "other_staff"
        assert ask(client).json()["role"] == "visitor"

    def test_multi_turn_flow_persists_per_session(self, client):
        sid = "flow-session-9"
        first = client.post(
            "/bot/ask",
            json={"session_id": sid, "role": "ward_nurse", "choice": "menu:new_request"},
        ).json()
        assert first["flow"]["step"] == "component"
        second = client.post(
            "/bot/ask",
            json={"session_id": sid, "role": "ward_nurse", "choice": "req:component=plasma"},
        ).json()
        assert second["flow"]["step"] == "group"
        other = client.post(
            "/bot/ask",
            json={"session_id": "other-session-9", "role": "ward_nurse",
                  "choice": "req:component=plasma"},
        ).json()
        assert other["flow"]["step"] == "component"

    def test_location_reaches_centers_query(self, client):
        body = ask(
            client, role="visitor", choice="menu:centers",
            location={"lat": 30.0, "lng": 31.0},
        ).json()
        assert body["query"]["tool"] == "centers.nearest"
        assert body["query"]["params"]["location"] == {"lat": 30.0, "lng": 31.0}

class TestValidation:
    def test_bad_session_ids_are_422(self, client):
        for sid in ["short", "has space in it", "x" * 65, ""]:
            res = client.post("/bot/ask", json={"session_id": sid})
            assert res.status_code == 422, sid

    def test_message_and_choice_limits(self, client):
        assert ask(client, message="x" * 501).status_code == 422
        assert ask(client, message="x" * 500).status_code == 200
        assert ask(client, choice="MENU:MAIN").status_code == 422
        assert ask(client, choice="قائمة").status_code == 422
        assert ask(client, choice="req:group=AB+").status_code == 200

    def test_location_bounds(self, client):
        assert ask(client, location={"lat": 91, "lng": 0}).status_code == 422
        assert ask(client, location={"lat": 0, "lng": 181}).status_code == 422
        assert ask(client, location={"lat": -90, "lng": 180}).status_code == 200

class TestPrivacyOverHttp:
    def test_identifiers_never_reach_reply_or_logs(self, client, caplog):
        with caplog.at_level(logging.INFO, logger="chatbot"):
            body = ask(
                client,
                role="visitor",
                message="رقمي 01001234567 ورقمي القومي 12345678901234 اقرب مركز",
            ).json()
        assert "01001234567" not in body["text"]
        assert "12345678901234" not in body["text"]
        assert "01001234567" not in caplog.text
        assert "12345678901234" not in caplog.text

    def test_emergency_over_http(self, client):
        body = ask(client, role="visitor", message="انا دايخ ومش قادر اقف").json()
        assert body["handoff"] is True
        assert "123" in body["text"]
