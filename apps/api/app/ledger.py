"""Separate v2 workspaces. Never promote legacy demonstration data to receipts."""
import json
import sqlite3
from contextlib import asynccontextmanager
from app.config import get_settings
from app.agents.workflow import fresh, expire


class Ledger:
    def __init__(self):
        self.pool = None
        self.path = "operations.db"

    async def start(self):
        settings = get_settings()
        if settings.is_postgres:
            import asyncpg
            self.pool = await asyncpg.create_pool(
                settings.database_url.replace("postgresql+asyncpg://", "postgresql://"),
                min_size=1, max_size=5, command_timeout=15)
            await self.pool.execute("CREATE TABLE IF NOT EXISTS operations_v2 (id TEXT PRIMARY KEY, data TEXT NOT NULL)")
        else:
            with sqlite3.connect(self.path) as db:
                db.execute("CREATE TABLE IF NOT EXISTS operations_v2 (id TEXT PRIMARY KEY, data TEXT NOT NULL)")

    @asynccontextmanager
    async def lock(self, key, now):
        initial = json.dumps(fresh(key.startswith("demo:"), now))
        if self.pool:
            async with self.pool.acquire() as db, db.transaction():
                await db.execute("INSERT INTO operations_v2 VALUES($1,$2) ON CONFLICT DO NOTHING", key, initial)
                w = json.loads(await db.fetchval("SELECT data FROM operations_v2 WHERE id=$1 FOR UPDATE", key))
                expire(w, now)
                yield w
                await db.execute("UPDATE operations_v2 SET data=$1 WHERE id=$2", json.dumps(w), key)
        else:
            if get_settings().is_postgres:
                raise RuntimeError("Database unavailable")
            db = sqlite3.connect(self.path)
            try:
                with db:
                    db.execute("BEGIN IMMEDIATE")
                    row = db.execute("SELECT data FROM operations_v2 WHERE id=?", (key,)).fetchone()
                    w = json.loads(row[0] if row else initial)
                    expire(w, now)
                    yield w
                    db.execute("INSERT OR REPLACE INTO operations_v2 VALUES(?,?)", (key, json.dumps(w)))
            finally:
                db.close()


ledger = Ledger()
