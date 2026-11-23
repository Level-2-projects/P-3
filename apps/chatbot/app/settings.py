from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings , SettingsConfigDict
from .data import load

def _opt(key):
    return Field(default_factory=lambda:dict(load("options.json")[key]))

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="CHATBOT_", env_file=".env", extra="ignore")
    cors_origins: list[str] = []
    
    kb_json_path: str | None = None 
    kb_min_score: float = 0.35
    kb_min_margin: float = 0.08
    kb_suggestions: int = 3
    kb_menu_size: int = 8
    
    session_ttl_seconds: int = 900
    session_max_count: int = 5000
    
    quantity_min: int = Field(default_factory=lambda:load("options.json")["quantity"]["min"])
    quantity_max: int|None = Field(default_factory=lambda:load("options.json")["quantity"]["max"])
    quantity_page_size: int = Field(default_factory=lambda:load("options.json")["quantity"]["page_size"])
    quantity_ui_cap: int = Field(default_factory=lambda:load("options.json")["quantity"]["ui_cap"])
    patient_hb_min: float = Field(default_factory=lambda:load("options.json")["patient"]["hb_min"])
    patient_hb_max: float = Field(default_factory=lambda:load("options.json")["patient"]["hb_max"])
    components: dict[str,str] = _opt("components")
    indications: dict[str,str] = _opt("indications")
    
    emergency_number: str = Field(default_factory=lambda:load("messages.json")["emergency_number"])
    emergency_procedure: str = Field(default_factory=lambda:load("messages.json")["emergency_procedure"])
    
@lru_cache
def get_settings() -> Settings:
    return Settings()    