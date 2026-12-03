from __future__ import annotations

import json
import uuid
from typing import AsyncGenerator, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import AsyncSessionLocal, cache_client, get_db
from app.core.http_client import get_shared_http_client
from app.core.security import (
    enforce_blueprint_rate_limit,
    get_current_user,
    verify_guest_captcha,
)
from app.models.db_models import Blueprint, PaperCache, User
from app.schemas.blueprint import (
    BlueprintData,
    BlueprintGenerateRequest,
    BlueprintResponse,
    PaperResult,
)
from app.services.ai_extractor import generate_structured_blueprint
from app.services.deduplicator import canonicalize_doi
from app.services.literature_fetcher import fetch_europe_pmc, fetch_openalex
from app.services.oa_resolver import resolve_open_access_pdf

router = APIRouter(prefix="/api/v1/blueprint", tags=["Blueprint"])
settings = get_settings()


async def _load_or_fetch_paper(db: AsyncSession, doi: str) -> PaperResult:
    """Load paper metadata from papers_cache, or resolve directly by DOI from open APIs."""
    canon_doi = canonicalize_doi(doi)
    result = await db.execute(select(PaperCache).where(PaperCache.doi == canon_doi))
    cached_row = result.scalar_one_or_none()
    if cached_row:
        return PaperResult(
            doi=cached_row.doi,
            pmid=cached_row.pmid,
            pmcid=cached_row.pmcid,
            title=cached_row.title,
            authors=cached_row.authors or [],
            abstract=cached_row.abstract,
            journal=cached_row.journal,
            publication_year=cached_row.publication_year,
            citation_count=cached_row.citation_count,
            oa_pdf_url=cached_row.oa_pdf_url,
            sources=cached_row.sources or [],
        )

    client = get_shared_http_client()
    epmc = await fetch_europe_pmc(client, f'DOI:"{canon_doi}"', limit=1)
    if epmc:
        paper = epmc[0].model_copy(update={"doi": canon_doi})
    else:
        oa_works = await fetch_openalex(client, canon_doi, limit=1)
        if not oa_works:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Could not resolve scholarly metadata for DOI '{canon_doi}'.",
            )
        paper = oa_works[0].model_copy(update={"doi": canon_doi})

    if not paper.oa_pdf_url:
        pdf = await resolve_open_access_pdf(client, canon_doi)
        if pdf:
            paper = paper.model_copy(update={"oa_pdf_url": pdf})

    dialect_insert = pg_insert if settings.is_postgres else sqlite_insert
    stmt = (
        dialect_insert(PaperCache)
        .values(
            doi=paper.doi,
            pmid=paper.pmid,
            pmcid=paper.pmcid,
            title=paper.title,
            authors=paper.authors,
            abstract=paper.abstract,
            journal=paper.journal,
            publication_year=paper.publication_year,
            oa_pdf_url=paper.oa_pdf_url,
            citation_count=paper.citation_count,
            sources=paper.sources,
        )
        .on_conflict_do_nothing(index_elements=["doi"])
    )
    await db.execute(stmt)
    await db.commit()
    return paper


async def _upsert_blueprint_record(
    db: AsyncSession,
    canon_doi: str,
    blueprint_data: BlueprintData,
) -> Blueprint:
    """Persist or update a blueprint safely under concurrent requests."""
    payload_dict = blueprint_data.model_dump()
    dialect_insert = pg_insert if settings.is_postgres else sqlite_insert
    stmt = (
        dialect_insert(Blueprint)
        .values(
            id=str(uuid.uuid4()),
            doi=canon_doi,
            prompt_version=settings.prompt_version,
            structured_data=payload_dict,
        )
        .on_conflict_do_update(
            index_elements=["doi", "prompt_version"],
            set_={"structured_data": payload_dict},
        )
    )
    await db.execute(stmt)
    await db.commit()

    record_q = await db.execute(
        select(Blueprint).where(
            Blueprint.doi == canon_doi,
            Blueprint.prompt_version == settings.prompt_version,
        )
    )
    return record_q.scalar_one()


async def _generate_and_persist_blueprint(canon_doi: str, paper: PaperResult) -> BlueprintResponse:
    """Generate blueprint once and persist cleanly inside an isolated DB session."""
    blueprint_data, _ = await generate_structured_blueprint(paper)
    async with AsyncSessionLocal() as sf_db:
        record = await _upsert_blueprint_record(sf_db, canon_doi, blueprint_data)
        return BlueprintResponse(
            id=record.id,
            doi=record.doi,
            cached=False,
            created_at=record.created_at,
            paper=paper,
            blueprint=blueprint_data,
        )


@router.post("/generate", response_model=BlueprintResponse)
async def generate_blueprint(
    payload: BlueprintGenerateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> BlueprintResponse:
    """Stage 3 & 4: Retrieve cached blueprint from database or generate + enrich on demand."""
    canon_doi = canonicalize_doi(payload.doi)
    if not canon_doi:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Valid DOI is required.")

    paper = await _load_or_fetch_paper(db, canon_doi)

    if not payload.force_refresh:
        existing_q = await db.execute(
            select(Blueprint).where(
                Blueprint.doi == canon_doi,
                Blueprint.prompt_version == settings.prompt_version,
            )
        )
        existing_bp = existing_q.scalar_one_or_none()
        if existing_bp:
            return BlueprintResponse(
                id=existing_bp.id,
                doi=existing_bp.doi,
                cached=True,
                created_at=existing_bp.created_at,
                paper=paper,
                blueprint=BlueprintData.model_validate(existing_bp.structured_data),
            )

    await verify_guest_captcha(payload.captcha_token, request, user)
    await enforce_blueprint_rate_limit(request, user)

    if payload.force_refresh:
        return await _generate_and_persist_blueprint(canon_doi, paper)

    return await cache_client.single_flight(
        f"sf:bp:{canon_doi}:{settings.prompt_version}",
        lambda: _generate_and_persist_blueprint(canon_doi, paper),
    )


@router.get("/stream/{doi:path}")
async def stream_blueprint_generation(
    doi: str,
    request: Request,
    captcha_token: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> StreamingResponse:
    """SSE endpoint streaming blueprint extraction & PubChem enrichment progress."""
    canon_doi = canonicalize_doi(doi)

    async def _event_stream() -> AsyncGenerator[str, None]:
        def _sse(event: str, data: dict) -> str:
            return f"event: {event}\ndata: {json.dumps(data)}\n\n"

        try:
            yield _sse("stage", {"step": 1, "message": "Resolving canonical paper metadata..."})
            paper = await _load_or_fetch_paper(db, canon_doi)

            existing_q = await db.execute(
                select(Blueprint).where(
                    Blueprint.doi == canon_doi,
                    Blueprint.prompt_version == settings.prompt_version,
                )
            )
            existing_bp = existing_q.scalar_one_or_none()
            if existing_bp:
                resp = BlueprintResponse(
                    id=existing_bp.id,
                    doi=existing_bp.doi,
                    cached=True,
                    created_at=existing_bp.created_at,
                    paper=paper,
                    blueprint=BlueprintData.model_validate(existing_bp.structured_data),
                )
                yield _sse("complete", resp.model_dump(mode="json"))
                return

            await verify_guest_captcha(captcha_token, request, user)
            await enforce_blueprint_rate_limit(request, user)

            yield _sse(
                "stage",
                {
                    "step": 2,
                    "message": "Extracting Materials & Methods and generating structured blueprint via Gemini...",
                },
            )
            resp = await cache_client.single_flight(
                f"sf:bp:{canon_doi}:{settings.prompt_version}",
                lambda: _generate_and_persist_blueprint(canon_doi, paper),
            )

            yield _sse("stage", {"step": 3, "message": "Persisting blueprint & ethics flags..."})
            yield _sse("complete", resp.model_dump(mode="json"))
        except HTTPException as exc:
            yield _sse("error", {"status": exc.status_code, "detail": exc.detail})
        except Exception as exc:
            yield _sse("error", {"status": 500, "detail": str(exc)})

    return StreamingResponse(_event_stream(), media_type="text/event-stream")


@router.get("/{doi:path}", response_model=BlueprintResponse)
async def get_cached_blueprint(
    doi: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> BlueprintResponse:
    """Retrieve a previously generated blueprint for a DOI if it exists in database."""
    canon_doi = canonicalize_doi(doi)
    existing_q = await db.execute(
        select(Blueprint).where(
            Blueprint.doi == canon_doi,
            Blueprint.prompt_version == settings.prompt_version,
        )
    )
    existing_bp = existing_q.scalar_one_or_none()
    if not existing_bp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Blueprint not yet generated for this DOI.",
        )

    paper = await _load_or_fetch_paper(db, canon_doi)
    return BlueprintResponse(
        id=existing_bp.id,
        doi=existing_bp.doi,
        cached=True,
        created_at=existing_bp.created_at,
        paper=paper,
        blueprint=BlueprintData.model_validate(existing_bp.structured_data),
    )
