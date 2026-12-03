from functools import lru_cache
from pathlib import Path
from typing import Any, List, Literal
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Application configuration loaded exclusively from environment variables."""

    app_env: str = "development"
    app_name: str = "PHARMELYX — Pharmacy Research & Project-Blueprint Platform"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    cors_origin_regex: str = ""

    # Database & Cache
    database_url: str = "sqlite+aiosqlite:///./pharmaproject_local.db"
    redis_url: str = "redis://localhost:6379/0"

    # Auth & Security
    jwt_secret_key: str = "local-dev-jwt-secret-change-in-production-9f4e2a1b8c7d"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 1440
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "strict"
    registration_key: str = "PHARMA-ADMIN-2026"
    initial_admin_email: str = "Kaustubh@gmail.com"
    initial_admin_password: str = "Admin123"

    # External AI & Scholarly APIs (Server-side only)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"
    unpaywall_email: str = ""
    ncbi_api_key: str = ""
    openalex_api_key: str = ""
    semantic_scholar_api_key: str = ""

    # Bot mitigation
    captcha_provider: str = "none"  # none | turnstile | recaptcha
    turnstile_secret_key: str = ""
    recaptcha_secret_key: str = ""

    # Pipeline tuning & scaling
    prompt_version: str = "v1.0"
    search_cache_ttl_seconds: int = 86400  # 24 hours
    pubchem_cache_ttl_seconds: int = 604800  # 7 days
    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_pool_recycle_seconds: int = 300
    mem_cache_max_entries: int = 1000
    mem_rate_limit_max_keys: int = 5000

    model_config = SettingsConfigDict(
        env_file=str(_ENV_PATH),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("cookie_samesite", mode="before")
    @classmethod
    def _normalize_samesite(cls, v: Any) -> str:
        if v is None or str(v).strip() == "":
            return "strict"
        normalized = str(v).strip().lower()
        if normalized not in ("lax", "strict", "none"):
            return "strict"
        return normalized

    @field_validator("cookie_secure", mode="before")
    @classmethod
    def _normalize_bool(cls, v: Any) -> Any:
        if v is None or str(v).strip() == "":
            return False
        if isinstance(v, str):
            return v.strip()
        return v

    @field_validator("jwt_expire_minutes", mode="before")
    @classmethod
    def _normalize_expire(cls, v: Any) -> Any:
        if v is None or str(v).strip() == "":
            return 1440
        return v.strip() if isinstance(v, str) else v

    @field_validator("search_cache_ttl_seconds", mode="before")
    @classmethod
    def _normalize_ttl(cls, v: Any) -> Any:
        if v is None or str(v).strip() == "":
            return 86400
        return v.strip() if isinstance(v, str) else v

    @field_validator("database_url", mode="before")
    @classmethod
    def _normalize_database_url(cls, v: Any) -> str:
        raw = str(v).strip() if v is not None else ""
        if not raw:
            return "sqlite+aiosqlite:///./pharmaproject_local.db"
        if raw.startswith("postgres://"):
            return "postgresql+asyncpg://" + raw[len("postgres://"):]
        if raw.startswith("postgresql://"):
            return "postgresql+asyncpg://" + raw[len("postgresql://"):]
        return raw

    @field_validator(
        "gemini_api_key",
        "gemini_model",
        "unpaywall_email",
        "ncbi_api_key",
        "openalex_api_key",
        "semantic_scholar_api_key",
        "jwt_secret_key",
        "redis_url",
        "registration_key",
        "initial_admin_email",
        "initial_admin_password",
        mode="before",
    )
    @classmethod
    def _strip_strings(cls, v: Any) -> str:
        if v is None:
            return ""
        return str(v).strip()

    @property
    def cors_origin_list(self) -> List[str]:
        cleaned: List[str] = []
        for origin in self.cors_origins.split(","):
            item = origin.strip().strip('"').strip("'").rstrip("/")
            if item:
                cleaned.append(item)
        return cleaned

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")


@lru_cache
def get_settings() -> Settings:
    return Settings()
