import re
from ..session import Session
from ..settings import Settings
from ..cards import open_draft
from ..data import load
from . import templates as t
from . import validators as v
from .templates import Choice, Reply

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


_BACK = {"group": "component", "quantity": "group", "priority": "quantity",
         "patient_id": "priority", "patient_name": "patient_id",
         "details": "priority", "indication": "details"}

_STEP_OF_SLOT = {"component": "component", "blood_group": "group", "quantity": "quantity",
                 "priority": "priority", "patient_national_id": "patient_id",
                 "patient_name": "patient_name"}

_EDIT_FIELDS = tuple((label, field) for label, field in FLOW["edit_fields"])

class RequestFlow :
    def __init__(self,settings:Settings, session:Session):
        self.settings = settings
        self.s = session

    def _complete(self) -> bool:
        return not v.missing_request_slots(self.s.slots, self.s.role)
    def render(self, note: str = "") -> Reply:
        if self.s.step in ("confirm", "details", "indication") and not self._complete():
            self.s.editing = False
            self.s.step = self._next_step()  
        step = self.s.step
        text, choices, expects_text, extra_cards = getattr(self, f"_view_{step}")()
        if note:
            text = f"{note}\n\n{text}"
        if step not in ("component", "confirm", "edit") and step in _BACK:
            choices.append(Choice(B["back"], "req:back"))
        if step == "edit":
            choices.append(Choice(B["back_to_summary"], "req:summary"))
        choices.append(Choice(B["cancel"], "req:cancel"))
        n, total = self._step_no(step)
        flow = {"name": "request", "step": step, "step_no": n, "steps_total": total}
        return Reply(text, choices, extra_cards, expects_text=expects_text, flow=flow,
                     intent="new_request", outcome=f"flow:{step}") 
        
    def _next_step(self) -> str:
        if self.s.editing and self.s.step not in ("details", "indication"):
            self.s.editing = False
            return "confirm"
        missing = v.missing_request_slots(self.s.slots, self.s.role)
        if missing:
            return _STEP_OF_SLOT[missing[0]]
        return "confirm" if self.s.details_seen else "details"
              
    def start(self, note: str = "")-> Reply:
        self.s.reset_flow()
        self.s.flow = "request"
        self.s.step = "component"
        return self.render(note)
    
    def handle_choice(self, arg: str)-> Reply :
        key, _, val = arg.partition("=")
        err: str | None = None
        if key == "component":
            err = self._set("component",val)
        elif key == "group":
            err = self._set("blood_group",val)
        elif key == "qtyrequested":
            err = self._set("quantity", val)
        elif key == "qtyrequested_page":
            self.s.qtyrequested_page = max(1, int(val)) if val.isdigit() else 1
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
            self.s.step = self._back_step()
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
          
    def handle_text(self, text: str = "") -> Reply:
        if self.s.step == "patient_id":
            value, err = v.validate_national_id(text)
            if err:
                return self.render(err)
            self.s.slots["patient_national_id"] = value
        elif self.s.step == "patient_name":
            value, err = v.validate_patient_name(text)
            if err:
                return self.render(err)
            self.s.slots["patient_name"] = value
        else:
            return self.render(N["not_understood"])
        self.s.step = self._next_step()
        return self.render()

    def _back_step(self) -> str:
        if self.s.step == "details" and self.s.role == "treating_doctor":
            return "patient_name"
        return _BACK.get(self.s.step, "component")

    def _step_no(self, step: str):
        order = ["component", "group", "quantity", "priority"]
        if self.s.role == "treating_doctor":
            order += ["patient_id", "patient_name"]
        order.append("details")
        key = {"indication": "details", "confirm": "details", "edit": "details"}.get(step, step)
        return order.index(key) + 1, len(order) 
    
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
    def _details_choice(self, val: str)-> Reply:
        if val == "skip":
            self.s.details_seen = True
            self.s.editing = False
            self.s.step = "confirm"
        elif val == "indication":
            self.s.step = val
        return self.render()
    def _edit(self, field: str) -> Reply:
        if not field:
            self.s.step = "edit"
            return self.render()
        step = {"component": "component", "group": "group", "quantity": "quantity",
                "priority": "priority", "details": "details",
                "patient_id": "patient_id", "patient_name": "patient_name"}.get(field)
        if step is None:
            return self.render(N["unknown_choice"])
        self.s.editing = True
        self.s.step = step
        return self.render()
    
    def _progress(self, step: str)-> str:
        n, total = self._step_no(step)
        return FLOW["progress"].format(n=n, total=total)
    
    def _view_component(self):
        current = self.s.slots.get("component")
        choices = []
        for code , label in self.settings.components.items():
            tag = B["default_tag"] if code == t.DEFAULT_COMPONENT else ""
            mark = "✔ " if code == current else ""
            choices.append(Choice(f"{mark}{label}{tag}", f"req:component={code}"))
        return self._progress("component") + Q["component"] , choices, False , []
    
    def _view_group(self):
        current = self.s.slots.get("blood_group")
        choices = []
        for g in GROUP_ORDER:
            mark = "✔ " if g == current else ""
            choices.append(Choice(f"{mark}{t.group_label(g[:-1], g[-1])}", f"req:group={g}"))
        return self._progress("group") + Q["group"], choices, False, []

    def _view_quantity(self):
        size = self.settings.quantity_page_size
        cap = self.settings.quantity_max or self.settings.quantity_ui_cap
        first = self.settings.quantity_min + (self.s.qtyrequested_page - 1) * size
        last = min(first + size -1 , cap)
        current = self.s.slots.get("quantity")
        choices = []
        for n in range(first, last+1):
            mark = "✔ " if n == current else ""
            choices.append(Choice(f"{mark}{n}", f"req:qtyrequested={n}"))
        if self.s.qtyrequested_page > 1:
            choices.append(Choice(B["less"], f"req:qtyrequested_page={self.s.qtyrequested_page - 1}"))
        if last < cap:
            choices.append(Choice(B["more"], f"req:qtyrequested_page={self.s.qtyrequested_page + 1}"))
        text = self._progress("quantity") + Q["quantity"]
        return text, choices, False, []
   
    def _view_priority(self):
        current = self.s.slots.get("priority")
        choices = []
        for code, label in t.PRIORITY_LABELS.items():
            tag = B["default_tag"] if code == t.DEFAULT_PRIORITY else ""
            mark = "✔ " if code == current else ""
            choices.append(Choice(f"{mark}{label}{tag}", f"req:priority={code}"))
        return self._progress("priority") + Q["priority"], choices, False, []
    def _view_patient_id(self):
        return self._progress("patient_id") + Q["patient_id"], [], True, []

    def _view_patient_name(self):
        return self._progress("patient_name") + Q["patient_name"], [], True, []
    
    def _view_details(self):
        added = self._optional_lines()
        text = self._progress("details") + Q["details"]
        if added:
            text += "\n" + "\n".join(added)
        choices = [
            Choice(B["continue"], "req:details=skip"),
            Choice(B["indication"], "req:details=indication"),
        ]
        return text, choices, False, []

    def _view_indication(self):
        choices = [Choice(label, f"req:indication={code}") for code, label in self.settings.indications.items()]
        choices.append(Choice(B["skip"], "req:indication=skip"))
        return Q["indication"], choices, False, []

    def _view_edit(self):
        choices = [Choice(label, f"req:edit={field}") for label, field in _EDIT_FIELDS
           if self.s.role == "treating_doctor" or not field.startswith("patient")]
        return Q["edit"], choices, False, []

    def _view_confirm(self):
        sl = self.s.slots
        lines = [
            SUM["title"],
            f"• {SUM['component']}: {t.component_label(self.settings, sl['component'])}",
            f"• {SUM['group']}: {t.group_label(sl['blood_group'][:-1], sl['blood_group'][-1])}",
            f"• {SUM['quantity']}: {sl['quantity']}",
            f"• {SUM['priority']}: {t.PRIORITY_LABELS[sl['priority']]}",
            *self._patient_lines(),
            *self._optional_lines(),
            "",
            SUM["note"],
            SUM["card_hint"],
        ]
        choices = [Choice(B["edit"], "req:edit"), Choice(B["new_request"], "menu:new_request"),
                   Choice(B["main_menu"], "menu:main")]
        return "\n".join(lines), choices, False, [open_draft(self.s.role, sl)]
    def _patient_lines(self) -> list[str]:
        sl = self.s.slots
        if not sl.get("patient_national_id"):
            return []
        masked = "*" * 10 + sl["patient_national_id"][-4:]
        return [f"• {SUM['patient_name']}: {sl['patient_name']}", f"• {SUM['patient_id']}: {masked}"]
    
    def _optional_lines(self) -> list[str]:
        sl = self.s.slots
        out = []
        if sl.get("indication"):
            out.append(f"• {SUM['indication']}: {self.settings.indications[sl['indication']]}")
        return out
         