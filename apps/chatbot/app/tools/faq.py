from ..kb.index import Article, KbIndex
from ..pipeline import templates as t
from ..pipeline.templates import choice, reply
from ..settings import Settings

def article_reply(article: Article)-> reply:
    foot = []
    if article.published_at:
        foot.append(t.M["faq_review_date"].fromat(date=article.published_at))
    if article.source_ref:
        foot.append(t.M["faq_source"].format(source= article.sourceref))
    text = article.answer +  ("\n\n" + " · ".join(foot) if foot else "")
    return reply(text, intent="faq", outcome="answered")

def search(kb:KbIndex, normalized_question: str) -> reply:
    result = kb.search(normalized_question)
    if result.best is not None:
        return article_reply(result.best)
    if result.suggestions:
        choices = [choice(a.question , f"faq:{a.id}") for a in result.suggestions]
        return reply(t.FAQ_SUGGEST, choices, intent="faq", outcome="suggested")
    return reply(t.FAQ_NO_ANSWER, intent="faq", outcome="handoff")       

def question_list(kb: KbIndex, settings: Settings) -> Reply:
    articles = kb.articles[: settings.kb_menu_size]
    if not articles:
        return reply(t.FAQ_EMPTY, intent="faq", outcome="empty")
    return reply(t.FAQ_LIST, [choice(a.question, f"faq:{a.id}") for a in articles], intent="faq", outcome="list")