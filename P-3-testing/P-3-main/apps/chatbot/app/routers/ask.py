import logging

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from ..pipeline import engine, templates as t
from ..pipeline.engine import Context
from ..pipeline.intent import normalize_role

router = APIRouter()
log = logging.getLogger("chatbot")


class Location(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class AskIn(BaseModel):
    session_id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_\-]+$")
    role: str | None = Field(default=None, max_length=40)  
    message: str | None = Field(default=None, max_length=500)
    choice: str | None = Field(default=None, max_length=80, pattern=r"^[a-z_]+(:[A-Za-z0-9_=+.\-]{0,64})?$")
    location: Location | None = None


class ChoiceOut(BaseModel):
    label: str
    value: str


class CardOut(BaseModel):
    action: str
    label: str
    params: dict


class QueryOut(BaseModel):
    tool: str
    params: dict = {}


class FlowOut(BaseModel):
    name: str
    step: str
    step_no: int
    steps_total: int


class AskOut(BaseModel):
    session_id: str
    role: str
    text: str
    choices: list[ChoiceOut] = []
    cards: list[CardOut] = []
    query: QueryOut | None = None  
    expects_text: bool = False  
    handoff: bool = False  
    flow: FlowOut | None = None


def _out(session_id: str, role: str, reply: t.Reply) -> AskOut:
    return AskOut(
        session_id=session_id,
        role=role,
        text=reply.text,
        choices=[ChoiceOut(label=c.label, value=c.value) for c in reply.choices],
        cards=[CardOut(**c) for c in reply.cards],
        query=QueryOut(**reply.query) if reply.query else None,
        expects_text=reply.expects_text,
        handoff=reply.handoff,
        flow=FlowOut(**reply.flow) if reply.flow else None,
    )


@router.post("/bot/ask", response_model=AskOut)
def ask(body: AskIn, request: Request) -> AskOut:
    app = request.app
    role = normalize_role(body.role)
    session = app.state.sessions.get(body.session_id, role)
    ctx = Context(
        settings=app.state.settings,
        kb=app.state.kb.get(),
        session=session,
        role=role,
        message=body.message,
        choice=body.choice,
        location=body.location.model_dump() if body.location else None,
    )
    reply = engine.run(ctx)
    log.info("ask role=%s intent=%s outcome=%s q=%s", role, reply.intent, reply.outcome, reply.log_text)
    return _out(body.session_id, role, reply)
