from __future__ import annotations

from arq.connections import RedisSettings

from app.core.config import get_settings
from app.core.database import AsyncSessionLocal, init_db
from app.api.v1.blueprint import _load_or_fetch_paper
from app.models.db_models import Blueprint
from app.services.ai_extractor import generate_structured_blueprint

settings = get_settings()


async def process_blueprint_job(ctx: dict, doi: str) -> dict:
    """Asynchronous ARQ background task for heavy full-text XML parsing and blueprint persistence."""
    await init_db()
    async with AsyncSessionLocal() as db:
        paper = await _load_or_fetch_paper(db, doi)
        blueprint_data, origin = await generate_structured_blueprint(paper)
        record = Blueprint(
            doi=paper.doi,
            prompt_version=settings.prompt_version,
            structured_data=blueprint_data.model_dump(),
        )
        db.add(record)
        await db.commit()
        return {"doi": paper.doi, "source_origin": origin, "blueprint_id": record.id}


class WorkerSettings:
    functions = [process_blueprint_job]
    redis_settings = RedisSettings.from_dsn(settings.redis_url)
