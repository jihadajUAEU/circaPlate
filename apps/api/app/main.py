from __future__ import annotations

import asyncio
import base64
import json
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse, Response, StreamingResponse

from app.adapters.ai_client import strip_exif_and_encode
from app.adapters.blob_storage import upload_rescue_photo
from app.agents.workflow import (
    batch_store,
    rescue_graph,
    resume_after_hitl,
    trigger_self_healing_reroute,
    verify_dual_qr_and_issue_esg,
    verify_single_qr_token,
)
from app.config import get_settings
from app.db import pg_store
from app.pdf.esg_cert import generate_esg_pdf_bytes
from app.rules.haccp import HACCP_KNOWLEDGE_BASE
from app.schemas import RescueBatchState, WhatsAppMessage
from app.seed.dubai_network import capacity_registry


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await pg_store.init()
    yield


app = FastAPI(
    title="CircaPlate AI — Multi-Agent Food Rescue API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    settings = get_settings()
    return {
        "status": "ok",
        "service": "circaplate-api",
        "azure_openai_configured": settings.has_azure_openai,
        "postgres_configured": settings.is_postgres,
        "postgres_connected": pg_store.pool is not None,
        "postgis_ready": pg_store.postgis_ready,
        "pgvector_ready": pg_store.pgvector_ready,
        "blob_storage_configured": bool(settings.azure_storage_connection_string),
        "redis_configured": bool(settings.redis_url),
        "azure_maps_configured": bool(settings.azure_maps_key),
        "courier_provider": settings.courier_provider,
        "whatsapp_provider": settings.whatsapp_provider,
        "haccp_rules_loaded": len(HACCP_KNOWLEDGE_BASE),
    }


@app.get("/api/network")
async def get_network():
    return {
        "city": "Dubai, UAE",
        "donor_default": {
            "name": "Jumeirah Creekside Hotel — Main Banquet Kitchen",
            "lat": 25.2425,
            "lng": 55.3412,
        },
        "recipients": capacity_registry.list_nodes(),
        "haccp_rules": HACCP_KNOWLEDGE_BASE,
    }


@app.post("/api/network/reset")
async def reset_network():
    capacity_registry.reset()
    await pg_store.reset_recipient_capacities()
    return {"status": "reset", "recipients": capacity_registry.list_nodes()}


@app.get("/api/rescues")
async def list_rescues():
    rows = await pg_store.list_recent_batches(limit=10)
    if rows:
        return {"batches": rows}
    return {
        "batches": [
            {
                "batch_id": b.batch_id,
                "donor_site_name": b.donor_site_name,
                "source_channel": b.source_channel,
                "status": b.status,
                "total_kg": b.total_kg,
                "meals_saved": b.meals_saved,
                "co2e_avoided_kg": b.co2e_avoided_kg,
                "ai_cost_usd": b.total_ai_cost_usd,
                "created_at": b.created_at,
            }
            for b in reversed(list(batch_store.batches.values())[-10:])
        ]
    }


@app.post("/api/rescues/start")
async def start_rescue(
    donor_site: str = Form("Jumeirah Creekside Hotel — Main Banquet Kitchen"),
    text_note: str = Form(""),
    language: str = Form("en"),
    source_channel: str = Form("web"),
    preset_scenario: Optional[str] = Form(None),
    photo: Optional[UploadFile] = File(None),
    audio: Optional[UploadFile] = File(None),
):
    # Reset capacities if all Tier 1 shelters are depleted so demo runs stay crisp
    t1_avail = sum(n["available_fridge_kg"] for n in capacity_registry.list_nodes() if n["tier"] == 1)
    if t1_avail < 10:
        capacity_registry.reset()

    image_bytes: Optional[bytes] = None
    photo_preview_url: Optional[str] = None
    if photo and photo.filename:
        raw = await photo.read()
        if raw:
            image_bytes, b64 = strip_exif_and_encode(raw)
            photo_preview_url = f"data:image/jpeg;base64,{b64}"

    audio_bytes: Optional[bytes] = None
    audio_filename = "voice.webm"
    if audio and audio.filename:
        audio_bytes = await audio.read()
        audio_filename = audio.filename

    batch_id = f"cp-{uuid.uuid4().hex[:8]}"
    if image_bytes:
        blob_url = await upload_rescue_photo(batch_id, image_bytes)
        if blob_url:
            photo_preview_url = blob_url

    batch = RescueBatchState(
        batch_id=batch_id,
        source_channel=source_channel if source_channel in ("web", "whatsapp", "pos") else "web",  # type: ignore[arg-type]
        donor_site_name=donor_site,
        created_at=datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
        photo_preview_url=photo_preview_url,
    )

    # If triggered from WhatsApp intake, log the inbound kitchen WhatsApp message first!
    if batch.source_channel == "whatsapp":
        batch.whatsapp_messages.append(
            WhatsAppMessage(
                id=f"wa-{uuid.uuid4().hex[:8]}",
                direction="inbound",
                sender_role="Kitchen Staff (WhatsApp Intake)",
                recipient_name="CircaPlate AI Bot",
                phone="+971558899001",
                language=language,
                body=text_note or "[Photo + 5s Voice Note sent via WhatsApp]",
                media_url=photo_preview_url,
                timestamp=datetime.now(timezone.utc).strftime("%H:%M:%S UTC"),
            )
        )

    batch_store.save(batch)

    await rescue_graph.ainvoke(
        {
            "batch_id": batch_id,
            "image_bytes": image_bytes,
            "audio_bytes": audio_bytes,
            "audio_filename": audio_filename,
            "text_note": text_note,
            "language": language,
            "preset_scenario": preset_scenario,
        }
    )

    final_batch = batch_store.get(batch_id)
    assert final_batch is not None
    return final_batch.model_dump()


@app.get("/api/rescues/latest")
async def get_latest_rescue():
    batch = batch_store.latest()
    if not batch:
        return {"batch": None}
    return batch.model_dump()


@app.get("/api/rescues/{batch_id}")
async def get_rescue(batch_id: str):
    batch = await batch_store.get_async(batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Rescue batch not found")
    return batch.model_dump()


@app.get("/api/esg/{cert_id}")
async def get_public_esg_certificate(cert_id: str):
    """Public audit verification endpoint backing /esg/[certId]."""
    for b in batch_store.batches.values():
        if b.esg_certificate and b.esg_certificate.certificate_id == cert_id:
            return b.model_dump()
    loaded = await pg_store.load_batch_by_cert_id(cert_id)
    if not loaded:
        raise HTTPException(status_code=404, detail="ESG certificate not found")
    return loaded.model_dump()


@app.get("/api/handoff/{token}")
async def lookup_qr_handoff(token: str):
    """Lookup Dual-QR token details for mobile /handoff/[token] verification page."""
    for b in batch_store.batches.values():
        for leg in b.allocations:
            if leg.pickup_qr_token == token or leg.dropoff_qr_token == token:
                qr_type = "pickup" if leg.pickup_qr_token == token else "dropoff"
                return {
                    "token": token,
                    "qr_type": qr_type,
                    "batch_id": b.batch_id,
                    "donor_site_name": b.donor_site_name,
                    "batch_status": b.status,
                    "leg": leg.model_dump(),
                    "esg_certificate": b.esg_certificate.model_dump() if b.esg_certificate else None,
                }
    pg_hit = await pg_store.load_batch_by_qr_token(token)
    if not pg_hit:
        raise HTTPException(status_code=404, detail="QR token not found")
    b, leg_id, qr_type = pg_hit
    leg = next(l for l in b.allocations if l.id == leg_id)
    return {
        "token": token,
        "qr_type": qr_type,
        "batch_id": b.batch_id,
        "donor_site_name": b.donor_site_name,
        "batch_status": b.status,
        "leg": leg.model_dump(),
        "esg_certificate": b.esg_certificate.model_dump() if b.esg_certificate else None,
    }


@app.post("/api/handoff/{token}/verify")
async def confirm_qr_handoff(token: str):
    try:
        return await verify_single_qr_token(token)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.get("/api/rescues/{batch_id}/stream")
async def stream_rescue(batch_id: str):
    """Real-time Server-Sent Events stream for the Live Telemetry Bar & Pipeline UI."""
    batch = batch_store.get(batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Rescue batch not found")

    q = batch_store.subscribe(batch_id)

    async def event_generator():
        try:
            yield f"data: {json.dumps(batch.model_dump())}\n\n"
            while True:
                try:
                    data = await asyncio.wait_for(q.get(), timeout=20.0)
                    yield f"data: {json.dumps(data)}\n\n"
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            batch_store.unsubscribe(batch_id, q)

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.post("/api/rescues/{batch_id}/hitl")
async def hitl_decision(
    batch_id: str,
    approved: bool = Form(True),
    supervisor_note: str = Form("Allergen label checked & verified safe"),
):
    try:
        batch = await resume_after_hitl(batch_id, approved=approved, supervisor_note=supervisor_note)
        return batch.model_dump()
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/rescues/{batch_id}/simulate-exception")
async def simulate_exception(
    batch_id: str,
    exception_type: str = Form("shelter_full"),
    affected_recipient_id: str = Form("shelter-a"),
):
    try:
        batch = await trigger_self_healing_reroute(
            batch_id=batch_id,
            exception_type=exception_type,
            affected_recipient_id=affected_recipient_id,
        )
        return batch.model_dump()
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/rescues/{batch_id}/verify-qr")
async def verify_qr(batch_id: str):
    try:
        batch = await verify_dual_qr_and_issue_esg(batch_id)
        return batch.model_dump()
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.get("/api/webhooks/whatsapp/inbound")
async def verify_meta_whatsapp_webhook(
    hub_mode: str = Query("", alias="hub.mode"),
    hub_verify_token: str = Query("", alias="hub.verify_token"),
    hub_challenge: str = Query("", alias="hub.challenge"),
):
    """Meta WhatsApp Cloud API webhook verification handshake."""
    settings = get_settings()
    if hub_mode == "subscribe" and hub_verify_token == settings.meta_whatsapp_verify_token:
        return PlainTextResponse(content=hub_challenge)
    raise HTTPException(status_code=403, detail="Invalid Meta WhatsApp verify token")


@app.post("/api/webhooks/whatsapp/inbound")
async def inbound_whatsapp_webhook(request: Request):
    """
    Bi-Directional WhatsApp Intake & Self-Healing Webhook:
    - Accepts Twilio form-encoded webhooks, Meta JSON payloads, or In-App Simulator JSON.
    - If body contains 'FULL', automatically triggers self-healing reroute on latest active batch.
    - Otherwise starts a brand-new autonomous rescue from the inbound WhatsApp photo/voice/text!
    """
    content_type = request.headers.get("content-type", "")
    body_text = ""
    language = "ar"
    sender_phone = "+971558899001"
    image_bytes: Optional[bytes] = None

    if "application/json" in content_type:
        payload = await request.json()
        body_text = payload.get("body") or payload.get("text") or ""
        language = payload.get("language", "en")
        sender_phone = payload.get("from", sender_phone)
        if payload.get("image_base64"):
            raw = base64.b64decode(payload["image_base64"].split(",")[-1])
            image_bytes, _ = strip_exif_and_encode(raw)
    else:
        form = await request.form()
        body_text = str(form.get("Body", ""))
        sender_phone = str(form.get("From", sender_phone)).replace("whatsapp:", "")

    # Check if a charity replied "FULL" to trigger autonomous self-healing!
    if "FULL" in body_text.upper() or "ممتلئة" in body_text:
        latest = batch_store.latest()
        if latest:
            healed = await trigger_self_healing_reroute(
                batch_id=latest.batch_id,
                exception_type="shelter_full",
                affected_recipient_id="shelter-a",
            )
            return {"mode": "self_healing_triggered", "batch": healed.model_dump()}

    # Otherwise treat as zero-hardware Kitchen Staff WhatsApp Intake
    capacity_registry.reset()
    batch_id = f"cp-{uuid.uuid4().hex[:8]}"
    if image_bytes:
        blob_url = await upload_rescue_photo(batch_id, image_bytes)
        if blob_url:
            photo_preview_url = blob_url

    batch = RescueBatchState(
        batch_id=batch_id,
        source_channel="whatsapp",
        donor_site_name="Jumeirah Creekside Hotel (via WhatsApp Bot)",
        created_at=datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
    )
    batch.whatsapp_messages.append(
        WhatsAppMessage(
            id=f"wa-{uuid.uuid4().hex[:8]}",
            direction="inbound",
            sender_role="Kitchen Staff (WhatsApp Intake)",
            recipient_name="CircaPlate AI Bot",
            phone=sender_phone,
            language=language,
            body=body_text or "Sent buffet surplus photo via WhatsApp",
            timestamp=datetime.now(timezone.utc).strftime("%H:%M:%S UTC"),
        )
    )
    batch_store.save(batch)

    await rescue_graph.ainvoke(
        {
            "batch_id": batch_id,
            "image_bytes": image_bytes,
            "text_note": body_text,
            "language": language,
            "preset_scenario": None if image_bytes else "flagship",
        }
    )
    final_batch = batch_store.get(batch_id)
    assert final_batch is not None
    return {"mode": "whatsapp_intake_dispatched", "batch": final_batch.model_dump()}


@app.get("/api/rescues/{batch_id}/esg.pdf")
async def download_esg_pdf(batch_id: str):
    batch = await batch_store.get_async(batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Rescue batch not found")
    settings = get_settings()
    cert_id = batch.esg_certificate.certificate_id if batch.esg_certificate else f"ESG-{batch_id[-6:].upper()}"
    verify_url = f"{settings.public_app_url}/esg/{cert_id}"
    pdf_bytes = generate_esg_pdf_bytes(batch, verify_url=verify_url)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="CircaPlate-Scope3-ESG-{batch_id}.pdf"'},
    )


@app.get("/api/rescues/{batch_id}/esg.json")
async def download_esg_json(batch_id: str):
    batch = await batch_store.get_async(batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Rescue batch not found")
    return JSONResponse(
        content={
            "schema": "GHG-Protocol-Scope3-Cat5-v1",
            "batch_id": batch.batch_id,
            "donor_site": batch.donor_site_name,
            "certificate": batch.esg_certificate.model_dump() if batch.esg_certificate else None,
            "metrics": {
                "total_kg": batch.total_kg,
                "safe_kg": batch.safe_kg,
                "compost_kg": batch.unsafe_kg,
                "meals_saved": batch.meals_saved,
                "co2e_avoided_kg": batch.co2e_avoided_kg,
                "value_recovered_usd": batch.value_recovered_usd,
                "landfill_diverted_pct": batch.landfill_diverted_pct,
            },
            "chain_of_custody": [a.model_dump() for a in batch.allocations],
            "haccp_audit": [t.model_dump() for t in batch.trays],
        }
    )
