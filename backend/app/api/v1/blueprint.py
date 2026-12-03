from __future__ import annotations

import json
from typing import AsyncGenerator, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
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

    async with httpx.AsyncClient(follow_redirects=True) as client:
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

    db_paper = PaperCache(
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
    db.add(db_paper)
    await db.commit()
    return paper


@router.post("/generate", response_model=BlueprintResponse)
async def generate_blueprint(
    payload: BlueprintGenerateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> BlueprintResponse:
    """Stage 3 & 4: Retrieve cached blueprint from PostgreSQL or generate + enrich on demand."""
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

    blueprint_data, _ = await generate_structured_blueprint(paper)

    existing_q = await db.execute(
        select(Blueprint).where(
            Blueprint.doi == canon_doi,
            Blueprint.prompt_version == settings.prompt_version,
        )
    )
    record = existing_q.scalar_one_or_none()
    if record:
        record.structured_data = blueprint_data.model_dump()
    else:
        record = Blueprint(
            doi=canon_doi,
            prompt_version=settings.prompt_version,
            structured_data=blueprint_data.model_dump(),
        )
        db.add(record)

    await db.commit()
    await db.refresh(record)

    return BlueprintResponse(
        id=record.id,
        doi=record.doi,
        cached=False,
        created_at=record.created_at,
        paper=paper,
        blueprint=blueprint_data,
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
            blueprint_data, _ = await generate_structured_blueprint(paper)

            yield _sse("stage", {"step": 3, "message": "Persisting blueprint & ethics flags..."})
            record = Blueprint(
                doi=canon_doi,
                prompt_version=settings.prompt_version,
                structured_data=blueprint_data.model_dump(),
            )
            db.add(record)
            await db.commit()
            await db.refresh(record)

            resp = BlueprintResponse(
                id=record.id,
                doi=record.doi,
                cached=False,
                created_at=record.created_at,
                paper=paper,
                blueprint=blueprint_data,
            )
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
    """Retrieve a previously generated blueprint for a DOI if it exists in PostgreSQL."""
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
