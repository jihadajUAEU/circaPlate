"""Separate v2 workspaces. Never promote legacy demonstration data to receipts."""
import json
import sqlite3
from contextlib import asynccontextmanager
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from app.config import get_settings
from app.agents.workflow import fresh, expire


def _asyncpg_dsn(url: str) -> str:
    parts = urlsplit(url.replace("postgresql+asyncpg://", "postgresql://", 1))
    raw_query = parse_qsl(parts.query, keep_blank_values=True)
    has_sslmode = any(k == "sslmode" for k, _ in raw_query)
    query = []
    for k, v in raw_query:
        if k == "ssl":
            if not has_sslmode:
                mapped = "require" if v.lower() == "true" else "disable" if v.lower() == "false" else v
                query.append(("sslmode", mapped))
                has_sslmode = True
        else:
            query.append((k, v))
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


class Ledger:
    def __init__(self):
        self.pool = None
        self.path = "operations.db"

    async def start(self):
        settings = get_settings()
        if settings.is_postgres:
            import asyncpg
            self.pool = await asyncpg.create_pool(
                _asyncpg_dsn(settings.database_url),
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
                raw = await db.fetchval("SELECT data FROM operations_v2 WHERE id=$1 FOR UPDATE", key)
                w = json.loads(raw)
                expire(w, now)
                yield w
                data = json.dumps(w)
                if data != raw:
                    await db.execute("UPDATE operations_v2 SET data=$1 WHERE id=$2", data, key)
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
                    data = json.dumps(w)
                    if not row or row[0] != data:
                        db.execute("INSERT OR REPLACE INTO operations_v2 VALUES(?,?)", (key, data))
            finally:
                db.close()


ledger = Ledger()
