import pytest
from fastapi.testclient import TestClient

from app.kb.loader import KbProvider
from app.main import create_app
from app.pipeline import engine
from app.session import SessionStore
from app.settings import Settings

@pytest.fixture(scope="session")
def settings() -> Settings:
    return Settings(_env_file=None)

@pytest.fixture(scope="session")
def kb(settings):
    return KbProvider(settings).get()

@pytest.fixture()
def store() -> SessionStore:
    return SessionStore(ttl_seconds=900, max_count=100)

def run_engine(settings, kb, store, role="visitor", message=None, choice=None,
               session_id="test-session-1", location=None):
    session = store.get(session_id, role)
    ctx = engine.Context(
        settings=settings,
        kb=kb,
        session=session,
        role=role,
        message=message,
        choice=choice,
        location=location,
    )
    return engine.run(ctx), session

@pytest.fixture()
def ask(settings, kb, store):

    def _ask(role="visitor", message=None, choice=None,
             session_id="test-session-1", location=None):
        reply, _session = run_engine(
            settings, kb, store, role=role, message=message, choice=choice,
            session_id=session_id, location=location,
        )
        return reply

    return _ask

@pytest.fixture()
def client(settings):
    return TestClient(create_app(settings))
