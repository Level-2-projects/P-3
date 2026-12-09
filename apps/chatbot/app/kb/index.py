import re
from dataclasses import dataclass, field
from ..data import load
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

def _load_synonyms() -> list[tuple[str, str]]:
    try:
        raw = load("synonyms.json")
    except FileNotFoundError:
        return []
    pairs = []
    for main, variants in raw.items():
        m = normalize(main)
        for v in variants:
            v = normalize(v)
            if v and v != m:
                pairs.append((v, m))
    pairs.sort(key=lambda p: len(p[0]), reverse=True)  # الجمل الطويلة الأول
    return pairs

def apply_synonyms(text: str, pairs: list[tuple[str, str]]) -> str:
    text = f" {text} "
    for variant, main in pairs:
        text = re.sub(rf"(?<=\s)(?:ال)?{re.escape(variant)}(?=\s)", main, text)
    return " ".join(text.split())

class KbIndex:
    def __init__(self, articles: list[Article], min_score: float = 0.35, min_margin: float = 0.08, suggestions: int = 3):
        self.articles = articles
        self._synonyms = _load_synonyms()
        self.min_score = min_score
        self.min_margin = min_margin
        self.suggestion_count = suggestions
        self._by_id = {a.id: a for a in articles}
        self._phrases: list[str] = []
        self._owner: list[int] = []
        
        for i , art in enumerate(articles):
            for phrase in [art.question, *art.keywords]:
                text = apply_synonyms(normalize(phrase), self._synonyms)
                if text :
                    self._phrases.append(text)
                    self._owner.append(i)
        self.vocabulary: set[str] = {w for p in self._phrases for w in p.split()}
        self.vocabulary |= {w for v, _ in self._synonyms for w in v.split()}
        self._vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4), sublinear_tf=True, preprocessor=_prepare)
        self._matrix = self._vectorizer.fit_transform(self._phrases) if self._phrases else None
    def by_id (self, article_id: str)-> Article | None:
        return self._by_id.get(str(article_id))
                
    def search(self, normalized_query: str)-> SearchResult:
        normalized_query = apply_synonyms(normalized_query, self._synonyms)
        if self._matrix is None or not normalized_query:
            return SearchResult(None, 0.0, 0.0, [])
        scores = cosine_similarity(self._vectorizer.transform([normalized_query]), self._matrix)[0]   
        per_article: dict[int, float] = {}
        for i ,s in zip(self._owner, scores):
              per_article[i] = max(float(s), per_article.get(i, 0.0))
        ranked = sorted(per_article.items(), key=lambda kv: kv[1], reverse=True)
        suggestions = [self.articles[i] for i, s in ranked[: self.suggestion_count]
                       if s > 0.1 and self._shares_word(normalized_query, i)]  # مفيش اقتراح مالوش علاقة
        best_i, best = ranked[0]
        second = ranked[1][1] if len(ranked) > 1 else 0.0
        margin = best - second
        ok = best >= self.min_score and margin >= self.min_margin and self._shares_word(normalized_query, best_i)
        return SearchResult(self.articles[best_i] if ok else None, best, margin, suggestions)

    def _shares_word(self, normalized_query: str, article_idx: int) -> bool:
        query_words = _content_words(normalized_query)
        return any(i == article_idx and query_words & _content_words(p) for i, p in zip(self._owner, self._phrases))
        
        
              