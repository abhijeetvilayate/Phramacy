from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import DateTime, Enum, ForeignKey, Index, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    """Authentication profile and academic role table (`users`)."""

    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    role: Mapped[str] = mapped_column(
        Enum("student", "faculty", name="user_role"),
        nullable=False,
        default="student",
    )
    institution: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utc_now)

    projects: Mapped[List["UserProject"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )


class PaperCache(Base):
    """Deduplicated canonical paper metadata and OA PDF links (`papers_cache`)."""

    __tablename__ = "papers_cache"
    __table_args__ = (Index("idx_papers_cache_updated_at", "updated_at"),)

    doi: Mapped[str] = mapped_column(String(255), primary_key=True)
    pmid: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    pmcid: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    authors: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    abstract: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    journal: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    publication_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    oa_pdf_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    citation_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    sources: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utc_now)

    blueprints: Mapped[List["Blueprint"]] = relationship(
        back_populates="paper",
        cascade="all, delete-orphan",
    )


class Blueprint(Base):
    """Validated AI-extracted project blueprint table (`blueprints`)."""

    __tablename__ = "blueprints"
    __table_args__ = (UniqueConstraint("doi", "prompt_version", name="uq_blueprints_doi_prompt"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    doi: Mapped[str] = mapped_column(
        String(255),
        ForeignKey("papers_cache.doi", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    prompt_version: Mapped[str] = mapped_column(String(64), nullable=False, default="v1.0")
    structured_data: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utc_now)

    paper: Mapped["PaperCache"] = relationship(back_populates="blueprints")
    user_projects: Mapped[List["UserProject"]] = relationship(
        back_populates="blueprint",
        cascade="all, delete-orphan",
    )


class UserProject(Base):
    """Student/faculty saved thesis workspace table (`user_projects`)."""

    __tablename__ = "user_projects"
    __table_args__ = (
        Index("idx_user_projects_user_updated", "user_id", "updated_at"),
        Index("idx_user_projects_blueprint_id", "blueprint_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    blueprint_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("blueprints.id", ondelete="CASCADE"),
        nullable=False,
    )
    custom_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    checklist_state: Mapped[Dict[str, bool]] = mapped_column(JSON, nullable=False, default=dict)
    export_history: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utc_now)

    user: Mapped["User"] = relationship(back_populates="projects")
    blueprint: Mapped["Blueprint"] = relationship(back_populates="user_projects")
