import json
import re
from typing import Any

from ..data import DATA_DIR
from ..settings import Settings
from .index import Article, KbIndex

_SPLIT = re.compile(r"[,،;|\n]+")


def _keywords(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, (list, tuple)):
        return [str(v).strip() for v in value if str(v).strip()]
    return [p.strip() for p in _SPLIT.split(str(value)) if p.strip()]


def article_from_row(row: dict) -> Article | None:
    status = row.get("status")
    if status is not None and str(status).lower() != "published":
        return None 
    question, answer = row.get("question"), row.get("answer")
    if not question or not answer:
        return None
    published = row.get("published_at")
    return Article(
        id=str(row.get("id", question)),
        question=str(question),
        answer=str(answer),
        keywords=_keywords(row.get("keywords") or row.get("alt_questions")),
        source_ref=row.get("source_ref") or row.get("source"),
        published_at=str(published)[:10] if published else None,
    )


def load_articles(path: str | None = None) -> list[Article]:
    with open(path or DATA_DIR / "faq.json", encoding="utf-8") as f:
        rows = json.load(f)
    return [a for a in (article_from_row(r) for r in rows) if a]


class KbProvider:
    

    def __init__(self, settings: Settings, articles: list[Article] | None = None):
        self._settings = settings
        self._articles = articles
        self._index: KbIndex | None = None

    def get(self) -> KbIndex:
        if self._index is None:
            s = self._settings
            articles = self._articles if self._articles is not None else load_articles(s.kb_json_path)
            self._index = KbIndex(articles, s.kb_min_score, s.kb_min_margin, s.kb_suggestions)
        return self._index
