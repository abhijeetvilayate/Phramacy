from __future__ import annotations

import json
import time
from collections import defaultdict, deque
from typing import AsyncGenerator, Deque, Dict, Optional

from redis.asyncio import Redis
from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import get_settings


class Base(DeclarativeBase):
    """Base declarative class for SQLAlchemy ORM models."""


settings = get_settings()

connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine: AsyncEngine = create_async_engine(
    settings.database_url,
    echo=False,
    future=True,
    connect_args=connect_args,
)

if settings.database_url.startswith("sqlite"):
    @event.listens_for(engine.sync_engine, "connect")
    def _set_sqlite_pragmas(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON;")
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.close()


AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Yield an async database session."""
    async with AsyncSessionLocal() as session:
        yield session


async def set_rls_user_context(session: AsyncSession, user_id: str) -> None:
    """Set PostgreSQL session context for Row-Level Security (RLS) on user_projects."""
    if settings.is_postgres:
        await session.execute(
            text("SELECT set_config('app.current_user_id', :uid, true)"),
            {"uid": user_id},
        )


async def init_db() -> None:
    """Create database tables if they do not exist and seed the initial admin account."""
    import bcrypt
    from sqlalchemy import select
    from app.models import db_models  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    admin_email = settings.initial_admin_email.strip().lower()
    admin_password = settings.initial_admin_password
    if admin_email and admin_password:
        async with AsyncSessionLocal() as session:
            existing = await session.execute(
                select(db_models.User).where(db_models.User.email == admin_email)
            )
            if existing.scalar_one_or_none() is None:
                pw_hash = bcrypt.hashpw(
                    admin_password.encode("utf-8")[:72], bcrypt.gensalt()
                ).decode("utf-8")
                session.add(
                    db_models.User(
                        email=admin_email,
                        password_hash=pw_hash,
                        role="faculty",
                        institution="Admin",
                    )
                )
                await session.commit()


class CacheAndRateLimiter:
    """Redis-backed cache and sliding-window rate limiter with local in-memory fallback."""

    def __init__(self, redis_url: str) -> None:
        self._redis_url = redis_url
        self._redis: Optional[Redis] = None
        self._redis_available: Optional[bool] = None
        self._mem_cache: Dict[str, tuple[float, str]] = {}
        self._mem_windows: Dict[str, Deque[float]] = defaultdict(deque)

    async def _get_redis(self) -> Optional[Redis]:
        if self._redis_available is False:
            return None
        if self._redis is None:
            try:
                client = Redis.from_url(self._redis_url, decode_responses=True, socket_connect_timeout=1.0)
                await client.ping()
                self._redis = client
                self._redis_available = True
            except Exception:
                self._redis_available = False
                return None
        return self._redis

    async def get_json(self, key: str) -> Optional[dict]:
        client = await self._get_redis()
        if client is not None:
            try:
                raw = await client.get(key)
                return json.loads(raw) if raw else None
            except Exception:
                pass
        entry = self._mem_cache.get(key)
        if not entry:
            return None
        expires_at, raw = entry
        if time.time() > expires_at:
            self._mem_cache.pop(key, None)
            return None
        return json.loads(raw)

    async def set_json(self, key: str, value: dict, ttl_seconds: int) -> None:
        payload = json.dumps(value)
        client = await self._get_redis()
        if client is not None:
            try:
                await client.setex(key, ttl_seconds, payload)
                return
            except Exception:
                pass
        self._mem_cache[key] = (time.time() + ttl_seconds, payload)

    async def check_rate_limit(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int]:
        """Sliding-window rate limiter returning (allowed, remaining)."""
        now = time.time()
        window_start = now - window_seconds
        client = await self._get_redis()
        if client is not None:
            try:
                pipe = client.pipeline()
                pipe.zremrangebyscore(key, 0, window_start)
                pipe.zcard(key)
                pipe.zadd(key, {f"{now}": now})
                pipe.expire(key, window_seconds)
                _, current_count, _, _ = await pipe.execute()
                if current_count >= limit:
                    return False, 0
                return True, max(0, limit - int(current_count) - 1)
            except Exception:
                pass

        dq = self._mem_windows[key]
        while dq and dq[0] <= window_start:
            dq.popleft()
        if len(dq) >= limit:
            return False, 0
        dq.append(now)
        return True, max(0, limit - len(dq))

    async def close(self) -> None:
        if self._redis is not None:
            await self._redis.aclose()


cache_client = CacheAndRateLimiter(settings.redis_url)
