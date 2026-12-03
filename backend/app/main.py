from __future__ import annotations

import asyncio
import sys
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.api.v1 import auth, blueprint, projects, search
from app.core.config import get_settings
from app.core.database import cache_client, engine, init_db
from app.core.http_client import close_shared_http_client

settings = get_settings()


def _install_windows_proactor_handler() -> None:
    """Silence benign WinError 10054 logs when browsers close keep-alive/dev sockets."""
    if sys.platform != "win32":
        return
    loop = asyncio.get_running_loop()
    default_handler = loop.get_exception_handler()

    def _handler(curr_loop: asyncio.AbstractEventLoop, context: dict) -> None:
        exc = context.get("exception")
        if isinstance(exc, ConnectionResetError) and getattr(exc, "winerror", None) == 10054:
            return
        if default_handler is not None:
            default_handler(curr_loop, context)
        else:
            curr_loop.default_exception_handler(context)

    loop.set_exception_handler(_handler)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _install_windows_proactor_handler()
    await init_db()
    yield
    await close_shared_http_client()
    await cache_client.close()
    await engine.dispose()


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Academic literature discovery & structured pharmaceutical project-blueprint generator.",
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=6)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.cors_origin_regex or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(search.router)
app.include_router(blueprint.router)
app.include_router(projects.router)


@app.api_route("/", methods=["GET", "HEAD"], tags=["Health"])
async def root() -> dict:
    return {
        "status": "ok",
        "service": settings.app_name,
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health", tags=["Health"])
async def health_check() -> dict:
    return {
        "status": "ok",
        "environment": settings.app_env,
        "database_backend": "postgresql" if settings.is_postgres else "sqlite",
        "cache": cache_client.stats(),
        "cors_origins": settings.cors_origin_list,
        "gemini_configured": bool(settings.gemini_api_key),
        "gemini_model": settings.gemini_model,
        "unpaywall_configured": bool(settings.unpaywall_email),
        "ncbi_key_configured": bool(settings.ncbi_api_key),
        "openalex_key_configured": bool(settings.openalex_api_key),
    }
