"""Initialize the local database tables and seed a sample non-privileged demo paper/blueprint if empty."""
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select
from app.core.database import AsyncSessionLocal, init_db
from app.models.db_models import PaperCache


async def main() -> None:
    await init_db()
    async with AsyncSessionLocal() as db:
        existing = (await db.execute(select(PaperCache))).scalars().all()
        print(f"Local database initialized successfully. papers_cache rows: {len(existing)}")


if __name__ == "__main__":
    asyncio.run(main())
