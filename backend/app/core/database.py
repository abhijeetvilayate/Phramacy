from __future__ import annotations

import asyncio
import json
import time
from collections import OrderedDict, deque
from typing import Any, Awaitable, Callable, Deque, Dict, Optional, TypeVar

from redis.asyncio import Redis
from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import get_settings

T = TypeVar("T")


class Base(DeclarativeBase):
    """Base declarative class for SQLAlchemy ORM models."""


settings = get_settings()

if settings.is_postgres:
    engine: AsyncEngine = create_async_engine(
        settings.database_url,
        echo=False,
        future=True,
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        pool_recycle=settings.db_pool_recycle_seconds,
        pool_pre_ping=True,
    )
else:
    engine = create_async_engine(
        settings.database_url,
        echo=False,
        future=True,
        connect_args={"check_same_thread": False, "timeout": 30},
    )

if settings.database_url.startswith("sqlite"):
    @event.listens_for(engine.sync_engine, "connect")
    def _set_sqlite_pragmas(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON;")
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.execute("PRAGMA synchronous=NORMAL;")
        cursor.execute("PRAGMA busy_timeout=5000;")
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
    """Create database tables & indexes if missing and seed the initial admin account."""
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
    """Redis-backed cache, sliding-window limiter & single-flight coalescer with bounded LRU fallback."""

    def __init__(
        self,
        redis_url: str,
        max_cache_entries: int = 1000,
        max_rate_keys: int = 5000,
        redis_retry_cooldown: float = 30.0,
    ) -> None:
        self._redis_url = redis_url
        self._max_cache_entries = max(50, max_cache_entries)
        self._max_rate_keys = max(100, max_rate_keys)
        self._redis_retry_cooldown = redis_retry_cooldown
        self._redis: Optional[Redis] = None
        self._redis_retry_after: float = 0.0
        self._mem_cache: OrderedDict[str, tuple[float, str]] = OrderedDict()
        self._mem_windows: OrderedDict[str, Deque[float]] = OrderedDict()
        self._inflight: Dict[str, asyncio.Task[Any]] = {}

    async def _get_redis(self) -> Optional[Redis]:
        now = time.monotonic()
        if self._redis is not None:
            return self._redis
        if now < self._redis_retry_after or not self._redis_url:
            return None
        try:
            client = Redis.from_url(
                self._redis_url,
                decode_responses=True,
                socket_connect_timeout=1.0,
                socket_timeout=2.0,
            )
            await client.ping()
            self._redis = client
            self._redis_retry_after = 0.0
            return self._redis
        except Exception:
            self._redis = None
            self._redis_retry_after = now + self._redis_retry_cooldown
            return None

    async def _mark_redis_failed(self) -> None:
        if self._redis is not None:
            try:
                await self._redis.aclose()
            except Exception:
                pass
            self._redis = None
        self._redis_retry_after = time.monotonic() + self._redis_retry_cooldown

    def _evict_expired_cache(self, now: float) -> None:
        expired = [k for k, (exp, _) in self._mem_cache.items() if exp <= now]
        for k in expired:
            self._mem_cache.pop(k, None)
        while len(self._mem_cache) > self._max_cache_entries:
            self._mem_cache.popitem(last=False)

    async def get_json(self, key: str) -> Optional[dict]:
        client = await self._get_redis()
        if client is not None:
            try:
                raw = await client.get(key)
                return json.loads(raw) if raw else None
            except Exception:
                await self._mark_redis_failed()

        entry = self._mem_cache.get(key)
        if not entry:
            return None
        expires_at, raw = entry
        if time.time() > expires_at:
            self._mem_cache.pop(key, None)
            return None
        self._mem_cache.move_to_end(key)
        return json.loads(raw)

    async def set_json(self, key: str, value: dict, ttl_seconds: int) -> None:
        payload = json.dumps(value)
        client = await self._get_redis()
        if client is not None:
            try:
                await client.setex(key, ttl_seconds, payload)
                return
            except Exception:
                await self._mark_redis_failed()

        now = time.time()
        self._mem_cache[key] = (now + ttl_seconds, payload)
        self._mem_cache.move_to_end(key)
        self._evict_expired_cache(now)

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
                await self._mark_redis_failed()

        dq = self._mem_windows.get(key)
        if dq is None:
            dq = deque()
            self._mem_windows[key] = dq
        else:
            self._mem_windows.move_to_end(key)

        while dq and dq[0] <= window_start:
            dq.popleft()

        if len(dq) >= limit:
            return False, 0

        dq.append(now)

        # Keep memory bounded if many distinct IPs/keys rotate through
        while len(self._mem_windows) > self._max_rate_keys:
            self._mem_windows.popitem(last=False)

        return True, max(0, limit - len(dq))

    async def single_flight(self, key: str, coro_factory: Callable[[], Awaitable[T]]) -> T:
        """Coalesce concurrent identical in-flight async calls to prevent thundering-herd stampedes."""
        existing = self._inflight.get(key)
        if existing is not None and not existing.done():
            return await asyncio.shield(existing)

        task: asyncio.Task[T] = asyncio.create_task(coro_factory())
        self._inflight[key] = task
        task.add_done_callback(
            lambda t: self._inflight.pop(key, None) if self._inflight.get(key) is t else None
        )
        return await asyncio.shield(task)

    def stats(self) -> dict:
        return {
            "redis_connected": self._redis is not None,
            "mem_cache_entries": len(self._mem_cache),
            "mem_cache_capacity": self._max_cache_entries,
            "rate_limit_keys": len(self._mem_windows),
            "inflight_coalesced_tasks": len(self._inflight),
        }

    async def close(self) -> None:
        for task in list(self._inflight.values()):
            if not task.done():
                task.cancel()
        self._inflight.clear()
        if self._redis is not None:
            try:
                await self._redis.aclose()
            except Exception:
                pass
            self._redis = None


cache_client = CacheAndRateLimiter(
    settings.redis_url,
    max_cache_entries=settings.mem_cache_max_entries,
    max_rate_keys=settings.mem_rate_limit_max_keys,
)
