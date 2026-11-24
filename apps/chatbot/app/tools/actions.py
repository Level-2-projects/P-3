from ..pipeline import templates as t
from ..pipeline.intent import INTENTS_BY_ROLE
from ..pipeline.templates import reply

TOOL_OF_INTENT = {
    "status": "request.status",
    "offers": "offers.summary",
    "drafts": "drafts.pending",
    "inbox": "inbox.requests",
    "stock": "stock.summary",
    "expiry": "expiry.list",
    "centers": "centers.nearest",
}

def query (role: str, intent: str, **params)-> reply:
    if intent not in INTENTS_BY_ROLE.get(role, frozenset()):
        return reply(t.NOT_ALLOWED, intent=intent, outcome="not_allowed")
    text = t.M["query_text"][intent].format(**params)
    return reply(text, query={"tool":TOOL_OF_INTENT[intent], "params":params}, intent=intent,outcome="query")
