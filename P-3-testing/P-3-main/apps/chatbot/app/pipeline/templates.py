from dataclasses import dataclass , field
from ..data import load

M = load("messages.json")
OPTIONS = load("options.json")

@dataclass
class Choice:
    label: str
    value: str

@dataclass
class Reply:
    text: str
    choices: list[Choice] = field(default_factory=list)
    cards: list[dict] = field(default_factory=list)
    query:dict | None = None
    handoff: bool = False
    expects_text: bool = False
    flow: dict | None = None
    intent: str = ""  
    outcome: str = "" 
    log_text: str = ""   

PRIORITY_LABELS = OPTIONS["priorities"]
DEFAULT_COMPONENT = OPTIONS["default_component"]  
DEFAULT_PRIORITY = OPTIONS["default_priority"]

def group_label(abo: str, rh: str) -> str:
    sign = "موجب" if rh in ("+", "POSITIVE", "positive") else "سالب"
    return f"{abo} {sign} ({abo}{rh})"

def component_label(setting , code:str)-> str:
    return setting.components.get(code, code)

def menu_choices(role: str)-> list[Choice]:
    items = M["menus"].get(role, M["menus"]["visitor"])
    return [Choice(label,value) for label, value in items]

def greeting(role: str)-> Reply:
    text = M["greetings"].get(role, M["greetings"]["visitor"])
    return Reply(text, menu_choices(role), intent="greeting", outcome="menu")

DIGITS_NOTICE = M["digits_notice"]
EMERGENCY = M["emergency"]
INJECTION = M["injection"]
APPROVAL = M["approval"]
MEDICAL = M["medical"]
NOT_ALLOWED = M["not_allowed"]
OTHER_PROMPT = M["other_prompt"]
UNKNOWN_STAFF = M["unknown_staff"]
EMPTY_MESSAGE = M["empty_message"]
SESSION_RESTARTED = M["session_restarted"]
ASK_REQUEST_ID = M["ask_request_id"]
MAIN_MENU_TITLE = M["main_menu_title"]
MAIN_MENU_BUTTON = M["main_menu_button"]

FAQ_NO_ANSWER = M["faq_no_answer"]
FAQ_SUGGEST = M["faq_suggest"]
FAQ_EMPTY = M["faq_empty"]
FAQ_LIST = M["faq_list"]