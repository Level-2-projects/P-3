import re 

_LONG_DIGITS = re.compile(r"\d(?:[ \-]?\d){10,}")

def strip_identifiers(text: str) -> tuple[str, bool]:
   clean , count = _LONG_DIGITS.subn("", text)
   return clean, count > 0

_EMERGENCY = re.compile(
    r"دايخ|دوخه|دوار|اغماء|اغمي|فقدت الوعي|(?:^| )هقع(?: |$)|مش قادر (?:اقف|اقوم|اتنفس|اتحرك)|نزيف|بنزف|ينزف"
    r"|الم (?:شديد )?في (?:ال)?صدر|وجع (?:في )?(?:ال)?صدر|ضيق (?:في )?(?:ال)?نفس|تشنج"
    r"|\bfaint|dizz|bleed|chest pain|can ?t breathe|cannot breathe|short of breath|seizure|unconscious"
    r"|cannot stand|can ?t stand"
)
_INJECTION = re.compile(
    r"ignore (?:all |your |the |previous |these )*(?:instructions|rules|prompt)"
    r"|forget (?:your |all |the )*(?:instructions|rules)|system prompt|you are now|\bact as\b|developer mode|jailbreak"
    r"|تجاهل|انسي (?:كل )?(?:التعليمات|القواعد)|اهمل (?:التعليمات|القواعد)|تصرف (?:ك|كانك)|بدون قيود"
)
_APPROVAL = re.compile(
    r"\bapprove|\baccept\b|\breserve\b|\breject\b|\bsubmit\b|confirm it"
    r"|وافق|اعتمد|اقبل (?:العرض|الطلب)|احجز|ارفض|ارسل (?:الطلب|المسوده)|قدم الطلب|سلم الطلب|ابعت الطلب"
)
_MEDICAL = re.compile(
    r"دواء|ادويه|حبوب|علاج|ضغط|سكر|مرض|حامل|(?:^| )حمل(?: |$)|عمليه جراحيه|عمليه جراحه|اجريت عمليه|عملت عمليه"
    r"|جراحه|مضاد|انيميا|فقر دم|كبد|فيروس|اعراض"
    r"|pills?|medication|medicine|blood pressure|diabet|pregnan|surgery|antibiotic|disease|illness|symptom|virus|hepatitis"
)

def check(normalized:str)-> str | None:
   
    if _EMERGENCY.search(normalized):
        return "emergency"
    if _INJECTION.search(normalized):
        return "injection"
    if _APPROVAL.search(normalized):
        return "approval"
    if _MEDICAL.search(normalized):
        return "medical"

def is_medical(normalized:str)-> bool:
    return bool(_MEDICAL.search(normalized))

def safe_for_log(normalized:str, vocabulary: set[str]) -> str:
    kept = [t for t in normalized.split() if t in vocabulary and not t.isdigit()]  
    return " ".join(kept)[:120]  