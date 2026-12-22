import threading
import time
from dataclasses import dataclass , field
from typing import Callable

@dataclass
class Session:
    id: str
    role: str
    last_seen: float
    flow: str | None = None  
    step: str = "component"
    slots: dict = field(default_factory=dict)
    editing: bool = False  
    details_seen: bool = False 
    qtyrequested_page: int = 1
    awaiting: str | None = None 
    
    def reset_flow(self):
        self.flow = None
        self.step = "component"
        self.slots = {}
        self.editing = False
        self.details_seen = False
        self.qtyrequested_page = 1
        self.awaiting = None

class SessionStore:
    def __init__(self, ttl_seconds: int, max_count: int, clock: Callable[[], float] = time.monotonic):
        self._ttl = ttl_seconds
        self._max_count = max_count
        self._items: dict[str, Session] = {}
        self._lock = threading.Lock()
        self._clock = clock
    
    def get(self, session_id: str, role: str) -> Session: 
        now = self._clock()
        with self._lock:
            self._purge(now)
            s = self._items.get(session_id)
            if s is None or s.role != role:
                if s is None and len(self._items) >= self._max_count:
                    self._evict_oldest()
                s = Session(id=session_id, role=role, last_seen=now)
                self._items[session_id] = s
            
            s.last_seen = now
            return s
            
    def drop(self, session_id: str)->None:
        with self._lock:
            self._items.pop(session_id, None)

    def __len__(self) -> int:
        
            return len(self._items)

    def _purge(self, now: float) -> None:
        dead = [k for k, v in self._items.items() if now - v.last_seen > self._ttl]
        for k in dead:
            del self._items[k]

    def _evict_oldest(self) -> None:
        oldest = min(self._items.values(), key=lambda v: v.last_seen)
        del self._items[oldest.id]        
1