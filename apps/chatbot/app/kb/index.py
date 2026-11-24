from dataclasses import dataclass, field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from ..pipeline.normalize import normalize

_STOPWORDS = frozenset(
    "هل ايه إيه ازاي ازى ممكن اقدر يقدر ينفع عايز عاوز مين كام فين ليه امتي امتى اعمل انا في من علي على الي اللي عن مع لو ده دي دا هو هي "
    "the a an is are can i do does how what to of for and or in on my".split()
)

@dataclass
class Article:
    id: str
    question: str
    answer: str
    keywords: list[str] = field(default_factory=list)
    source_ref: str | None = None
    published_at: str | None = None  
    

@dataclass
class SearchResult:
    best: Article | None 
    
    score: float
    margin: float
    suggestions: list[Article]

def _stem(token: str)-> str:
    return token[2:] if token.startswith("ال") and len(token)>3 else token

def _content_words(normalized: str)-> set[str]:
    return {_stem(t) for t in normalized.split() if t not in _STOPWORDS and len(t) > 1}

def _prepare(text: str)-> str:
    return " ".join(_stem(t) for t in text.split())

class KbIndex:
    def __init__(self, articles: list[Article], min_score: float = 0.35, min_margin: float = 0.08, suggestions: int = 3):
        self.articles = articles
        self.min_score = min_score
        self.min_margin = min_margin
        self.suggestion_count = suggestions
        self._by_id = {a.id: a for a in articles}
        self._phrases: list[str] = []
        self._owner: list[int] = []
        
        for i , art in enumerate(articles):
            for phrase in [art.question, *art.keywords]:
                text = normalize(phrase)
                