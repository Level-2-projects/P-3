from dataclasses import dataclass , field
from ..data import load

M = load("messages.json")
OPTIONS = load("options.json")

@dataclass
class choice:
    label: str
    value: str

@dataclass
class replay:
    text: str
    choices: list[choice] = field(default_factory=list)
    crads: list[dict] = field(default_factory=list)
    query:dict | None = None
    handoff: bool | None = None
    expects_text: bool = False
    flow: dict | None = None
    intent: str = ""  
    outcome: str = "" 
    log_text: str = ""   

PRIORITY_LABELS = OPTIONS["priorities"]
DEFAULT_COMPONENT = OPTIONS["default_component"]  
DEFAULT_PRIORITY = OPTIONS["default_priority"]

def group_label(abo:str , rh:str)-> str:
    return f"{abo} {'موجب'if rh == '+' else 'سالب'} ({abo}{rh})"

def component_label(setting , code:str)-> str:
    return setting.components.get(code, code)

def menu_choices(role: str)-> replay:
    items = M["menus"].get(role, M["menus"]["visitor"])
    return [choice(label,value) for label, value in items]

def greeting(role: str)-> replay:
    text = M["greeting"].get(role, M["greeting"]["visitor"])
    return replay(text, menu_choices(role), intent="greeting", outcome="menu")