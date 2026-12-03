from __future__ import annotations

import asyncio
from typing import Optional, Tuple

import httpx

_POOL_STATE: Optional[Tuple[asyncio.AbstractEventLoop, httpx.AsyncClient]] = None


def get_shared_http_client() -> httpx.AsyncClient:
    """Return a loop-scoped shared httpx.AsyncClient with TCP/TLS connection pooling."""
    global _POOL_STATE
    loop = asyncio.get_running_loop()
    if _POOL_STATE is not None:
        pool_loop, client = _POOL_STATE
        if pool_loop is loop and not client.is_closed:
            return client
        if not client.is_closed and not pool_loop.is_closed():
            try:
                pool_loop.create_task(client.aclose())
            except RuntimeError:
                pass

    client = httpx.AsyncClient(
        follow_redirects=True,
        timeout=httpx.Timeout(25.0, connect=8.0),
        limits=httpx.Limits(
            max_connections=100,
            max_keepalive_connections=25,
            keepalive_expiry=30.0,
        ),
    )
    _POOL_STATE = (loop, client)
    return client


async def close_shared_http_client() -> None:
    """Close the shared httpx.AsyncClient cleanly on application shutdown."""
    global _POOL_STATE
    if _POOL_STATE is not None:
        _, client = _POOL_STATE
        _POOL_STATE = None
        if not client.is_closed:
            await client.aclose()
