from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db, set_rls_user_context
from app.core.security import get_current_user
from app.models.db_models import Blueprint, User, UserProject
from app.schemas.blueprint import (
    BlueprintData,
    ProjectResponse,
    ProjectSaveRequest,
    ProjectUpdateRequest,
)
from app.services.exporter import build_proposal_docx

router = APIRouter(prefix="/api/v1/projects", tags=["Student Projects"])


def _to_project_response(proj: UserProject, bp: Blueprint) -> ProjectResponse:
    bp_data = BlueprintData.model_validate(bp.structured_data)
    return ProjectResponse(
        id=proj.id,
        user_id=proj.user_id,
        blueprint_id=proj.blueprint_id,
        doi=bp.doi,
        paper_title=bp_data.title,
        custom_notes=proj.custom_notes,
        checklist_state=proj.checklist_state or {},
        export_history=proj.export_history or [],
        blueprint=bp_data,
        created_at=proj.created_at,
        updated_at=proj.updated_at,
    )


@router.get("", response_model=List[ProjectResponse])
async def list_projects(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> List[ProjectResponse]:
    await set_rls_user_context(db, user.id)
    stmt = (
        select(UserProject, Blueprint)
        .join(Blueprint, UserProject.blueprint_id == Blueprint.id)
        .where(UserProject.user_id == user.id)
        .order_by(UserProject.updated_at.desc())
        .limit(limit)
        .offset(offset)
    )
    rows = (await db.execute(stmt)).all()
    return [_to_project_response(proj, bp) for proj, bp in rows]


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def save_project(
    payload: ProjectSaveRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ProjectResponse:
    await set_rls_user_context(db, user.id)
    bp_res = await db.execute(select(Blueprint).where(Blueprint.id == payload.blueprint_id))
    bp = bp_res.scalar_one_or_none()
    if not bp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Blueprint not found.")

    existing_q = await db.execute(
        select(UserProject).where(
            UserProject.user_id == user.id,
            UserProject.blueprint_id == payload.blueprint_id,
        )
    )
    proj = existing_q.scalar_one_or_none()
    if proj:
        proj.custom_notes = payload.custom_notes
        proj.checklist_state = payload.checklist_state
        proj.updated_at = datetime.now(timezone.utc)
    else:
        proj = UserProject(
            user_id=user.id,
            blueprint_id=payload.blueprint_id,
            custom_notes=payload.custom_notes,
            checklist_state=payload.checklist_state,
            export_history=[],
        )
        db.add(proj)

    await db.commit()
    await db.refresh(proj)
    return _to_project_response(proj, bp)


@router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: str,
    payload: ProjectUpdateRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ProjectResponse:
    await set_rls_user_context(db, user.id)
    stmt = (
        select(UserProject, Blueprint)
        .join(Blueprint, UserProject.blueprint_id == Blueprint.id)
        .where(UserProject.id == project_id, UserProject.user_id == user.id)
    )
    row = (await db.execute(stmt)).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    proj, bp = row

    if payload.custom_notes is not None:
        proj.custom_notes = payload.custom_notes
    if payload.checklist_state is not None:
        proj.checklist_state = payload.checklist_state
    proj.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(proj)
    return _to_project_response(proj, bp)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> None:
    await set_rls_user_context(db, user.id)
    res = await db.execute(
        select(UserProject).where(UserProject.id == project_id, UserProject.user_id == user.id)
    )
    proj = res.scalar_one_or_none()
    if not proj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    await db.delete(proj)
    await db.commit()


@router.get("/{project_id}/export/docx")
async def export_project_docx(
    project_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    await set_rls_user_context(db, user.id)
    stmt = (
        select(UserProject, Blueprint)
        .join(Blueprint, UserProject.blueprint_id == Blueprint.id)
        .where(UserProject.id == project_id, UserProject.user_id == user.id)
    )
    row = (await db.execute(stmt)).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    proj, bp = row

    bp_data = BlueprintData.model_validate(bp.structured_data)
    docx_bytes = build_proposal_docx(bp_data, proj.custom_notes)

    history = list(proj.export_history or [])
    history.append({"format": "docx", "exported_at": datetime.now(timezone.utc).isoformat()})
    proj.export_history = history
    proj.updated_at = datetime.now(timezone.utc)
    await db.commit()

    safe_doi = bp.doi.replace("/", "_")
    return Response(
        content=docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="blueprint_{safe_doi}.docx"'},
    )
