from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .kb.loader import KbProvider
from .routers import ask 
from .session import SessionStore
from .settings import Settings

def create_app(settings: Settings | None=None , kb: KbProvider|None=None)-> FastAPI:
    settings = settings or Settings()
    app = FastAPI(title="BloodNet Chatbot")
    app.state.settings = settings
    app.state.sessions = SessionStore(settings.session_ttl_seconds, settings.session_max_count)
    app.state.kb = kb or KbProvider(settings)
    if settings.cors_origins:
        app.add_middleware(CORSMiddleware,allow_origins=settings.cors_origins, allow_methods=["POST"],allow_headers=["*"])
    app.include_router(ask.router)
    return app      