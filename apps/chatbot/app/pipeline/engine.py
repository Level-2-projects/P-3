import re
from dataclasses import dataclass

from .. import cards
# from ..kb.index import KbIndex
from ..session import Session
from ..settings import Settings
from ..tools import actions, faq
from . import guards, templates as t
from .intent import INTENTS_BY_ROLE, KEYWORD_VOCABULARY, detect
from .normalize import normalize
from .slots import N, RequestFlow
from .templates import Choice, Reply

_NUMBER = re.compile(r"(?<!\d)(\d{1,10})(?!\d)")