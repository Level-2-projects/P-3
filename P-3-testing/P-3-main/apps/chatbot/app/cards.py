ALLOWED_ACTIONS = ("open_draft","approve_offer","open_screen")
ALLOWED_SCREENS =("approvals","offers","inbox_requests","inventory")

CARDS_BY_ROLE : dict[str, frozenset[str]] = {
    "treating_doctor": frozenset({"open_draft","approve_offer","open_screen"}),
    "ward_nurse": frozenset({"open_draft"}),
    "blood_bank_manager": frozenset({"open_screen"}),
}
class CardNotAllowed(Exception):
    pass

def _bild(role:str, action:str, label:str, params:dict)-> dict:
    
    if action not in ALLOWED_ACTIONS or action not in CARDS_BY_ROLE.get(role, frozenset()):
        raise CardNotAllowed(f"{role} may not be offered {action}")
    return {
        "action": action,
        "label": label,
        "params": params,
    }
def open_draft(role:str,slots:dict)-> dict:
    
    params={
        "component_type": slots["component"],
        "abo": slots["blood_group"][:-1],
        "rh": slots["blood_group"][-1],
        "qtyrequested_requested": slots["quantity"],
        "priority": slots["priority"],
        "source": "assistant",
    }
    if slots.get("indication") is not None:
        params["indication"] = slots["indication"]
        
    if slots.get("patient_national_id"):
        params["patient_national_id"] = slots["patient_national_id"]
        params["patient_name"] = slots["patient_name"]    
        
    return _bild(role,"open_draft","افتح المسودة على شاشة المراجعة",params)

def approve_offer(role:str, offer_id:str,label:str)-> dict:
    return _bild(role,"approve_offer",label,{"offer_id": str(offer_id)})  

def open_screen(role:str, screen:str,label: str, params: dict | None = None)-> dict:
    if screen not in ALLOWED_SCREENS:
        raise CardNotAllowed(f"unknown screen {screen}")
    return _bild(role,"open_screen",label,{"screen": screen, **(params or {})})    