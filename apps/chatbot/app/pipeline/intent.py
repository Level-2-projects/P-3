import re
from . import slots
ROLES = ("visitor","treating_doctor","ward_nurse","blood_bank_manager","other_staff")
_ROLE_ALIASES = {
    "visitor": "visitor",
    "guest": "visitor",
    "treating_doctor": "treating_doctor",
    "ward_nurse": "ward_nurse",
    "blood_bank_manager": "blood_bank_manager",
    "bank_manager": "blood_bank_manager",
    "bb_manager": "blood_bank_manager",
    "manager": "blood_bank_manager",
}

def normalize_role(raw:str | None)-> str:
    if not raw:
        return "visitor"
    return _ROLE_ALIASES.get(str(raw).strip().lower(), "other_staff")

INTENTS_BY_ROLE: dict[str, frozenset[str]] = {
    "visitor": frozenset({"faq", "centers"}),
    "other_staff": frozenset({"faq", "centers"}),
    "treating_doctor": frozenset({"new_request", "status", "offers", "drafts", "faq", "centers"}),
    "ward_nurse": frozenset({"new_request", "status", "offers", "faq", "centers"}),
    "blood_bank_manager": frozenset({"inbox", "stock", "expiry", "faq", "centers"}),
}

_PATTERNS: tuple[tuple[str, re.Pattern], ...] = (
("centers", re.compile(r"اقرب مركز|مراكز|مكان (?:ال)?تبرع|فين (?:اتبرع|المركز)|nearest|donation (?:center|centre)|where (?:can|do) i donate")),    ("offers", re.compile(r"مين رد|ردود|عروض|رد (?:عليا|على)|replied|offers")),
    ("status", re.compile(r"حاله|status|فين الطلب|متابعه|طلب \d|request \d")),
    ("drafts", re.compile(r"مسودات|مسوده|drafts?")),
    ("expiry", re.compile(r"ينتهي|قارب|صلاحيه|expir")),
    ("stock", re.compile(r"مخزون|stock|inventory")),
    ("inbox", re.compile(r"طلبات (?:جديده|واصله|وارده)|جديد|وارد|inbox|new requests|incoming")),
    ("new_request", re.compile(r"محتاج|عايز دم|اطلب|طلب دم|كيس|اكياس|وحده|وحدات|\bunits?\b|\bbags?\b|need blood|blood request|new request")),
)
_WHERE = re.compile(r"(?<!\S)(?:ال)?(?:فين|وين|اروح|روح|رايح|اتجه|مكان|اماكن|عنوان|موقع|فرع|فروع|مركز|مراكز|قريب|اقرب|مستشفي|مستشفيات|nearest|where|location|address)(?!\S)")
_DONATE = re.compile(r"تبرع|ادي دم|اديه دمي|اهدي|اسحب|بنك (?:ال)?دم|بنوك (?:ال)?دم|donat|give blood")
_CENTERS_STRONG = re.compile(r"اقرب مركز|مراكز التبرع|nearest|donation (?:center|centre)")

def _is_centers(normalized: str) -> bool:
    if _CENTERS_STRONG.search(normalized):
        return True
    return bool(_WHERE.search(normalized) and _DONATE.search(normalized))

def detect(role:str , normalized: str)-> str :
    allowed = INTENTS_BY_ROLE.get(role, INTENTS_BY_ROLE["visitor"])
    if "new_request" in allowed:
        found = slots.extract(normalized)
        if "abo" in found or "priority" in found or ("quantity" in found and "component" in found):
            return "new_request"
    if "centers" in allowed and _is_centers(normalized):
        return "centers"     
    for intent , pattern in _PATTERNS:
        if intent in allowed and pattern.search(normalized):
            return intent
    return "faq"

KEYWORD_VOCABULARY = frozenset(
    "حاله status طلب request مين رد عروض offers مسودات drafts مخزون stock ينتهي قارب صلاحيه expiry "
    "جديد وارد inbox new requests محتاج كيس اكياس وحده وحدات units bags مراكز اقرب مركز تبرع".split()
)
   