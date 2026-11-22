import re 
def normalize_text(text):
    text = re.sub(r"[\u064B-\u0652]","",text)
    text = re.sub(r"[آإأ]","ا",text)
    text = re.sub(r"[ً-ْـ]", "", text)
    text = re.sub(r"[^\w\s+-]", " ", text)
    text = text.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")   
    text = text.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩","0123456789"))
    
    return " ".join(text.lower().split())