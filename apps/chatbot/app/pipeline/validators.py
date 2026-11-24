from ..settings import Settings
from .templates import M, OPTIONS

REQUIRED_REQUEST_SLOTS = ("component","blood_group","quantity","priority")
ALLOWED_GROUPS = set(OPTIONS["blood_groups"])
ALLOWED_PRIORITIES = set(OPTIONS["priorities"])
ERROR_MESSAGES = M["errors"]

def missing_request_slots(slots: dict) -> list[str]:
    return [name for name in REQUIRED_REQUEST_SLOTS if slots.get(name) is None]

def validate_request_slots(slots: dict, settings: Settings) -> str | None:
   if slots.get("component") is not None and slots["component"] not in settings.components:
       return ERROR_MESSAGES["component"]
   if slots.get("blood_group") is not None and slots["blood_group"] not in ALLOWED_GROUPS:
       return ERROR_MESSAGES["blood_group"]
   if slots.get("priority") is not None and slots["priority"] not in ALLOWED_PRIORITIES:
       return ERROR_MESSAGES["priority"]
   if slots.get("quantity") is not None:
       try:
            quantity = int(slots["quantity"])
       except (TypeError, ValueError):
            return ERROR_MESSAGES["quantity_number"]
       low , high = settings.quantity_min, settings.quantity_max
       if quantity < low or (high is not None and quantity > high):
            return ERROR_MESSAGES["quantity_range"].format(min=low, max=high) if high is not None else ERROR_MESSAGES["quantity_min"].format(min=low) 
   return None

def validate_indication(code: str, settings: Settings):
    if code in settings.indications:
        return code , None
    return None ,  ERROR_MESSAGES["indication"]