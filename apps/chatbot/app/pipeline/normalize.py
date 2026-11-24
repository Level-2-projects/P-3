import re 
def normalize(text):
    text = text.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩","0123456789"))
    text = re.sub(r"[آإأ]","ا",text)
    text = re.sub(r"[ً-ْـ]", " ", text)
    text = re.sub(r"[^\w\s+-]", " ", text)
    text = text.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")   
    
    
    return " ".join(text.lower().split())