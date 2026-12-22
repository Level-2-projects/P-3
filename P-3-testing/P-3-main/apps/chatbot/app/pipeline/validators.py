from ..settings import Settings
from .templates import M, OPTIONS
from .normalize import normalize
import re


REQUIRED_REQUEST_SLOTS = ("component","blood_group","quantity","priority")
PATIENT_SLOTS = ("patient_national_id", "patient_name")
ALLOWED_GROUPS = set(OPTIONS["blood_groups"])
ALLOWED_PRIORITIES = set(OPTIONS["priorities"])
ERROR_MESSAGES = M["errors"]

def required_slots(role: str = "") -> tuple:
    if role == "treating_doctor":
        return REQUIRED_REQUEST_SLOTS + PATIENT_SLOTS
    return REQUIRED_REQUEST_SLOTS

def missing_request_slots(slots: dict, role: str = "") -> list[str]:
    return [name for name in required_slots(role) if slots.get(name) is None]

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

def validate_national_id(text: str):
    digits = normalize(text).replace(" ", "").replace("-", "")
    if digits.isdigit() and len(digits) == 14:
        return digits, None
    return None, ERROR_MESSAGES["national_id"]

def validate_patient_name(text: str):
    name = " ".join(text.split())
    if re.fullmatch(r"[ء-يa-zA-Z ]{3,60}", name) and len(name.split()) >= 2:
        return name, None
    return None, ERROR_MESSAGES["patient_name"]