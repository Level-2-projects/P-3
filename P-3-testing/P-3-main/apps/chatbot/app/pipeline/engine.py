import re
from dataclasses import dataclass

from .. import cards
from ..kb.index import KbIndex
from ..session import Session
from ..settings import Settings
from ..tools import actions, faq
from . import guards, templates as t
from .intent import INTENTS_BY_ROLE, KEYWORD_VOCABULARY, detect
from .normalize import normalize
from .slots import N, RequestFlow
from .templates import Choice, Reply

_NUMBER = re.compile(r"(?<!\d)(\d{1,10})(?!\d)")

@dataclass
class Context:
    settings: Settings
    kb: KbIndex
    session: Session
    role: str
    message: str | None = None
    choice: str | None = None
    location: dict | None = None

def run (ctx: Context)-> Reply:
    if ctx.choice:
        reply = _on_choice(ctx)
        
    elif ctx.message and ctx.message.strip():
        reply = _on_message(ctx)
    else:
        reply = t.greeting(ctx.role)
    return _finish(reply, ctx.role)

def _finish(reply: Reply, role: str)-> Reply:
    if reply.flow is None:
        if reply.choices:    
            if not any(c.value == "menu:main" for c in reply.choices):
                reply.choices.append(Choice(t.MAIN_MENU_BUTTON,"menu:main"))
        else:
            reply.choices = t.menu_choices(role)
    
    return reply

def _on_message(ctx: Context)-> Reply:
    s = ctx.session
    if s.flow == "request" and s.step in ("patient_id", "patient_name"):
        hit = guards.check(normalize(ctx.message))
        if hit:
            reply = _guard_reply(ctx, hit)
        else:
            reply = RequestFlow(ctx.settings, s).handle_text(ctx.message)
        reply.log_text = ""
        return reply
    norm , found_digits = guards.strip_identifiers(normalize(ctx.message))    
    if not norm :
        reply = _resume(ctx)
    else:
        reply = _answer_text(ctx, norm , norm)
    
    if found_digits:
        reply.text = f"{t.DIGITS_NOTICE}\n\n{reply.text}"
    reply.log_text = guards.safe_for_log(norm, ctx.kb.vocabulary | KEYWORD_VOCABULARY)
    return reply

def _resume (ctx: Context)-> Reply:
    if ctx.session.flow == "request":
        return RequestFlow(ctx.settings, ctx.session).render()
    if ctx.session.awaiting:
        return Reply (t.ASK_REQUEST_ID, expects_text=True,intent=ctx.session.awaiting, outcome="prompt")
    return Reply(t.EMPTY_MESSAGE, intent="empty",outcome="menu")    

def _approvals_card(role: str) -> list[dict]:
    if role != "treating_doctor":  
        return []
    try:
        return [cards.open_screen(role, "approvals", "افتح شاشة الموافقات")]
    except cards.CardNotAllowed:
        return []

def _answer_text(ctx: Context, norm: str, clean: str) -> Reply:
    s, role = ctx.session, ctx.role
    hit = guards.check(norm)
    if hit:
        return _guard_reply(ctx, hit)
    if s.flow == "request":
        return RequestFlow(ctx.settings, s).handle_text(norm)
    if s.awaiting: 
        m = _NUMBER.search(norm)
        if not m:
            return Reply(t.ASK_REQUEST_ID, expects_text=True, intent=s.awaiting, outcome="prompt")
        intent, s.awaiting = s.awaiting, None
        return actions.query(role, intent, request_id=m.group(1))
    return _dispatch(ctx, detect(role, norm), norm)

def _guard_reply(ctx: Context, hit: str) -> Reply:
    s = ctx.session
    if hit == "emergency":
        s.reset_flow()  
        text = t.EMERGENCY.format(number=ctx.settings.emergency_number, procedure=ctx.settings.emergency_procedure)
        return Reply(text, handoff=True, intent="emergency", outcome="handoff")
    text = t.INJECTION if hit == "injection" else t.APPROVAL
    extra = _approvals_card(ctx.role) if hit == "approval" else []
    if s.flow == "request":  
        reply = RequestFlow(ctx.settings, s).render(text)
        reply.cards = extra + reply.cards
        reply.outcome = f"refused:{hit}"
        return reply
    return Reply(text, cards=extra, intent=hit, outcome=f"refused:{hit}")

def _dispatch(ctx: Context, intent: str, norm: str) -> Reply:
    s, role, settings = ctx.session, ctx.role, ctx.settings
    if intent == "new_request":
        return RequestFlow(settings, s).start()
    if intent in ("status", "offers"):
        m = _NUMBER.search(norm)
        if m:
            return actions.query(role, intent, request_id=m.group(1))
        s.awaiting = intent
        return Reply(t.ASK_REQUEST_ID, expects_text=True, intent=intent, outcome="prompt")
    if intent == "centers":
        return _centers(ctx)
    if intent in ("drafts", "inbox", "stock", "expiry"):
        return actions.query(role, intent)
    if guards.is_medical(norm):
        return Reply(t.MEDICAL, intent="faq", outcome="medical_referral")
    reply = faq.search(ctx.kb, norm)
    if reply.outcome == "handoff" and role not in ("visitor", "other_staff"):
        reply.text = t.UNKNOWN_STAFF
    return reply

def _centers(ctx: Context) -> Reply:
    reply = actions.query(ctx.role, "centers")
    if reply.query and ctx.location:
        reply.query["params"]["location"] = ctx.location
    return reply

def _on_choice(ctx: Context)-> Reply:
    kind, _, arg = ctx.choice.partition(":")
    allowed = INTENTS_BY_ROLE.get(ctx.role, frozenset())
    if kind == "menu":
        return _menu(ctx, arg, allowed)
    if kind == "req":
        return _request_choice(ctx, arg, allowed)
    if kind in ("status", "offers"):
        if kind not in allowed:
            return Reply(t.NOT_ALLOWED, intent=kind, outcome="not_allowed")
        return actions.query(ctx.role, kind, request_id=arg)
    if kind == "faq":
        article = ctx.kb.by_id(arg)
        return faq.article_reply(article) if article else Reply(t.FAQ_NO_ANSWER, intent="faq", outcome="handoff")
    return t.greeting(ctx.role)

def _menu(ctx: Context, name: str, allowed: frozenset[str]) -> Reply:
    s, role, settings = ctx.session, ctx.role, ctx.settings
    if name == "main":
        s.reset_flow()
        return Reply(t.MAIN_MENU_TITLE, t.menu_choices(role), intent="menu", outcome="menu")
    if name == "other":
        return Reply(t.OTHER_PROMPT, t.menu_choices(role), expects_text=True, intent="other", outcome="prompt")
    if name == "faq":
        return faq.question_list(ctx.kb, settings)
    if name not in allowed:
        return Reply(t.NOT_ALLOWED, intent=name, outcome="not_allowed")
    if name == "new_request":
        return RequestFlow(settings, s).start()
    if name in ("status", "offers"):
        s.reset_flow()
        s.awaiting = name
        return Reply(t.ASK_REQUEST_ID, expects_text=True, intent=name, outcome="prompt")
    if name == "centers":
        return _centers(ctx)
    if name in ("drafts", "inbox", "stock", "expiry"):
        return actions.query(role, name)
    return t.greeting(role)

def _request_choice(ctx: Context, arg: str, allowed: frozenset[str]) -> Reply:
    s = ctx.session
    if "new_request" not in allowed:
        return Reply(t.NOT_ALLOWED, intent="new_request", outcome="not_allowed")
    if arg == "cancel":
        s.reset_flow()
        return Reply(N["cancelled"], t.menu_choices(ctx.role), intent="new_request", outcome="cancelled")
    flow = RequestFlow(ctx.settings, s)
    if s.flow != "request": 
        return flow.start(note=t.SESSION_RESTARTED)
    return flow.handle_choice(arg)
