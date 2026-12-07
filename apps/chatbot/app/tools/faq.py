from ..kb.index import Article, KbIndex
from ..pipeline import templates as t
from ..pipeline.templates import Choice, Reply
from ..settings import Settings

def article_reply(article: Article)-> Reply:
    foot = []
    if article.published_at:
        foot.append(t.M["faq_review_date"].format(date=article.published_at))
    if article.source_ref:
        foot.append(t.M["faq_source"].format(source= article.source_ref))
    text = article.answer +  ("\n\n" + " · ".join(foot) if foot else "")
    return Reply(text, intent="faq", outcome="answered")

def search(kb:KbIndex, normalized_question: str) -> Reply:
    result = kb.search(normalized_question)
    if result.best is not None:
        return article_reply(result.best)
    if result.suggestions:
        choices = [Choice(a.question , f"faq:{a.id}") for a in result.suggestions]
        return Reply(t.FAQ_SUGGEST, choices, intent="faq", outcome="suggested")
    return Reply(t.FAQ_NO_ANSWER, intent="faq", outcome="handoff")       

def question_list(kb: KbIndex, settings: Settings) -> Reply:
    articles = kb.articles[: settings.kb_menu_size]
    if not articles:
        return Reply(t.FAQ_EMPTY, intent="faq", outcome="empty")
    return Reply(t.FAQ_LIST, [Choice(a.question, f"faq:{a.id}") for a in articles], intent="faq", outcome="list")