from __future__ import annotations

import asyncio
from typing import List, Optional

import httpx

from app.core.config import get_settings
from app.core.security import UNPAYWALL_SEMAPHORE
from app.schemas.blueprint import PaperResult

settings = get_settings()


async def resolve_open_access_pdf(client: httpx.AsyncClient, doi: str) -> Optional[str]:
    """Query Unpaywall API for a legal open-access PDF repository URL."""
    if not doi or not settings.unpaywall_email:
        return None
    url = f"https://api.unpaywall.org/v2/{doi}"
    try:
        resp = await client.get(url, params={"email": settings.unpaywall_email}, timeout=6.0)
        if resp.status_code != 200:
            return None
        data = resp.json()
        best = data.get("best_oa_location") or {}
        pdf_url = best.get("url_for_pdf") or best.get("url")
        if pdf_url:
            return pdf_url
        for loc in data.get("oa_locations") or []:
            if loc.get("url_for_pdf"):
                return loc["url_for_pdf"]
    except Exception:
        return None
    return None


async def enrich_oa_links(client: httpx.AsyncClient, papers: List[PaperResult], max_lookups: int = 12) -> List[PaperResult]:
    """Resolve OA PDF URLs via Unpaywall for papers missing a direct Europe PMC full-text link."""
    if not settings.unpaywall_email:
        return papers

    targets = [
        (idx, p)
        for idx, p in enumerate(papers[:max_lookups])
        if p.doi and not p.oa_pdf_url
    ]
    if not targets:
        return papers

    async def _lookup(idx: int, paper: PaperResult) -> tuple[int, Optional[str]]:
        async with UNPAYWALL_SEMAPHORE:
            return idx, await resolve_open_access_pdf(client, paper.doi)

    resolved = await asyncio.gather(*(_lookup(idx, p) for idx, p in targets), return_exceptions=True)
    for item in resolved:
        if isinstance(item, tuple):
            idx, pdf_url = item
            if pdf_url:
                papers[idx].oa_pdf_url = pdf_url
    return papers
