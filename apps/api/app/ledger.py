"""Separate v2 workspaces. Never promote legacy demonstration data to receipts."""
import hashlib
import json
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from app.config import get_settings
from app.agents.workflow import fresh, expire
from app.agents.orchestration import expired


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


def _hash_key(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


KEYS_DDL = """CREATE TABLE IF NOT EXISTS operations_keys (
    id TEXT PRIMARY KEY,
    key_hash TEXT UNIQUE NOT NULL,
    org TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    partner TEXT,
    prefix TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at BIGINT NOT NULL
)"""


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
            await self.pool.execute(KEYS_DDL)
            await self.pool.execute("""CREATE TABLE IF NOT EXISTS maps_usage (
                day DATE, meter TEXT, used INTEGER NOT NULL, PRIMARY KEY(day, meter)
            )""")
        else:
            db = sqlite3.connect(self.path)
            try:
                with db:
                    db.execute("CREATE TABLE IF NOT EXISTS operations_v2 (id TEXT PRIMARY KEY, data TEXT NOT NULL)")
                    db.execute(KEYS_DDL)
            finally:
                db.close()

    async def lookup_key(self, raw_key: str) -> dict | None:
        h = _hash_key(raw_key)
        if self.pool:
            row = await self.pool.fetchrow(
                "SELECT org, name, role, partner FROM operations_keys WHERE key_hash=$1 AND active=1", h)
            return dict(row) if row else None
        if get_settings().is_postgres:
            return None
        db = sqlite3.connect(self.path)
        try:
            db.execute(KEYS_DDL)
            row = db.execute(
                "SELECT org, name, role, partner FROM operations_keys WHERE key_hash=? AND active=1", (h,)).fetchone()
            if not row:
                return None
            return dict(org=row[0], name=row[1], role=row[2], partner=row[3])
        finally:
            db.close()

    async def list_members(self, org: str) -> list[dict]:
        if self.pool:
            rows = await self.pool.fetch(
                "SELECT id, name, role, partner, prefix, active, created_at FROM operations_keys WHERE org=$1 ORDER BY created_at DESC",
                org)
            return [dict(r, active=bool(r["active"])) for r in rows]
        if get_settings().is_postgres:
            return []
        db = sqlite3.connect(self.path)
        try:
            db.execute(KEYS_DDL)
            rows = db.execute(
                "SELECT id, name, role, partner, prefix, active, created_at FROM operations_keys WHERE org=? ORDER BY created_at DESC",
                (org,)).fetchall()
            return [dict(id=r[0], name=r[1], role=r[2], partner=r[3], prefix=r[4], active=bool(r[5]), created_at=r[6]) for r in rows]
        finally:
            db.close()

    async def create_member(self, org: str, name: str, role: str, partner: str | None) -> tuple[dict, str]:
        mid = "usr-" + secrets.token_hex(6)
        raw_key = f"cp_{role[:3]}_{secrets.token_urlsafe(24)}"
        prefix = raw_key[:12] + "…"
        now = int(time.time())
        h = _hash_key(raw_key)
        if self.pool:
            await self.pool.execute(
                "INSERT INTO operations_keys (id, key_hash, org, name, role, partner, prefix, active, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,1,$8)",
                mid, h, org, name, role, partner or None, prefix, now)
        else:
            db = sqlite3.connect(self.path)
            try:
                with db:
                    db.execute(KEYS_DDL)
                    db.execute(
                        "INSERT INTO operations_keys (id, key_hash, org, name, role, partner, prefix, active, created_at) VALUES (?,?,?,?,?,?,?,1,?)",
                        (mid, h, org, name, role, partner or None, prefix, now))
            finally:
                db.close()
        return dict(id=mid, name=name, role=role, partner=partner or None, prefix=prefix, active=True, created_at=now), raw_key

    async def revoke_member(self, org: str, member_id: str) -> None:
        if self.pool:
            await self.pool.execute("UPDATE operations_keys SET active=0 WHERE id=$1 AND org=$2", member_id, org)
        else:
            db = sqlite3.connect(self.path)
            try:
                with db:
                    db.execute(KEYS_DDL)
                    db.execute("UPDATE operations_keys SET active=0 WHERE id=? AND org=?", (member_id, org))
            finally:
                db.close()

    @asynccontextmanager
    async def lock(self, key, now):
        initial = json.dumps(fresh(key.startswith("demo:"), now))
        if self.pool:
            async with self.pool.acquire() as db, db.transaction():
                await db.execute("INSERT INTO operations_v2 VALUES($1,$2) ON CONFLICT DO NOTHING", key, initial)
                raw = await db.fetchval("SELECT data FROM operations_v2 WHERE id=$1 FOR UPDATE", key)
                w = json.loads(raw)
                expire(w, now, on_expiry=expired)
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
                    expire(w, now, on_expiry=expired)
                    yield w
                    data = json.dumps(w)
                    if not row or row[0] != data:
                        db.execute("INSERT OR REPLACE INTO operations_v2 VALUES(?,?)", (key, data))
            finally:
                db.close()


ledger = Ledger()
