"""
Azure PostgreSQL Flexible Server Persistence + PostGIS + pgvector RAG.

Implements all 8 tables from architecture.md Section 3:
- donor_sites (GEOGRAPHY Point)
- recipient_partners (GEOGRAPHY Point + live fridge capacity)
- rescue_batches (master state + JSONB snapshot)
- batch_items (per-tray HACCP audit)
- allocations_dispatches (3-tier routes + Dual-QR tokens)
- esg_certificates (SHA-256 signature + Azure Blob PDF URL)
- haccp_rag_chunks (VECTOR(1536) embeddings via text-embedding-3-small)
- agent_telemetry_events (per-step latency & USD cost)
"""

from __future__ import annotations

import json
import ssl
from typing import Any, Optional

import asyncpg
from openai import AsyncAzureOpenAI

from app.config import get_settings
from app.rules.haccp import HACCP_KNOWLEDGE_BASE
from app.schemas import RescueBatchState
from app.seed.dubai_network import DEFAULT_DUBAI_RECIPIENTS


class PostgresStore:
    def __init__(self) -> None:
        self.pool: Optional[asyncpg.Pool] = None
        self.pgvector_ready: bool = False
        self.postgis_ready: bool = False

    async def init(self) -> None:
        settings = get_settings()
        if not settings.is_postgres:
            return

        dsn = settings.database_url.replace("postgresql+asyncpg://", "postgresql://")
        # asyncpg uses ssl context rather than ?ssl=require query string
        dsn_clean = dsn.split("?")[0]
        ssl_ctx = ssl.create_default_context()
        ssl_ctx.check_hostname = False
        ssl_ctx.verify_mode = ssl.CERT_NONE

        try:
            self.pool = await asyncpg.create_pool(
                dsn=dsn_clean,
                ssl=ssl_ctx,
                min_size=1,
                max_size=6,
                command_timeout=20,
            )
        except Exception as exc:
            print(f"[PostgresStore] Connection failed (falling back to in-memory): {exc}")
            self.pool = None
            return

        async with self.pool.acquire() as conn:
            # 1. Enable PostGIS & pgvector extensions
            try:
                await conn.execute("CREATE EXTENSION IF NOT EXISTS postgis;")
                self.postgis_ready = True
            except Exception as exc:
                print(f"[PostgresStore] PostGIS extension notice: {exc}")

            try:
                await conn.execute("CREATE EXTENSION IF NOT EXISTS vector;")
                self.pgvector_ready = True
            except Exception as exc:
                print(f"[PostgresStore] pgvector extension notice: {exc}")

            # 2. Create all 8 tables from architecture.md
            geo_col = "GEOGRAPHY(Point, 4326)" if self.postgis_ready else "TEXT"
            vec_col = "VECTOR(1536)" if self.pgvector_ready else "TEXT"

            await conn.execute(f"""
                CREATE TABLE IF NOT EXISTS donor_sites (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    city TEXT NOT NULL,
                    lat DOUBLE PRECISION NOT NULL,
                    lng DOUBLE PRECISION NOT NULL,
                    location {geo_col},
                    pos_webhook_secret TEXT DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS recipient_partners (
                    id TEXT PRIMARY KEY,
                    tier INTEGER NOT NULL,
                    name TEXT NOT NULL,
                    short_label TEXT NOT NULL,
                    area TEXT NOT NULL,
                    preferred_lang TEXT NOT NULL,
                    whatsapp_phone TEXT NOT NULL,
                    halal_required BOOLEAN DEFAULT TRUE,
                    vegetarian_only BOOLEAN DEFAULT FALSE,
                    max_fridge_kg DOUBLE PRECISION NOT NULL,
                    available_fridge_kg DOUBLE PRECISION NOT NULL,
                    reliability_score DOUBLE PRECISION NOT NULL,
                    lat DOUBLE PRECISION NOT NULL,
                    lng DOUBLE PRECISION NOT NULL,
                    location {geo_col},
                    active BOOLEAN DEFAULT TRUE
                );

                CREATE TABLE IF NOT EXISTS rescue_batches (
                    id TEXT PRIMARY KEY,
                    donor_site_name TEXT NOT NULL,
                    source_channel TEXT NOT NULL,
                    status TEXT NOT NULL,
                    detected_lang TEXT DEFAULT 'en',
                    raw_transcript TEXT DEFAULT '',
                    photo_blob_url TEXT,
                    total_kg DOUBLE PRECISION DEFAULT 0,
                    safe_kg DOUBLE PRECISION DEFAULT 0,
                    unsafe_kg DOUBLE PRECISION DEFAULT 0,
                    total_latency_ms INTEGER DEFAULT 0,
                    ai_cost_usd DOUBLE PRECISION DEFAULT 0,
                    meals_saved INTEGER DEFAULT 0,
                    co2e_avoided_kg DOUBLE PRECISION DEFAULT 0,
                    state_json JSONB NOT NULL,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW()
                );

                CREATE TABLE IF NOT EXISTS batch_items (
                    id TEXT PRIMARY KEY,
                    batch_id TEXT REFERENCES rescue_batches(id) ON DELETE CASCADE,
                    name TEXT NOT NULL,
                    category TEXT NOT NULL,
                    weight_kg DOUBLE PRECISION NOT NULL,
                    temp_c DOUBLE PRECISION NOT NULL,
                    hours_held DOUBLE PRECISION NOT NULL,
                    allergens JSONB DEFAULT '[]'::jsonb,
                    haccp_status TEXT NOT NULL,
                    haccp_rule_cited TEXT NOT NULL,
                    assigned_tier INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS allocations_dispatches (
                    id TEXT PRIMARY KEY,
                    batch_id TEXT REFERENCES rescue_batches(id) ON DELETE CASCADE,
                    tier INTEGER NOT NULL,
                    recipient_id TEXT NOT NULL,
                    recipient_name TEXT NOT NULL,
                    allocated_kg DOUBLE PRECISION NOT NULL,
                    courier_provider TEXT NOT NULL,
                    courier_status TEXT NOT NULL,
                    pickup_qr_token TEXT UNIQUE NOT NULL,
                    dropoff_qr_token TEXT UNIQUE NOT NULL,
                    pickup_verified BOOLEAN DEFAULT FALSE,
                    dropoff_verified BOOLEAN DEFAULT FALSE
                );

                CREATE TABLE IF NOT EXISTS esg_certificates (
                    id TEXT PRIMARY KEY,
                    batch_id TEXT UNIQUE REFERENCES rescue_batches(id) ON DELETE CASCADE,
                    meals_saved INTEGER NOT NULL,
                    co2e_avoided_kg DOUBLE PRECISION NOT NULL,
                    value_recovered_usd DOUBLE PRECISION NOT NULL,
                    landfill_diverted_pct DOUBLE PRECISION NOT NULL,
                    sha256_signature TEXT NOT NULL,
                    pdf_blob_url TEXT NOT NULL,
                    issued_at TIMESTAMPTZ DEFAULT NOW()
                );

                CREATE TABLE IF NOT EXISTS haccp_rag_chunks (
                    id TEXT PRIMARY KEY,
                    jurisdiction TEXT NOT NULL,
                    rule_code TEXT NOT NULL,
                    title TEXT NOT NULL,
                    content TEXT NOT NULL,
                    embedding {vec_col}
                );

                CREATE TABLE IF NOT EXISTS agent_telemetry_events (
                    id TEXT PRIMARY KEY,
                    batch_id TEXT REFERENCES rescue_batches(id) ON DELETE CASCADE,
                    agent_name TEXT NOT NULL,
                    action TEXT NOT NULL,
                    duration_ms INTEGER NOT NULL,
                    tokens_used INTEGER DEFAULT 0,
                    cost_usd DOUBLE PRECISION DEFAULT 0,
                    created_at TIMESTAMPTZ DEFAULT NOW()
                );
            """)

            # 3. Seed donor site & Dubai recipients with PostGIS geography points
            if self.postgis_ready:
                await conn.execute(
                    """
                    INSERT INTO donor_sites (id, name, city, lat, lng, location)
                    VALUES ('donor-jch', 'Jumeirah Creekside Hotel — Main Banquet Kitchen', 'Dubai', 25.2425, 55.3412,
                            ST_SetSRID(ST_MakePoint(55.3412, 25.2425), 4326)::geography)
                    ON CONFLICT (id) DO NOTHING;
                    """
                )
            for node in DEFAULT_DUBAI_RECIPIENTS:
                if self.postgis_ready:
                    await conn.execute(
                        """
                        INSERT INTO recipient_partners
                            (id, tier, name, short_label, area, preferred_lang, whatsapp_phone,
                             halal_required, vegetarian_only, max_fridge_kg, available_fridge_kg,
                             reliability_score, lat, lng, location, active)
                        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
                                ST_SetSRID(ST_MakePoint($14, $13), 4326)::geography, TRUE)
                        ON CONFLICT (id) DO NOTHING;
                        """,
                        node.id, node.tier, node.name, node.short_label, node.area,
                        node.preferred_lang, node.whatsapp_phone, node.halal_required,
                        node.vegetarian_only, node.max_fridge_kg, node.available_fridge_kg,
                        node.reliability_score, node.lat, node.lng,
                    )

            # 4. Seed HACCP Regulatory RAG chunks + pgvector embeddings via Azure OpenAI
            await self._seed_haccp_embeddings(conn)

    async def _embed_text(self, text: str) -> Optional[list[float]]:
        settings = get_settings()
        if not settings.has_azure_openai:
            return None
        try:
            client = AsyncAzureOpenAI(
                azure_endpoint=settings.azure_openai_endpoint,
                api_key=settings.azure_openai_api_key,
                api_version=settings.azure_openai_api_version,
            )
            resp = await client.embeddings.create(
                model=settings.azure_openai_deployment_embed,
                input=text,
            )
            return resp.data[0].embedding
        except Exception as exc:
            print(f"[pgvector embedding notice] {exc}")
            return None

    async def _seed_haccp_embeddings(self, conn: asyncpg.Connection) -> None:
        existing = await conn.fetchval("SELECT COUNT(*) FROM haccp_rag_chunks;")
        if existing and existing >= len(HACCP_KNOWLEDGE_BASE):
            return
        for idx, chunk in enumerate(HACCP_KNOWLEDGE_BASE):
            emb = await self._embed_text(f"{chunk['title']}: {chunk['content']}") if self.pgvector_ready else None
            emb_str = "[" + ",".join(f"{x:.6f}" for x in emb) + "]" if emb else None
            await conn.execute(
                """
                INSERT INTO haccp_rag_chunks (id, jurisdiction, rule_code, title, content, embedding)
                VALUES ($1, $2, $3, $4, $5, $6)
                ON CONFLICT (id) DO UPDATE SET content = EXCLUDED.content, embedding = COALESCE(EXCLUDED.embedding, haccp_rag_chunks.embedding);
                """,
                f"rule-{idx+1}",
                chunk["jurisdiction"],
                chunk["rule_code"],
                chunk["title"],
                chunk["content"],
                emb_str,
            )

    async def query_haccp_rag(self, query_text: str) -> Optional[dict[str, str]]:
        """Semantic pgvector cosine similarity search over Dubai Municipality & FDA Food Codes."""
        if not self.pool or not self.pgvector_ready:
            return None
        emb = await self._embed_text(query_text)
        if not emb:
            return None
        emb_str = "[" + ",".join(f"{x:.6f}" for x in emb) + "]"
        try:
            async with self.pool.acquire() as conn:
                row = await conn.fetchrow(
                    """
                    SELECT rule_code, title, jurisdiction, content
                    FROM haccp_rag_chunks
                    WHERE embedding IS NOT NULL
                    ORDER BY embedding <=> $1::vector
                    LIMIT 1;
                    """,
                    emb_str,
                )
                return dict(row) if row else None
        except Exception as exc:
            print(f"[pgvector query notice] {exc}")
            return None

    async def query_postgis_distances(self, donor_lat: float, donor_lng: float) -> dict[str, float]:
        """Compute real WGS84 geodesic distances in km using PostGIS ST_Distance."""
        if not self.pool or not self.postgis_ready:
            return {}
        try:
            async with self.pool.acquire() as conn:
                rows = await conn.fetch(
                    """
                    SELECT id,
                           ROUND((ST_Distance(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) / 1000.0)::numeric, 1) AS dist_km
                    FROM recipient_partners
                    WHERE active = TRUE;
                    """,
                    donor_lng,
                    donor_lat,
                )
                return {r["id"]: float(r["dist_km"]) for r in rows}
        except Exception as exc:
            print(f"[PostGIS distance notice] {exc}")
            return {}

    async def sync_recipient_capacity(self, recipient_id: str, available_kg: float) -> None:
        if not self.pool:
            return
        try:
            async with self.pool.acquire() as conn:
                await conn.execute(
                    "UPDATE recipient_partners SET available_fridge_kg = $1 WHERE id = $2;",
                    available_kg,
                    recipient_id,
                )
        except Exception as exc:
            print(f"[Postgres capacity sync notice] {exc}")

    async def reset_recipient_capacities(self) -> None:
        if not self.pool:
            return
        try:
            async with self.pool.acquire() as conn:
                for node in DEFAULT_DUBAI_RECIPIENTS:
                    await conn.execute(
                        "UPDATE recipient_partners SET available_fridge_kg = $1 WHERE id = $2;",
                        node.available_fridge_kg,
                        node.id,
                    )
        except Exception as exc:
            print(f"[Postgres capacity reset notice] {exc}")

    async def persist_batch(self, batch: RescueBatchState) -> None:
        """Persist full rescue state, trays, allocations, telemetry & ESG certificate to Azure PostgreSQL."""
        if not self.pool:
            return
        try:
            state_payload = batch.model_dump()
            # Keep base64 photo preview out of JSONB if blob URL exists to stay lean
            preview_val = state_payload.get("photo_preview_url") or ""
            if preview_val.startswith("data:") and len(preview_val) > 120_000:
                state_payload["photo_preview_url"] = None

            async with self.pool.acquire() as conn:
                await conn.execute(
                    """
                    INSERT INTO rescue_batches
                        (id, donor_site_name, source_channel, status, detected_lang, raw_transcript,
                         photo_blob_url, total_kg, safe_kg, unsafe_kg, total_latency_ms, ai_cost_usd,
                         meals_saved, co2e_avoided_kg, state_json, updated_at)
                    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb, NOW())
                    ON CONFLICT (id) DO UPDATE SET
                        status = EXCLUDED.status,
                        detected_lang = EXCLUDED.detected_lang,
                        raw_transcript = EXCLUDED.raw_transcript,
                        photo_blob_url = COALESCE(EXCLUDED.photo_blob_url, rescue_batches.photo_blob_url),
                        total_kg = EXCLUDED.total_kg,
                        safe_kg = EXCLUDED.safe_kg,
                        unsafe_kg = EXCLUDED.unsafe_kg,
                        total_latency_ms = EXCLUDED.total_latency_ms,
                        ai_cost_usd = EXCLUDED.ai_cost_usd,
                        meals_saved = EXCLUDED.meals_saved,
                        co2e_avoided_kg = EXCLUDED.co2e_avoided_kg,
                        state_json = EXCLUDED.state_json,
                        updated_at = NOW();
                    """,
                    batch.batch_id,
                    batch.donor_site_name,
                    batch.source_channel,
                    batch.status,
                    batch.detected_language,
                    batch.original_transcript,
                    batch.photo_preview_url if (batch.photo_preview_url or "").startswith("http") else None,
                    batch.total_kg,
                    batch.safe_kg,
                    batch.unsafe_kg,
                    batch.total_latency_ms,
                    batch.total_ai_cost_usd,
                    batch.meals_saved,
                    batch.co2e_avoided_kg,
                    json.dumps(state_payload),
                )

                for tray in batch.trays:
                    await conn.execute(
                        """
                        INSERT INTO batch_items
                            (id, batch_id, name, category, weight_kg, temp_c, hours_held,
                             allergens, haccp_status, haccp_rule_cited, assigned_tier)
                        VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11)
                        ON CONFLICT (id) DO UPDATE SET
                            haccp_status = EXCLUDED.haccp_status,
                            assigned_tier = EXCLUDED.assigned_tier;
                        """,
                        tray.id, batch.batch_id, tray.name, tray.category, tray.weight_kg,
                        tray.temp_c, tray.hours_held, json.dumps(tray.allergens),
                        tray.haccp_status, tray.haccp_rule_cited, tray.assigned_tier,
                    )

                for leg in batch.allocations:
                    await conn.execute(
                        """
                        INSERT INTO allocations_dispatches
                            (id, batch_id, tier, recipient_id, recipient_name, allocated_kg,
                             courier_provider, courier_status, pickup_qr_token, dropoff_qr_token,
                             pickup_verified, dropoff_verified)
                        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
                        ON CONFLICT (id) DO UPDATE SET
                            courier_provider = EXCLUDED.courier_provider,
                            courier_status = EXCLUDED.courier_status,
                            pickup_verified = EXCLUDED.pickup_verified,
                            dropoff_verified = EXCLUDED.dropoff_verified;
                        """,
                        leg.id, batch.batch_id, leg.tier, leg.recipient_id, leg.recipient_name,
                        leg.allocated_kg, leg.courier_provider, leg.status,
                        leg.pickup_qr_token, leg.dropoff_qr_token,
                        leg.pickup_verified, leg.dropoff_verified,
                    )

                for ev in batch.telemetry:
                    await conn.execute(
                        """
                        INSERT INTO agent_telemetry_events
                            (id, batch_id, agent_name, action, duration_ms, tokens_used, cost_usd)
                        VALUES ($1,$2,$3,$4,$5,$6,$7)
                        ON CONFLICT (id) DO NOTHING;
                        """,
                        ev.id, batch.batch_id, ev.agent, ev.action,
                        ev.duration_ms, ev.tokens_used, ev.cost_usd,
                    )

                if batch.esg_certificate:
                    cert = batch.esg_certificate
                    await conn.execute(
                        """
                        INSERT INTO esg_certificates
                            (id, batch_id, meals_saved, co2e_avoided_kg, value_recovered_usd,
                             landfill_diverted_pct, sha256_signature, pdf_blob_url)
                        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                        ON CONFLICT (id) DO UPDATE SET pdf_blob_url = EXCLUDED.pdf_blob_url;
                        """,
                        cert.certificate_id, batch.batch_id, cert.meals_saved,
                        cert.co2e_avoided_kg, cert.value_recovered_usd,
                        cert.landfill_diverted_pct, cert.sha256_signature, cert.pdf_url,
                    )
        except Exception as exc:
            print(f"[Postgres persist_batch notice] {exc}")

    async def load_batch(self, batch_id: str) -> Optional[RescueBatchState]:
        if not self.pool:
            return None
        try:
            async with self.pool.acquire() as conn:
                row = await conn.fetchrow("SELECT state_json FROM rescue_batches WHERE id = $1;", batch_id)
                if not row:
                    return None
                data = json.loads(row["state_json"]) if isinstance(row["state_json"], str) else row["state_json"]
                return RescueBatchState(**data)
        except Exception:
            return None

    async def load_batch_by_cert_id(self, cert_id: str) -> Optional[RescueBatchState]:
        if not self.pool:
            return None
        try:
            async with self.pool.acquire() as conn:
                row = await conn.fetchrow(
                    """
                    SELECT r.state_json
                    FROM esg_certificates c
                    JOIN rescue_batches r ON r.id = c.batch_id
                    WHERE c.id = $1;
                    """,
                    cert_id,
                )
                if not row:
                    return None
                data = json.loads(row["state_json"]) if isinstance(row["state_json"], str) else row["state_json"]
                return RescueBatchState(**data)
        except Exception:
            return None

    async def load_batch_by_qr_token(self, token: str) -> Optional[tuple[RescueBatchState, str, str]]:
        """Lookup batch + leg_id + qr_type ('pickup'|'dropoff') by Dual-QR token."""
        if not self.pool:
            return None
        try:
            async with self.pool.acquire() as conn:
                row = await conn.fetchrow(
                    """
                    SELECT a.id AS leg_id,
                           CASE WHEN a.pickup_qr_token = $1 THEN 'pickup' ELSE 'dropoff' END AS qr_type,
                           r.state_json
                    FROM allocations_dispatches a
                    JOIN rescue_batches r ON r.id = a.batch_id
                    WHERE a.pickup_qr_token = $1 OR a.dropoff_qr_token = $1
                    LIMIT 1;
                    """,
                    token,
                )
                if not row:
                    return None
                data = json.loads(row["state_json"]) if isinstance(row["state_json"], str) else row["state_json"]
                return RescueBatchState(**data), row["leg_id"], row["qr_type"]
        except Exception:
            return None

    async def list_recent_batches(self, limit: int = 8) -> list[dict[str, Any]]:
        if not self.pool:
            return []
        try:
            async with self.pool.acquire() as conn:
                rows = await conn.fetch(
                    """
                    SELECT id, donor_site_name, source_channel, status, total_kg, meals_saved,
                           co2e_avoided_kg, ai_cost_usd, created_at
                    FROM rescue_batches
                    ORDER BY created_at DESC
                    LIMIT $1;
                    """,
                    limit,
                )
                return [
                    {
                        "batch_id": r["id"],
                        "donor_site_name": r["donor_site_name"],
                        "source_channel": r["source_channel"],
                        "status": r["status"],
                        "total_kg": r["total_kg"],
                        "meals_saved": r["meals_saved"],
                        "co2e_avoided_kg": r["co2e_avoided_kg"],
                        "ai_cost_usd": r["ai_cost_usd"],
                        "created_at": r["created_at"].strftime("%Y-%m-%d %H:%M UTC"),
                    }
                    for r in rows
                ]
        except Exception:
            return []


pg_store = PostgresStore()
