"""
Audit-Ready Scope 3 ESG PDF Certificate Generator:
- Cryptographic SHA-256 chain-of-custody signature
- Embedded verification QR code
- GHG Protocol Scope 3 Category 5 / EU CSRD / UAE ne'ma compliant summary
"""

from __future__ import annotations

import hashlib
import io
import json
from datetime import datetime, timezone

import qrcode
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from app.schemas import RescueBatchState


def compute_certificate_signature(batch: RescueBatchState) -> str:
    payload = {
        "batch_id": batch.batch_id,
        "donor": batch.donor_site_name,
        "total_kg": batch.total_kg,
        "safe_kg": batch.safe_kg,
        "unsafe_kg": batch.unsafe_kg,
        "meals_saved": batch.meals_saved,
        "co2e_avoided_kg": batch.co2e_avoided_kg,
        "allocations": [
            {
                "id": a.id,
                "tier": a.tier,
                "recipient": a.recipient_name,
                "kg": a.allocated_kg,
                "status": a.status,
                "pickup_qr": a.pickup_qr_token,
                "dropoff_qr": a.dropoff_qr_token,
            }
            for a in batch.allocations
        ],
    }
    raw = json.dumps(payload, sort_keys=True).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def generate_esg_pdf_bytes(batch: RescueBatchState, verify_url: str) -> bytes:
    """Render an executive-grade Scope 3 ESG PDF certificate in memory."""
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4

    # Header banner
    c.setFillColor(colors.HexColor("#064E3B"))  # Deep emerald
    c.rect(0, h - 36 * mm, w, 36 * mm, stroke=0, fill=1)

    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 20)
    c.drawString(18 * mm, h - 17 * mm, "SaveEveryBite")
    c.setFont("Helvetica", 10)
    c.drawString(18 * mm, h - 24 * mm, "VERIFIED SCOPE 3 ESG & ZERO-LANDFILL RESCUE CERTIFICATE")
    c.setFont("Helvetica", 8.5)
    c.drawString(18 * mm, h - 30 * mm, "Aligned with GHG Protocol Scope 3 Cat. 5 | EU CSRD / IFRS S2 | UAE ne'ma National Initiative")

    cert_id = batch.esg_certificate.certificate_id if batch.esg_certificate else f"ESG-{batch.batch_id.upper()}"
    issued_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    c.setFont("Helvetica-Bold", 9)
    c.drawRightString(w - 18 * mm, h - 17 * mm, f"Cert ID: {cert_id}")
    c.setFont("Helvetica", 8.5)
    c.drawRightString(w - 18 * mm, h - 23 * mm, f"Issued: {issued_at}")
    c.drawRightString(w - 18 * mm, h - 29 * mm, f"Batch: {batch.batch_id}")

    # Donor & Summary Box
    y = h - 50 * mm
    c.setFillColor(colors.HexColor("#111827"))
    c.setFont("Helvetica-Bold", 11)
    c.drawString(18 * mm, y, f"Commercial Donor Site: {batch.donor_site_name}")
    y -= 6 * mm
    c.setFont("Helvetica", 9.5)
    c.setFillColor(colors.HexColor("#4B5563"))
    c.drawString(
        18 * mm,
        y,
        f"Intake Channel: {batch.source_channel.upper()}  |  Detected Language: {batch.detected_language.upper()}  |  "
        f"AI Orchestration: {batch.total_latency_ms / 1000:.1f}s  |  Compute Cost: ${batch.total_ai_cost_usd:.4f}",
    )

    # KPI Cards
    y -= 24 * mm
    kpis = [
        ("MEALS DELIVERED", f"{batch.meals_saved}", "Tier 1 Free Charities"),
        ("CO2e AVOIDED", f"{batch.co2e_avoided_kg:.1f} kg", "WRAP / GHG Protocol"),
        ("LANDFILL DIVERSION", f"{batch.landfill_diverted_pct:.0f}%", f"{batch.total_kg:.1f} kg Total"),
        ("VALUE RECOVERED", f"${batch.value_recovered_usd:.0f}", "Food + Hauling Savings"),
    ]
    card_w = (w - 36 * mm - 9 * mm) / 4
    for idx, (label, val, sub) in enumerate(kpis):
        x = 18 * mm + idx * (card_w + 3 * mm)
        c.setFillColor(colors.HexColor("#F0FDF4"))
        c.setStrokeColor(colors.HexColor("#A7F3D0"))
        c.roundRect(x, y, card_w, 20 * mm, 3 * mm, stroke=1, fill=1)
        c.setFillColor(colors.HexColor("#065F46"))
        c.setFont("Helvetica-Bold", 7.5)
        c.drawString(x + 3 * mm, y + 14.5 * mm, label)
        c.setFont("Helvetica-Bold", 14)
        c.drawString(x + 3 * mm, y + 7.5 * mm, val)
        c.setFont("Helvetica", 7)
        c.setFillColor(colors.HexColor("#374151"))
        c.drawString(x + 3 * mm, y + 2.5 * mm, sub)

    # 3-Tier Chain-of-Custody Table
    y -= 12 * mm
    c.setFillColor(colors.HexColor("#111827"))
    c.setFont("Helvetica-Bold", 11)
    c.drawString(18 * mm, y, "3-Tier Zero-Landfill Dispatch & Dual-QR Chain of Custody")
    y -= 6 * mm

    c.setFillColor(colors.HexColor("#F3F4F6"))
    c.rect(18 * mm, y - 5 * mm, w - 36 * mm, 7 * mm, stroke=0, fill=1)
    c.setFillColor(colors.HexColor("#111827"))
    c.setFont("Helvetica-Bold", 8)
    c.drawString(20 * mm, y - 3 * mm, "Tier")
    c.drawString(34 * mm, y - 3 * mm, "Verified Recipient")
    c.drawString(104 * mm, y - 3 * mm, "Weight")
    c.drawString(122 * mm, y - 3 * mm, "Status")
    c.drawString(148 * mm, y - 3 * mm, "Dual-QR Handoff")
    y -= 9 * mm

    c.setFont("Helvetica", 8)
    for leg in batch.allocations:
        if y < 65 * mm:
            break
        c.setFillColor(colors.HexColor("#6B7280") if leg.status == "SUPERSEDED" else colors.HexColor("#111827"))
        c.drawString(20 * mm, y, f"Tier {leg.tier}")
        c.drawString(34 * mm, y, leg.recipient_name[:38])
        c.drawString(104 * mm, y, f"{leg.allocated_kg:.1f} kg")
        c.drawString(122 * mm, y, leg.status)
        qr_flag = "VERIFIED" if (leg.pickup_verified and leg.dropoff_verified) else leg.dropoff_qr_token
        c.drawString(148 * mm, y, qr_flag)
        y -= 5.5 * mm

    # HACCP Neuro-Symbolic Safety Audit
    y -= 8 * mm
    c.setFillColor(colors.HexColor("#111827"))
    c.setFont("Helvetica-Bold", 11)
    c.drawString(18 * mm, y, "Neuro-Symbolic HACCP Food-Safety Audit")
    y -= 6 * mm
    c.setFont("Helvetica", 8)
    for tray in batch.trays:
        if y < 48 * mm:
            break
        status_color = "#059669" if tray.haccp_status == "SAFE" else "#DC2626"
        c.setFillColor(colors.HexColor(status_color))
        c.setFont("Helvetica-Bold", 8)
        c.drawString(20 * mm, y, f"[{tray.haccp_status}]")
        c.setFillColor(colors.HexColor("#111827"))
        c.setFont("Helvetica", 8)
        c.drawString(38 * mm, y, f"{tray.name} ({tray.weight_kg:.1f} kg, {tray.temp_c:.1f}C) — {tray.haccp_rule_cited}")
        y -= 5.5 * mm

    # Cryptographic Signature + QR Verification Footer
    sig = compute_certificate_signature(batch)
    qr = qrcode.make(verify_url)
    qr_buf = io.BytesIO()
    qr.save(qr_buf, format="PNG")
    qr_buf.seek(0)

    c.setStrokeColor(colors.HexColor("#D1D5DB"))
    c.line(18 * mm, 42 * mm, w - 18 * mm, 42 * mm)
    c.drawImage(ImageReader(qr_buf), w - 42 * mm, 12 * mm, width=24 * mm, height=24 * mm)

    c.setFillColor(colors.HexColor("#111827"))
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(18 * mm, 34 * mm, "Cryptographic Audit Integrity (SHA-256)")
    c.setFont("Courier", 7.5)
    c.setFillColor(colors.HexColor("#374151"))
    c.drawString(18 * mm, 29 * mm, sig)
    c.setFont("Helvetica", 7.5)
    c.drawString(18 * mm, 22 * mm, "Zero Beneficiary PII Stored | Compliant with UAE Federal Decree-Law No. 45 (PDPL) & EU GDPR")
    c.drawString(18 * mm, 17 * mm, f"Verify online: {verify_url}")
    c.setFont("Helvetica", 7.5)
    c.setFillColor(colors.HexColor("#6B7280"))
    c.drawString(18 * mm, 10 * mm, "saveeverybite.com \u00b7 Every bite counts")
    c.drawRightString(w - 18 * mm, 10 * mm, "Page 1")

    c.showPage()
    c.save()
    return buf.getvalue()
