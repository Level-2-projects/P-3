import re 
def normalize_text(text):
    text = re.sub(r"[\u064B-\u0652]","",text)
    text = re.sub(r"[آإأ]","ا",text)
    text = text.replace("ي","ى").replace("ه","ة")
    text = text.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩","0123456789"))
    
    return text.strip().lower()