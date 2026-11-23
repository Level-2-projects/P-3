import re
from ..session import Session
from ..settings import Settings
from ..cards import open_draft
from ..data import load
from . import templates as t
from . import validators as v
from .templates import choice, reply

FLOW = load("request_flow.json")
Q = FLOW["questions"]
B = FLOW["buttons"]
N = FLOW["notes"]
SUM = FLOW["summary"]
GROUP_ORDER = tuple(load("options.json")["blood_groups"])

_COMPONENT_WORDS = {
    "red_cells": ("كرات حمراء", "كريات حمراء", "كرات دم حمراء", "red cell", "rbc", "packed"),
    "plasma": ("بلازما", "plasma", "ffp"),
    "platelets": ("صفائح", "platelet"),
}
_GROUP = re.compile(r"(?<![a-z0-9])(ab|a|b|o)\s*(\+|-|positive|negative|pos\b|neg\b|موجب|سالب)")
_QTY_DIGITS = re.compile(r"(?<!\d)(\d{1,3})(?!\d)")
_NUMBER_WORDS = {
    "كيس": 1, "وحده": 1, "واحد": 1, "كيسين": 2, "وحدتين": 2, "وحدتان": 2, "اتنين": 2, "اثنين": 2,
    "ثلاث": 3, "ثلاثه": 3, "تلات": 3, "تلاته": 3, "اربع": 4, "اربعه": 4, "خمس": 5, "خمسه": 5,
    "ست": 6, "سته": 6, "سبع": 7, "سبعه": 7, "تمان": 8, "ثمان": 8, "تمانيه": 8, "ثمانيه": 8,
    "تسع": 9, "تسعه": 9, "عشر": 10, "عشره": 10,
}
_PRIORITY = (
    ("emergency", re.compile(r"emergency|طواري|اسعاف|فوري|حرج")),  # patterns match normalized text, so ئ is written ي
    ("urgent", re.compile(r"urgent|مستعجل|عاجل|ضروري")),
    ("routine", re.compile(r"routine|عادي|روتين")),
)

def extract(normalized: str)-> dict:
    found: dict = {}
    for code , words in _COMPONENT_WORDS.items():
        if any(w in normalized for w in words):
            found["component"] = code 
            break
    m = _GROUP.search(normalized)
    if m :
        found["abo"] = m.group(1).upper()
        found["rh"] = "+" if m.group(2).strip() in ("+", "positive", "pos", "موجب") else "-"
    digits = _QTY_DIGITS.search(normalized)
    if digits:
        found["quantity"] = int (digits.group(1))
    else:
        for token in normalized.split():
            if token in _NUMBER_WORDS:
               found["quantity"] = _NUMBER_WORDS[token]
               break         
    for code , pattern in _PRIORITY:
        if pattern.search(normalized):
            found["priority"] = code
            break
    return found

_STEP_NO = {"component": 1, "group": 2, "quantity": 3, "priority": 4,
            "details": 5, "indication": 5, "confirm": 5, "edit": 5}
_STEPS_TOTAL = 5
_BACK = {"group": "component", "quantity": "group", "priority": "quantity",
         "details": "priority", "indication": "details"}
_STEP_OF_SLOT = {"component": "component", "blood_group": "group", "quantity": "quantity", "priority": "priority"}
_EDIT_FIELDS = tuple((label, field) for label, field in FLOW["edit_fields"])

class RequestFlow :
    def __init__(self,settings:Settings, session:Session):
        self.settings = settings
        self.s = session
        
    def start(self, note: str = "")-> reply:
        self.s.reset_flow()
        self.s.flow = "request"
        self.s.step = "component"
        return self.render(note)
    
    def handle_choice(self, arg: str)-> reply :
        key, _, val = arg.partition("=")
        err: str | None = None
        if key == "component":
            err == self._set("component",val)
        elif key == "group":
            err = self._set("blood_group",val)
        elif key == "qty":
            self.s.qty_page = max(1, int(val)) if val.isdigit() else 1
            self.s.step = "quantity"
            return self.render()
        elif key == "priority":
            err = self._set("priority", val)
        elif key == "indication":
            err = self._set_indication(val)
        elif key == "details":
            return self._details_choice(val)
        elif key == "edit":
            return self._edit(val)
        elif key == "back":
            self.s.editing = False
            self.s.step = _BACK.get(self.s.step, "component")
            return self.render()
        elif key == "summary":
            self.s.editing = False
            self.s.step = "confirm"
            return self.render()  
        else:
            err = N["unknown_choice"]
        if err:
            return self.render(err)
        self.s.step = self._next_step()
        return self.render()
          
    def handle_text(self)-> reply:
        return self.render(N["not-understood"]) 
    
    def _set(self, name: str, value):
        if name == "quantity" and str(value).isdigit():
            value = int(value)
        self.s.slots[name] = value
        err = v.validate_request_slots(self.s.slots,self.settings)
        if err:
            self.s.slots.pop(name)
        return err
    def _set_indication(self, code:str):
        if code == "skip":
            return None
        value, err = v.validate_indication(code, self.settings)
        if not err:
            self.s.slots["indication"] = value
            self.s.step = "details"
        return err       
    def _details_choice(self, val: str)-> reply:
        if val == "skip":
            self.s.details_seen = True
            self.s.editing = False
            self.s.step = "confirm"
        elif val == "indication":
            self.s.step = val
        return self.render()
    def _edit(self, field: str) -> reply:
        if not field:
            self.step = "edit"
            return self.render()
        step = {"component": "component", "group": "group", "quantity": "quantity",
                "priority": "priority", "details": "details"}.get(field)
        if step is None:
            return self.render(N["unknown_choice"])
        self.s.editing = True
        self.s.step = step
        return self.render()