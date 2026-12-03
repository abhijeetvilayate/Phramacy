from __future__ import annotations

import hashlib
import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import cache_client, get_db
from app.core.security import enforce_search_rate_limit, get_current_user, screen_controlled_substances
from app.models.db_models import PaperCache, User
from app.schemas.blueprint import PaperResult, SearchResponse
from app.services.literature_fetcher import normalize_pharmacy_query, search_literature

router = APIRouter(prefix="/api/v1", tags=["Search"])
settings = get_settings()


async def _upsert_papers_cache(db: AsyncSession, papers: list[PaperResult]) -> None:
    """Persist deduplicated canonical paper metadata into papers_cache."""
    rows = [
        {
            "doi": p.doi,
            "pmid": p.pmid,
            "pmcid": p.pmcid,
            "title": p.title,
            "authors": p.authors,
            "abstract": p.abstract,
            "journal": p.journal,
            "publication_year": p.publication_year,
            "oa_pdf_url": p.oa_pdf_url,
            "citation_count": p.citation_count,
            "sources": p.sources,
        }
        for p in papers
        if p.doi
    ]
    if not rows:
        return

    dialect_insert = pg_insert if settings.is_postgres else sqlite_insert
    for row in rows:
        stmt = dialect_insert(PaperCache).values(**row)
        stmt = stmt.on_conflict_do_update(
            index_elements=["doi"],
            set_={
                "pmid": stmt.excluded.pmid,
                "pmcid": stmt.excluded.pmcid,
                "title": stmt.excluded.title,
                "authors": stmt.excluded.authors,
                "abstract": stmt.excluded.abstract,
                "journal": stmt.excluded.journal,
                "publication_year": stmt.excluded.publication_year,
                "oa_pdf_url": stmt.excluded.oa_pdf_url,
                "citation_count": stmt.excluded.citation_count,
                "sources": stmt.excluded.sources,
            },
        )
        await db.execute(stmt)
    await db.commit()


@router.get("/search", response_model=SearchResponse)
async def search_papers(
    request: Request,
    q: str = Query(..., min_length=2, max_length=250, description="Pharmacy topic or molecule query"),
    domain: Optional[str] = Query(
        default=None,
        description="Optional domain filter: pharmaceutics | pharmacology | chemistry | pharmacognosy | clinical | regulatory",
    ),
    limit: int = Query(default=12, ge=1, le=25),
    refresh: bool = Query(default=False, description="Bypass 24h search cache"),
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> SearchResponse:
    """Stage 1 & 2: Multi-source literature search, DOI deduplication, OA resolution, and 24h Redis cache."""
    await enforce_search_rate_limit(request)

    blocked_term = screen_controlled_substances(q)
    if blocked_term:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"Query rejected by controlled substance & biosecurity screening ('{blocked_term}')."
            ),
        )

    normalized = normalize_pharmacy_query(q, domain)
    cache_digest = hashlib.sha256(f"{normalized}|{limit}".encode("utf-8")).hexdigest()
    cache_key = f"search:v1:{cache_digest}"

    if not refresh:
        cached_payload = await cache_client.get_json(cache_key)
        if cached_payload is not None:
            return SearchResponse(
                query=q,
                domain=domain,
                cached=True,
                total_results=len(cached_payload["results"]),
                results=[PaperResult.model_validate(item) for item in cached_payload["results"]],
            )

    papers = await search_literature(q, domain=domain, limit=limit)
    await _upsert_papers_cache(db, papers)

    distinct_sources = {src for p in papers for src in p.sources}
    if papers:
        ttl = settings.search_cache_ttl_seconds if len(distinct_sources) >= 2 else 300
        serialized = {"results": [p.model_dump() for p in papers]}
        await cache_client.set_json(cache_key, serialized, ttl)

    return SearchResponse(
        query=q,
        domain=domain,
        cached=False,
        total_results=len(papers),
        results=papers,
    )
